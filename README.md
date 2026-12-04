# RepoMind

An AI-powered codebase intelligence platform that clones, maps, and surgically modifies your source code on the fly.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)
![Powered by Groq](https://img.shields.io/badge/Powered%20by-Groq-orange?style=flat-square)

## What is RepoMind?

RepoMind is a codebase intelligence platform designed to help developers navigate, analyze, and modify complex codebases in plain English. Unlike basic keyword search tools or generic AI chats that lack project-wide scope, RepoMind reads your entire repository, maps its dependency relationships, analyzes health metrics, and makes precise edits directly within files. 

For developers, standard code navigation is slow. Grep searches return flat text without context, and manual file tracking leads to cognitive overload. RepoMind solves this by downloading public GitHub repositories, splitting them into logical code blocks, and indexing them using semantic vector embeddings. Because semantic vector searches represent the actual intent and functional meaning of your code—rather than simple matching substrings—you can ask conceptual questions like "where do we handle token eviction?" and get answers containing code snippets, even if the word "eviction" never appears in that file.

This tool is a standalone developer application built to run on your local machine or a self-hosted environment. It operates with a hybrid cloud-local AI model, allowing you to run indexing tasks and large context modifications entirely offline or route them to high-speed cloud providers based on your current connection and prompt length.

## ✨ Features

| Feature | Capabilities | Key Subsystems & Files |
| :--- | :--- | :--- |
| **💬 Semantic Codebase Chat** | Paste a GitHub repository URL to clone it. The system indexes your codebase, computes vector embeddings, and enables interactive Q&A. You can select an active file from the explorer to focus your prompts and get answers scoped to that file. | [chat.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/chat.ts) <br> [clone.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/clone.ts) <br> [vectorStore.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/services/vectorStore.ts) |
| **🤖 Act Mode (AI Modifications)** | Describe your intended codebase changes in plain English. RepoMind uses a three-stage modification pipeline (**LOCATE** → **PLAN** → **EXECUTE**) to target, draft, and surgically apply code diffs. Users review and approve changes through a unified diff viewer before any files are modified. Supports multi-file modifications and rollbacks. | [act.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/act.ts) <br> [DiffViewer.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/DiffViewer.tsx) <br> [ActModeCard.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/ActModeCard.tsx) |
| **🚦 Risk Radar** | Run a pre-change assessment to view the potential blast radius of your modifications before editing files. The radar identifies targets, constructs static dependency chains, maps them onto an interactive D3.js force-directed graph, scores the risk, and outputs a safe, step-by-step change order. | [riskRadar.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/riskRadar.ts) <br> [DependencyGraph.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/DependencyGraph.tsx) <br> [RiskRadarCard.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/RiskRadarCard.tsx) |
| **📊 Repo Pulse Dashboard** | Run a codebase health scan to track 6 core metrics: complexity hotspots, dead code, circular dependencies, untouched files, test coverage gaps, and files analyzed. Visualized with an animated letter-grade health gauge, D3.js function complexity charts, and buttons to automatically fix issues or generate missing tests. | [pulse.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/pulse.ts) <br> [RepoPulse.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/RepoPulse.tsx) <br> [ComplexityChart.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/ComplexityChart.tsx) |
| **📝 Docs Generator** | Generate professional documentation tailored to your repository. It avoids generic text templates by examining the actual source files, rendering structured output complete with markdown tables, highlight.js syntax highlighting, and immediate options to copy text or download the `.md` file. | [readme.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes/readme.ts) <br> [ReadmeGenerator.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/ReadmeGenerator.tsx) |
| **🔐 Authentication & Accounts** | Secure sign-ins powered by Clerk (supporting Email/Password, Google, and GitHub OAuth). Features an interactive Three.js particle scene on the authorization pages, user-specific repository history lists, chat history persistence, and Act Mode modification tracking. | [CodebaseScene.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/auth/CodebaseScene.tsx) <br> [UserDashboard.tsx](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/UserDashboard.tsx) |

## 🏗️ Architecture

RepoMind operates on a decoupled client-server structure:

*   **Frontend**: Next.js 14 App Router, built with TypeScript, styled with Tailwind CSS, and animated with Framer Motion. Visualizations are driven by D3.js and Three.js.
*   **Backend**: Node.js and Express API server handling CPU-bound operations such as repository cloning, AST analysis, static dependency extraction, and LLM communication.
*   **Vector Engine & DB**: SQLite database using `better-sqlite3` storage. Vector metadata and chunk indexes are saved to a single local file, eliminating the need to spin up external containerized vector databases.

```
       GitHub URL
           ↓
   Clone & Parse Files (isomorphic-git)
           ↓
   Chunk Source → Embed (Cohere API) → SQLite Vector Storage
           ↓
   User Prompt → Vector Search (Cosine Similarity) → Top Code Chunks
           ↓
   Smart Router → LLM (Groq / Ollama / Mistral) → Streamed Response
```

### Multi-Provider LLM Routing
The AI backend picks a provider order by estimated prompt size and moves to the next one if a call fails:
1.  **Small prompts (up to 3000 tokens)**: **Groq** (`openai/gpt-oss-120b`, override with `GROQ_MODEL`), then Ollama, then Mistral.
2.  **Medium prompts (3000–8000 tokens)**: Ollama, then Mistral, then Groq.
3.  **Large prompts (over 8000 tokens)**: Mistral, then Ollama.

Streamed chat answers use Groq, Ollama, then Mistral up to 8000 tokens. Groq's per-minute budget defaults to 8000 tokens (`GROQ_TPM_LIMIT`).

### Embedding Pipeline
*   **Vector Embeddings**: Generated using Cohere's `embed-english-v3.0` model.
*   **Batch Indexing**: Processes files in parallel batches of 5 to speed up ingestion.
*   **Rate-Limit Resilience**: Incorporates exponential backoff to handle HTTP 429 errors from the embedding API.
*   **Cache Strategy**: Computes MD5 hashes of all file contents during traversal. If a file's hash matches the value stored in SQLite, the pipeline skips embedding generation and uses the cached vector.

### Token Optimization Strategy
*   **File Exclusions**: Automatic skip filters ignore lockfiles (e.g. `package-lock.json`), binary files (`.png`, `.zip`), heavy data structures (`.json`, `.csv`), and any file exceeding 12KB.
*   **Signature Maps**: In the LOCATE stage, full code files are not sent to the LLM. Instead, a lightweight signature map outlining imports, exports, and top-level function headers is generated. LOCATE caps signatures at 3,000 tokens and a maximum of 10 definitions per file.
*   **Surgical Diffs**: Only targeted files are sent to the PLAN stage, and the EXECUTE stage performs edits at the function level rather than rewriting entire files.
*   **Caching**: LLM prompt fingerprints are cached with a 5-minute TTL. Unsuccessful or corrupted outputs bypass the cache to avoid storing errors.

## 🛠️ Tech Stack

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | Next.js 14 (App Router) | React framework for server and client components |
| | TypeScript | Static typing across components and data schemas |
| | Tailwind CSS | Utility-first styling for custom dark-mode layouts |
| | Framer Motion | Smooth animation transitions and interactive cards |
| | Three.js / React Three Fiber | Render interactive 3D particle systems on auth screens |
| | D3.js | Interactive force-directed graphs and complexity charts |
| | Clerk | User accounts and OAuth session management |
| | react-markdown / rehype-highlight | Formatted markdown printing with syntax highlighting |
| **Backend** | Node.js + Express | API layer hosting RAG services and file actions |
| | better-sqlite3 | Local persistence for user database and vector data |
| | isomorphic-git | Clones remote repositories in pure JavaScript |
| | tsx | TypeScript execution engine for dev watching |
| **AI Subsystems** | Cohere API | Generates 1024-dimension vector embeddings |
| | Groq SDK | Cloud LLM execution for fast response times |
| | Ollama | Offline inference runner for large token inputs |
| | Mistral SDK | Failover cloud API backup |

## 🚀 Getting Started

### Prerequisites
*   **Node.js**: Version 18.x or 20.x
*   **Ollama**: Installed and running locally (if using offline local backup)
*   **API Keys**: You will need API keys for **Cohere** (embeddings), **Clerk** (auth), and **Groq** (primary cloud LLM).

---

### Installation

1.  **Clone the RepoMind repository:**
    ```bash
    git clone https://github.com/Shash309/RepoMind.git
    cd repo-mind
    ```

2.  **Install backend dependencies:**
    ```bash
    cd backend
    npm install
    ```

3.  **Install frontend dependencies:**
    ```bash
    cd ../frontend
    npm install
    ```

---

### Environment Variables

#### Backend Configuration
Create a `.env` file inside the `backend` directory:
```env
PORT=3001
COHERE_API_KEY=your_cohere_api_key_here
GROQ_API_KEY=your_groq_api_key_here
MISTRAL_API_KEY=your_mistral_api_key_here    # Optional: Backup failover
OPENAI_API_KEY=your_openai_api_key_here      # Optional: Alternative LLM
FRONTEND_URL=http://localhost:3000           # CORS target for production
NODE_ENV=development
```

#### Frontend Configuration
Create a `.env.local` file inside the `frontend` directory:
```env
# API URL (Leave blank locally: next.config.mjs proxies to localhost:3001)
NEXT_PUBLIC_API_URL=

# Clerk Configuration
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your_clerk_publishable_key
CLERK_SECRET_KEY=your_clerk_secret_key

# Clerk Redirect Routes
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=/
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=/
```

---

### Running the Project

#### 1. Start the Backend API Server
Navigate to the `backend` directory and run:
```bash
cd backend
npm run dev
```
The server will boot on `http://localhost:3001`.

#### 2. Start the Frontend Application
In a new terminal window, navigate to the `frontend` directory and run:
```bash
cd frontend
npm run dev
```
Open your browser and navigate to `http://localhost:3000`.

#### 3. Run with Docker Compose
If you prefer running containerized services, run the following command in the root folder:
```bash
docker-compose up --build
```

## 📸 Screenshots

> Screenshot coming soon — [Watch demo video](#) instead

*   **Landing Page**: Interactive dark-themed landing page showcasing repository input.
*   **Chat Interface**: Dynamic sidebar codebase explorer with file-targeted chat box.
*   **Act Mode in Action**: The 3-stage visual progress bars showing LOCATE, PLAN, and EXECUTE stages with side-by-side diff confirmation.
*   **Risk Radar Analysis**: A force-directed D3.js dependency node graph visualizing blast radius scores.
*   **Repo Pulse Dashboard**: Codebase statistics showing critical complexity bars and letters (A-F) gauges.
*   **Auth Page**: Clerk login overlay rendering an interactive 3D particle field.

## 🤖 AI Providers Setup

### Groq (Primary)
*   **Get Key**: Visit the [Groq Console](https://console.groq.com/) and generate an API key.
*   **Model Used**: `openai/gpt-oss-120b`.
*   **Limits**: Groq provides a free tier with rate limits on Requests Per Minute (RPM) and Tokens Per Minute (TPM). If these limits are reached, RepoMind automatically falls back to Ollama or Mistral.

### Ollama (Local — Recommended)
To run codebase analysis with zero API limits and complete data privacy, set up Ollama locally:
1.  Download and install Ollama from [ollama.com](https://ollama.com/).
2.  Pull the fallback models:
    ```bash
    ollama pull qwen3
    ```
    *(Note: You can pull other models like `llama3` if preferred).*
3.  Ensure the Ollama service is running:
    ```bash
    ollama serve
    ```
    RepoMind will connect to the local server at `http://127.0.0.1:11434`.

### Mistral (Backup)
*   **Get Key**: Visit the [Mistral Console](https://console.mistral.ai/) and create an account to get a API key.
*   **Usage**: Emitted only if the Groq client encounters a connection error or rate limits (HTTP 429), and Ollama is not active.

### Cohere (Embeddings)
*   **Get Key**: Go to [Cohere Dashboard](https://dashboard.cohere.com/) and register for a developer key.
*   **Model Used**: `embed-english-v3.0`.
*   **Role**: Used to generate 1024-dimensional vectors for semantic search matches.

## 🔐 Authentication Setup (Clerk)

RepoMind uses Clerk to protect user routes and save repository states.
1.  Go to the [Clerk Dashboard](https://dashboard.clerk.com/) and create a new application.
2.  Select **Email Address**, **Google OAuth**, and **GitHub OAuth** as authentication options.
3.  Copy the **Publishable Key** and **Secret Key** into your `frontend/.env.local` file.
4.  Set the redirect URLs in your Clerk dashboard settings to match the paths in your `.env.local` file.

## 📁 Project Structure

### [frontend](file:///e:/visual%20studio%20code/repo-mind/frontend)
*   [src/app](file:///e:/visual%20studio%20code/repo-mind/frontend/src/app): Next.js pages and layouts (e.g. main dashboard, auth routes).
*   [src/components](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components): Modular React components for chat, file tree views, and D3 dashboards.
    *   [auth](file:///e:/visual%20studio%20code/repo-mind/frontend/src/components/auth): Custom Clerk interfaces containing the React Three Fiber 3D environment.
*   [src/hooks](file:///e:/visual%20studio%20code/repo-mind/frontend/src/hooks): State managers and webhook adapters.
*   [src/lib](file:///e:/visual%20studio%20code/repo-mind/frontend/src/lib): Shared helper utilities.

### [backend](file:///e:/visual%20studio%20code/repo-mind/backend)
*   [src/index.ts](file:///e:/visual%20studio%20code/repo-mind/backend/src/index.ts): Express server entry point.
*   [src/routes](file:///e:/visual%20studio%20code/repo-mind/backend/src/routes): Individual router layers for specific features (Act Mode, Risk Radar, Repo Pulse).
*   [src/services](file:///e:/visual%20studio%20code/repo-mind/backend/src/services): Database connections, LLM API adapters, dependency resolution, and vector calculations.
*   [src/utils](file:///e:/visual%20studio%20code/repo-mind/backend/src/utils): File traversal, token counters, and size limit filters.

## 🗺️ Roadmap

*   ✅ **Semantic Codebase Chat**: Dynamic repository cloning and context-based answering.
*   ✅ **Act Mode**: Safe code refactoring with interactive diff approvals.
*   ✅ **Risk Radar**: Graph-based dependency analysis and risk evaluation.
*   ✅ **Repo Pulse Dashboard**: Automatic detection of complexity hotspots and code issues.
*   ✅ **Docs Generator**: Automated README draft generator.
*   ✅ **Clerk Authentication**: Saved workspace sessions.
*   🔄 **Phase 4 — Onboard Me Mode**: Interactive chat onboarding that explains the codebase structure to new developers (*in progress*).
*   🔄 **Phase 5 — PR Review Buddy**: Pre-commit pull request analysis and lint check recommendations.
*   🔄 **VS Code Extension**: Access RepoMind features directly inside your editor.
*   🔄 **Public Deployment**: Deploying the server instances for public usage.

## 🤝 Contributing

Contributions are welcome. Please open an issue to discuss proposed changes before submitting a pull request.
1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

Distributed under the MIT License. See [LICENSE](LICENSE) for more information.
