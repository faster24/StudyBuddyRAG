<div align="center">

<img src="public/Logo.svg" alt="StudyBuddy RAG logo" width="120">

# StudyBuddy RAG

**An AI study assistant that answers from your own notes, wrapped in a cultivation-sect game.**

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Vector%20Search-47A248?logo=mongodb&logoColor=white)

[Overview](#overview) • [Features](#features) • [Getting started](#getting-started) • [Scripts](#scripts) • [Troubleshooting](#troubleshooting)

</div>

## Overview

Upload your course documents, then chat with an AI tutor that answers from them, and generate flashcards and quizzes from the same material.

It uses **RAG (Retrieval-Augmented Generation)**: documents are split into chunks, embedded with a local HuggingFace model, and stored in MongoDB Atlas Vector Search. When you ask a question, the most relevant chunks are retrieved and sent to an LLM together with your question. The LLM is a CLI you are already logged in to on your machine: Claude Code, OpenAI Codex or Gemini CLI.

Studying earns progress. You play a sect disciple: every study action gains Qi, completes missions, unlocks gear, and eventually triggers a realm breakthrough.

> [!TIP]
> Open [`docs/rag-flow.html`](docs/rag-flow.html) in a browser for an interactive diagram of the RAG pipeline, and [`docs/gamification-design.html`](docs/gamification-design.html) for the game design.

## Features

**Study tools**

- AI tutor chat grounded in your documents, with Markdown and LaTeX math rendering
- Document library for PDF, Markdown and text files
- Flashcards and quizzes generated from your documents: generate, take, and review them
- JWT auth with access and refresh tokens, `student` and `admin` roles
- Light and dark themes

**The Sect**

| Place | Real feature |
|-------|--------------|
| Sect Hall | Dashboard, missions and progress |
| Elder's Counsel | AI tutor chat |
| Library Pavilion | Your documents |
| Meditation Cave | Flashcards |
| Challenge Board | Quiz generator |
| Duel Arena | Quizzes, played as duels against rivals (Brat Lu, Elder Wei, ...) |
| Wardrobe | Equip robes, weapons, headwear, frames and auras you have unlocked |

The home page is an isometric map of the Sect. Walk your disciple around it with <kbd>WASD</kbd> or the arrow keys, or click a building to enter it.

## Tech stack

| Layer | Tech |
|-------|------|
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS 4, shadcn/ui (Radix), React Router 7, React Hook Form + Zod, Axios, Motion |
| Backend | FastAPI, LangChain, sentence-transformers (`all-MiniLM-L6-v2`), PyJWT, bcrypt |
| Data | MongoDB Atlas Vector Search (cloud, or local via Docker), Redis (cache) |
| LLM | A local CLI on your subscription: Claude Code, OpenAI Codex or Gemini CLI (picked in Settings) |

```
StuddyBuddyRAG/
├── src/                  # React frontend: pages, components, services (Axios clients), lib, hooks
├── src/assets/           # Mascot and Sect building SVGs
├── scripts/              # SVG generators for the mascot and Sect (gen_mascot.py, gen_sect.py)
├── docs/                 # RAG pipeline and gamification diagrams
├── start.sh              # Runs the backend and frontend together
└── nerd-RAG-backend/     # FastAPI backend (separate git repo, cloned into this folder)
```

> [!NOTE]
> The backend lives in its own repository, <https://github.com/faster24/nerd-RAG-backend>. This repo's `.gitignore` excludes it, so you clone it into this folder yourself.

## Getting started

### Prerequisites

| Tool | Version | Used for |
|------|---------|----------|
| Git | any | Cloning the repos |
| Node.js | 20.19+ or 22.12+ (required by Vite 7) | Frontend |
| Python | 3.10+ | Backend |
| Docker | any recent version | Local MongoDB and Redis (recommended) |
| Claude Code, Codex or Gemini CLI | any recent version | LLM answers. Install one and log in once (`claude auth login`, `codex login` or `gemini`) |

> [!IMPORTANT]
> The first backend start downloads the embedding model (about 90 MB), so you need internet access the first time.

### 1. Clone both repositories

```bash
git clone https://github.com/faster24/StudyBuddyRAG.git StuddyBuddyRAG
cd StuddyBuddyRAG
git clone https://github.com/faster24/nerd-RAG-backend.git nerd-RAG-backend
```

The folder name must be exactly `nerd-RAG-backend`, because `start.sh` looks for it.

### 2. Start MongoDB with Vector Search

**Option A: local MongoDB in Docker (recommended for development)**

```bash
docker run -d --name studybuddy-mongo \
  -p 127.0.0.1:27018:27017 \
  mongodb/mongodb-atlas-local:8.0
```

Connection string: `mongodb://localhost:27018/?directConnection=true`

> [!WARNING]
> Use the `mongodb-atlas-local` image. Plain `mongo` images have no Atlas Vector Search, and chat will fail.

`start.sh` starts this container on later runs, as long as it is named `studybuddy-mongo`. To use another name, set `MONGO_CONTAINER`.

**Option B: MongoDB Atlas (cloud)**

Create a free cluster at <https://www.mongodb.com/atlas>, add a database user, allow your IP address, and copy the `mongodb+srv://...` connection string.

In both cases the backend creates or updates the vector search index on startup.

### 3. Start Redis

```bash
docker run -d --name studybuddy-redis -p 6379:6379 redis:7-alpine
```

Later runs only need `docker start studybuddy-redis`.

### 4. Configure the backend

```bash
cd nerd-RAG-backend
cp .env.example .env
```

Set these values in `nerd-RAG-backend/.env`:

| Variable | Value |
|----------|-------|
| `JWT_SECRET_KEY` | Output of `python3 -c "import secrets; print(secrets.token_urlsafe(64))"`. The backend won't start without it. |
| `MONGODB_URI` | The connection string from step 2 |
| `ALLOWED_ORIGINS_STR` | Must include `http://localhost:5173` (the default already does) |

Then install the dependencies:

```bash
python3 -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

### 5. Configure the frontend

```bash
cp .env-example .env
npm install
```

Set the root `.env` to:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_PREFIX=/api/v1
```

In development, Vite proxies `VITE_API_PREFIX` to `VITE_API_BASE_URL`, so there are no CORS errors. A production build sends requests to `VITE_API_BASE_URL + VITE_API_PREFIX`.

### 6. Run the app

```bash
./start.sh            # add --install to force reinstalling dependencies
```

This starts the MongoDB container, the backend on <http://localhost:8000> and the frontend on <http://localhost:5173>. Output lines are prefixed `[backend]` or `[frontend]`. <kbd>Ctrl</kbd>+<kbd>C</kbd> stops both.

<details>
<summary>Run in two terminals instead (or on Windows)</summary>

```bash
# Terminal 1: backend
cd nerd-RAG-backend && source venv/bin/activate && python manage.py

# Terminal 2: frontend
npm run dev
```

</details>

### 7. First use

1. Open <http://localhost:5173> and register an account. New accounts get the `student` role.
2. Upload a document in the **Library Pavilion**, wait until it shows as ready, then use the tutor, flashcards or quizzes.
3. Optional: create an admin account:
   ```bash
   cd nerd-RAG-backend && source venv/bin/activate
   python scripts/create_admin.py admin@example.com 'StrongPassword123' --name "Admin"
   ```

The API docs (Swagger) are at <http://localhost:8000/docs>.

## Scripts

Frontend (project root):

| Command | Does |
|---------|------|
| `npm run dev` | Dev server with hot reload (port 5173) |
| `npm run build` | Type-checks, then builds to `dist/` |
| `npm run preview` | Serves the built `dist/` locally |
| `npm run lint` | Runs ESLint |

Backend (`nerd-RAG-backend/`, with the venv active):

| Command | Does |
|---------|------|
| `python manage.py` | Runs the API (port 8000) |
| `pytest` | Runs the tests |
| `docker-compose up --build` | Runs the API and Redis in Docker. MongoDB still comes from `MONGODB_URI`. |
| `python scripts/create_admin.py ...` | Creates an admin user |
| `python scripts/rechunk_documents.py` | Re-chunks stored documents |
| `python scripts/re_embed_questions.py` | Re-embeds quiz questions |

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `start.sh` prints `nerd-RAG-backend/.env not found` | Do step 4 |
| The backend exits saying `JWT_SECRET_KEY` is missing | Set it in `nerd-RAG-backend/.env` |
| `Warning: MongoDB container 'studybuddy-mongo' not found` | Do step 2A, or ignore it if you use Atlas |
| Chat returns nothing, or "index not found" errors | Plain MongoDB has no vector search. Use `mongodb-atlas-local` or Atlas. |
| Every API call fails with 404 | Check that `VITE_API_PREFIX=/api/v1` is set in the root `.env`, then restart `npm run dev` |
| CORS errors | Add the frontend URL to `ALLOWED_ORIGINS_STR` |
| Redis connection refused | `docker start studybuddy-redis` |
| Password reset email never arrives | Email isn't implemented yet. The reset code is written to the backend log. |

## Credits

- Icons: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, used under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) through the `react-icons` package.
- Mascot, rivals and scenery are original SVG drawn in code (`scripts/gen_mascot.py`, `scripts/gen_sect.py`, `src/components/Landscape.tsx`).
