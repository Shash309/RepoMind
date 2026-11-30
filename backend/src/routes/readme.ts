import { Router, Request, Response } from 'express';
import { askLLMStream, GROQ_MODEL } from '../services/llm';
import Groq from 'groq-sdk';
import { VectorStore } from '../services/vectorStore';
import { getRepoFiles } from '../services/github';
import path from 'path';
import fs from 'fs';
import { getRepoName } from '../utils/repoName';
import { packFiles } from '../utils/promptBudget';

const router = Router();

router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const allDocs = VectorStore.getAll();
    
    if (allDocs.length === 0) {
      return res.status(400).json({ error: 'No repository data found. Please clone a repo first.' });
    }

    // Find the cloned repository directory
    const { repoId } = req.body || {};
    const reposDir = path.join(process.cwd(), '.repos');
    let currentRepoName = '';

    if (repoId) {
      currentRepoName = getRepoName(repoId);
    }

    if (!currentRepoName && fs.existsSync(reposDir)) {
      const repos = fs.readdirSync(reposDir);
      if (repos.length > 0) {
        currentRepoName = repos[0];
      }
    }

    const repoBasePath = path.join(reposDir, currentRepoName);
    if (!currentRepoName || !fs.existsSync(repoBasePath)) {
      return res.status(400).json({ error: 'No repository context found. Please clone a repo first.' });
    }

    const files = await getRepoFiles(repoBasePath);
    // The whole repo rarely fits in one request: send the most telling files first
    const priority = (p: string) =>
      /(^|\/)(readme\.md|package\.json|requirements\.txt|pyproject\.toml|go\.mod|cargo\.toml)$/i.test(p) ? 0
      : /(^|\/)(index|main|app|server|train|cli)\.[jt]sx?$|(^|\/)(main|app|train|cli|model|manage)\.py$/i.test(p) ? 1
      : /\.(py|[jt]sx?|go|rs|java|rb|php|cs|cpp|c)$/i.test(p) ? 2
      : 3;
    const ranked = files
      .map(f => [f.path, f.content] as [string, string])
      .sort((a, b) => priority(a[0]) - priority(b[0]) || a[0].split('/').length - b[0].split('/').length);
    const { block, omitted } = packFiles(ranked, 13000, 2200);
    const fileContents = omitted.length
      ? `${block}\n\nOther files, contents not shown: ${omitted.join(', ').slice(0, 600)}`
      : block;

    const docsGenerationPrompt = `
You are a senior software engineer documenting a codebase
you just finished reading in full.

## STUDY THIS EXAMPLE FIRST

Here is a perfect example of the documentation style you 
must produce. Study every sentence. Then write the same 
quality for the actual codebase below.

---
EXAMPLE (for a hypothetical todo app — do not copy this, 
just match the style and specificity):

# FastTodo

> A terminal-first todo manager where tasks live in a 
> plain \`~/.todos.json\` file — no database, no sync, 
> no account required.

## What This Does

FastTodo solves one specific problem: todo apps are too 
heavy. This one is 180 lines of JavaScript across two 
files. Tasks persist in \`~/.todos.json\` as a flat array 
of \`{ id, text, done, createdAt }\` objects — readable 
with any text editor, scriptable with jq.

The command surface is intentionally small: \`add\`, 
\`done\`, \`list\`, \`rm\`. No projects, no priorities, 
no tags. The constraint is the feature.

## How It Works

Every command goes through \`parseCommand()\` in 
\`cli.js\`, which maps argv to a handler function. 
Handlers in \`tasks.js\` read \`~/.todos.json\`, mutate 
a plain array, and write it back atomically using 
\`fs.writeFileSync()\` — no async, no race conditions 
for a single-user tool.

The interesting part: \`tasks.js\` exports nothing but 
pure functions. Every function takes the current task 
array and returns a new one. \`cli.js\` owns the file 
I/O — reading the array in, writing it out. The split 
means you can test all task logic with plain arrays, 
no filesystem mocking needed.

## Architecture

\`tasks.js\` contains every operation on the task list:
\`addTask()\`, \`completeTask()\`, \`removeTask()\`, 
\`filterTasks()\`. None of them touch the filesystem.

\`cli.js\` is the only file that reads or writes 
\`~/.todos.json\`. It calls the right function from 
\`tasks.js\`, then persists the result. Two responsibilities,
two files, zero overlap.

## Getting Started

\`\`\`bash
git clone https://github.com/example/fasttodo
cd fasttodo
node cli.js add "write better docs"
node cli.js list
\`\`\`

Open \`tasks.js\` first — it has no dependencies and 
shows you the full data model in 60 lines.

## Key Functions

| Function | Purpose |
|----------|---------|
| \`parseCommand(argv)\` | Maps CLI args to handler — change this to add new commands |
| \`addTask(tasks, text)\` | Returns new array with task appended — pure, no I/O |
| \`completeTask(tasks, id)\` | Marks one task done by id — throws if id not found |
| \`filterTasks(tasks, filter)\` | Returns subset matching \`done\` or \`pending\` — used by list command |

## Ideas for Extending This

- **Add due dates**: In \`tasks.js\`, modify \`addTask()\` 
  to accept an optional \`dueDate\` parameter and store it 
  in the task object. Then in \`cli.js\`, parse a \`--due\` 
  flag from argv and pass it through.

- **Add priority levels**: In \`tasks.js\`, add a 
  \`priority\` field (\`low | medium | high\`) to the task 
  object in \`addTask()\`. Modify \`filterTasks()\` to 
  sort by priority when listing.

- **Colorize output**: In \`cli.js\` in the \`list\` 
  handler, wrap task text in ANSI escape codes — 
  \`\\x1b[32m\` for done, \`\\x1b[33m\` for pending. 
  No library needed.
---

## NOW WRITE DOCUMENTATION FOR THE ACTUAL CODEBASE

Match the example exactly in terms of:
- Opening line specificity (name what makes this 
  project interesting or unusual)
- "How It Works" explaining the clever architectural 
  decision, not just describing functions
- "Architecture" section that states one clear insight
  per paragraph, never repeating the same point
- Key Functions table where each row explains WHY the 
  function exists, not just what it's named
- "Ideas for Extending" with exact file, exact function,
  exact parameter or line to change

Do NOT copy anything from the example above.
Do NOT write generic sentences that could describe any project.
Do NOT use: robust, seamless, leverages, utilizes, 
            comprehensive, powerful, innovative.
Do NOT write "It is worth noting" or "Please note".
Do NOT write the same architectural point twice.

The actual codebase:
${fileContents}

Write the documentation now. Every sentence must be 
specific to THIS codebase.
`;

    // Use Groq specifically for docs — needs best writing quality
    // Retries wait out the per-minute limit using Groq's retry-after
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 4 });

    const stream = await groq.chat.completions.create({
      model: GROQ_MODEL,
      messages: [
        { role: 'system', content: docsGenerationPrompt },
        { role: 'user', content: 'Generate documentation.' }
      ],
      stream: true,
      temperature: 0.4, // slightly higher for better prose
      max_tokens: 3000,
      // gpt-oss spends output tokens on reasoning; keep that small
      ...(GROQ_MODEL.includes('gpt-oss') ? { reasoning_effort: 'low' as const } : {}),
    });

    // Docs generation uses higher temperature (0.4 vs 0.1)
    // because we want natural writing, not deterministic code

    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.flushHeaders();

    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content || '';
      if (text) {
        res.write(text);
      }
    }
    res.end();
  } catch (error: any) {
    console.error('Generate README API Error:', error);
    const status = error.name === 'InvalidRepoUrlError' ? 400 : 500;
    res.status(status).json({ error: error.message || 'Failed to generate documentation' });
  }
});

export default router;
