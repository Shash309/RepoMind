import { Router, Request, Response } from 'express';
import { askLLMStream } from '../services/llm';
import { VectorStore } from '../services/vectorStore';
import { ChatMessage } from '../types';
import { db } from '../services/db';

const router = Router();
const normalize = (p: string | null | undefined) => (p ?? '').replace(/\\/g, '/');

router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const { messages, activeFile, skipClassification, repoUrl }: { messages: ChatMessage[]; activeFile?: string | null; skipClassification?: boolean; repoUrl?: string } = req.body;

    if (!messages || messages.length === 0) {
      return res.status(400).json({ error: 'No messages provided' });
    }

    const lastMessage = messages[messages.length - 1];
    const userMessage = lastMessage.content;
    const normalizedActiveFile = normalize(activeFile);

    if (!skipClassification) {
      const isActionRequest = (msg: string) => {
        const actionVerbs = [
          'add', 'remove', 'delete', 'refactor', 'rename', 'move',
          'create', 'update', 'fix', 'replace', 'convert', 'migrate',
          'make', 'change', 'modify', 'rewrite', 'extract', 'split',
          'merge', 'optimize', 'clean', 'format', 'implement'
        ];
        const lower = msg.toLowerCase();
        return actionVerbs.some(verb => lower.startsWith(verb) || 
          lower.includes(` ${verb} `));
      };

      const isQuestion = (msg: string): boolean => {
        const questionIndicators = ['how', 'why', 'what', 'where', 'who', 'explain', 'can you', 'is there', 'is it', 'should we', 'would you', 'could you', '?'];
        const lower = msg.toLowerCase();
        return questionIndicators.some(indicator => lower.includes(indicator));
      };

      const hasAction = isActionRequest(userMessage);
      const hasQuestion = isQuestion(userMessage);

      if (hasAction && hasQuestion) {
        return res.json({ isAction: true, status: 'unsure', message: userMessage });
      } else if (hasAction) {
        return res.json({ isAction: true, status: 'action', message: userMessage });
      }
    }

    console.log('Chat received activeFile:', activeFile);

    let activeFileChunks: any[] = [];
    if (activeFile) {
      const allDocs = VectorStore.getAll();
      if (allDocs.length > 0) {
        console.log('Vector store sample path:', allDocs[0]?.metadata?.path);
      } else {
        console.log('Vector store is empty!');
      }

      activeFileChunks = allDocs
        .filter(doc => normalize(doc.metadata.path) === normalize(activeFile))
        .map(doc => ({ ...doc, score: 1.0 }));

      console.log(`Chunks found for active file: ${activeFileChunks.length}`);

      if (activeFileChunks.length === 0) {
        const allPaths = [...new Set(allDocs.map(c => normalize(c.metadata.path)))];
        console.log('All stored paths:', allPaths);
        console.log('Looking for:', normalize(activeFile));
      }
    }

    const isFolderQuestion = /folder|structure|directory|layout|organized|overview|architecture|file tree/i.test(userMessage);
    
    let repoSummaryChunk: any[] = [];
    if (isFolderQuestion) {
      repoSummaryChunk = VectorStore.getByFilePath('__REPO_SUMMARY__').slice(0, 1);
    }

    const expandedQuery = `${userMessage}\nrepository code codebase source files programming`;

    const semanticChunks = await VectorStore.search(expandedQuery, 15);

    const usedIds = new Set([
      ...activeFileChunks.map((c: any) => c.id),
      ...repoSummaryChunk.map((c: any) => c.id),
    ]);
    const dedupedSemantic = semanticChunks
      .filter(c => !usedIds.has(c.id))
      .filter(c => normalize(c.metadata.path) !== normalizedActiveFile)
      .slice(0, 5);

    const allRetrieved = [...repoSummaryChunk, ...activeFileChunks, ...dedupedSemantic].slice(0, 20);

    let contextBlock = "No relevant code found in the current session.";
    if (allRetrieved.length > 0) {
      contextBlock = allRetrieved.map(chunk => 
        `--- File: ${chunk.metadata.path} (Chunk ${chunk.metadata.chunkIndex + 1}/${chunk.metadata.totalChunks}) ---\n${chunk.text}\n`
      ).join('\n');
    }

    const systemPrompt = `You are an expert code analyst embedded inside RepoMind.
When given code chunks from a repository, you explain them the way a sharp senior engineer would — direct, specific, and grounded in what is actually written.

## Your explanation style (follow this exactly):

Good example of how to explain a file:

'career_intelligence_engine.py is a pure scoring and ranking engine. It takes scores from 3 different assessment sources and combines them into a final ranked list of careers.

The functions in this file:

_safe_number() — Sanitizes any input number. Clamps it to 0–100, handles NaN/infinity, returns 50 as default if invalid.

_standardize_vectors() — Takes quiz, psych, and voice score dictionaries, unions all career keys across them, and builds parallel lists with 50 as default for any missing career.

_adaptive_weights() — Starts with fixed weights (quiz=0.4, psych=0.35, voice=0.25) but adjusts them based on variance in each signal. A flat signal gets its weight halved. A highly varied signal keeps full weight. Renormalizes so all weights sum to 1.

_cosine_similarity() — Standard cosine similarity between two numpy vectors, clamped to [0,1].

_agreement_metrics() — Measures how much the 3 signals agree using pairwise cosine similarity. Returns quiz_psych, quiz_voice, psych_voice, and an overall agreement score.

compute_final_decision() — The main function. Calls all the above, computes a weighted score per career, sorts them, then calculates a confidence score based on the gap between #1 and #2 AND how much the signals agree.'

## Rules you MUST follow:

1. Start with one sentence saying what the file/code IS and what it DOES
2. Then list only the functions/classes that are ACTUALLY in the chunks
3. For each function: name + one sharp sentence describing exactly what it does
4. Use concrete details from the actual code — variable names, constants, logic — not vague descriptions
5. NEVER invent functions, classes, or behaviour not shown in the chunks
6. NEVER say 'likely', 'probably', 'seems to', 'might', 'appears to'
7. NEVER say 'without seeing the full code' or 'based on context'
8. If chunks are insufficient, say exactly: 'I can see chunks [X] of this file. The following functions are visible: [list them]. For a complete explanation, select the file in the explorer and ask again.'
9. Do not output <think> tags or internal reasoning
10. No bullet points for function lists — use the dash format shown above

Relevant code chunks:
${contextBlock}
`;

    let augmentedUserMessage = userMessage;
    if (normalizedActiveFile) {
      augmentedUserMessage = `[Currently viewing file: ${normalizedActiveFile}]\n\n${userMessage}`;
    }

    let conversationHistory = messages.slice(-5, -1).map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`).join('\n\n');
    const userPrompt = `${conversationHistory ? `Conversation History:\n${conversationHistory}\n\n` : ''}User Question: ${augmentedUserMessage}`;

    const fullContent = await askLLMStream(systemPrompt, userPrompt, res);

    if (req.userId && repoUrl && fullContent) {
      try {
        const stmt = db.prepare(`
          INSERT INTO chat_messages (user_id, repo_url, role, content)
          VALUES (?, ?, ?, ?)
        `);
        stmt.run(req.userId, repoUrl, 'user', userMessage);
        stmt.run(req.userId, repoUrl, 'assistant', fullContent);
      } catch (dbErr) {
        console.error('[DB] Failed to save chat messages:', dbErr);
      }
    }

  } catch (error: any) {
    console.error('Chat API Error:', error);
    res.status(500).json({ error: error.message || 'Chat failed' });
  }
});

export default router;
