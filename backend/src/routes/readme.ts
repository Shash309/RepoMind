import { Router, Request, Response } from 'express';
import { askLLMStream } from '../services/llm';
import { VectorStore } from '../services/vectorStore';
import { getRepoFiles } from '../services/github';
import path from 'path';
import fs from 'fs';

const router = Router();

router.post('/', async (req: Request, res: Response): Promise<any> => {
  try {
    const allDocs = VectorStore.getAll();
    
    if (allDocs.length === 0) {
      return res.status(400).send('No repository data found. Please clone a repo first.');
    }

    // Find the cloned repository directory
    const { repoId } = req.body || {};
    const reposDir = path.join(process.cwd(), '.repos');
    let currentRepoName = '';

    if (repoId) {
      currentRepoName = repoId.split('/').pop()?.replace('.git', '') || '';
    }

    if (!currentRepoName && fs.existsSync(reposDir)) {
      const repos = fs.readdirSync(reposDir);
      if (repos.length > 0) {
        currentRepoName = repos[0];
      }
    }

    const repoBasePath = path.join(reposDir, currentRepoName);
    if (!currentRepoName || !fs.existsSync(repoBasePath)) {
      return res.status(400).send('No repository context found. Please clone a repo first.');
    }

    const files = await getRepoFiles(repoBasePath);
    const fileContents = files
      .map(file => `File: ${file.path}\nContent:\n${file.content}\n---`)
      .join('\n\n');

    const docsPrompt = `You are a senior software engineer who has just finished 
reading every line of this codebase. Write documentation 
that sounds like it came from a human who genuinely 
understands this project — not a generic README generator.

## Your writing rules:

1. OPEN WITH IMPACT
   First sentence tells someone exactly what this does 
   and why it exists. Not "This is a repository that..."
   
   BAD:  "Snake_game is a repository containing game files."
   GOOD: "A clean, dependency-free Snake implementation in 
          vanilla JavaScript — no frameworks, no build tools, 
          just a 16×16 grid and pure game logic."

2. BE SPECIFIC, NOT GENERIC
   Every sentence must reference actual code, actual files,
   actual function names. Never write something that could 
   apply to any project.
   
   BAD:  "The project has good code organization."
   GOOD: "Game logic is completely decoupled from rendering —
          snake-game.js exports pure functions that take and 
          return state, while main.js owns the game loop and DOM."

3. EXPLAIN THE INTERESTING DECISIONS
   What's architecturally notable? What did the author 
   choose and why does it matter?
   
   BAD:  "Uses setInterval for the game loop."
   GOOD: "The game loop runs on a fixed 140ms tick (TICK_MS),
          making speed a first-class constant rather than 
          buried magic — easy to tune for difficulty."

4. WRITE IN SECTIONS WITH PERSONALITY
   Not just a list of files. Tell a story about the codebase.

5. USE CONCRETE EXAMPLES
   Show actual function signatures, actual constants, actual
   patterns from the code.

## Required sections:

### Overview (2-3 sentences)
What is this? What makes it interesting or worth understanding?

### How It Works (the interesting part)
Not a file list — an explanation of the core mechanics.
How does data flow? What's the main loop? What's clever?

### Architecture
Key design decisions explained with specific file references.
What lives where and why?

### Getting Started
Actual commands. Actual file to open first. Actual thing
to change if you want to experiment.

### Key Functions Reference
Not ALL functions — just the important ones.
For each: one sentence that explains WHAT it does and WHY
it exists, not just what it's named.

### Extending This Project
3-5 concrete ideas for changes, each referencing the specific
file and line where the change would go.

## Tone guide:
- Direct and confident, not hedging
- Technical but readable
- Assumes the reader is a developer
- No corporate speak ("leverages", "utilizes", "facilitates")
- No filler phrases ("It's worth noting that...", "Please note...")
- Short paragraphs, clear headers
- Active voice always

## What to NEVER write:
- "This project uses various technologies"
- "The codebase is well-organized"  
- "Functions include X, Y, Z" (as a list with no explanation)
- Anything that could describe ANY project
- Fake praise ("This is an excellent implementation")

Now write documentation for this specific codebase.
You have read every file. Be specific. Be human. Be useful.

Codebase contents:
${fileContents}`;

    const userPrompt = 'Generate the documentation for this project in raw Markdown format.';

    await askLLMStream(docsPrompt, userPrompt, res);
  } catch (error: any) {
    console.error('Generate README API Error:', error);
    res.status(500).send(error.message);
  }
});

export default router;
