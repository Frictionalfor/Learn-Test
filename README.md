# Learn&Test — Cross-Platform AI Learning & Assessment Desktop Application

**Learn&Test** is a local-first desktop application built with Electron, React, TypeScript, Vite, Tailwind CSS, and SQLite. It combines source-grounded AI learning, local and cloud model abstraction, verifiable citations, examinations, flashcard spaced repetition, and strict privacy mode controls.

---

## Architecture Overview

Learn&Test adheres strictly to a multi-layered, secure Electron architecture:

```text
React Renderer (Untrusted)
      ↓
Preload Context Bridge (Typed IPC: window.learnTest)
      ↓
Electron Main Process (Trusted)
      ↓
Application Services (Workspace, Source, Chat, Test, Flashcard, Note, AI)
      ↓
Domain Logic & Security (PathValidator, CredentialStorage, Anti-Prompt-Injection)
      ↓
Infrastructure Layer
 ├── SQLite (better-sqlite3 + FTS5 BM25 Full-Text Retrieval)
 ├── Filesystem (Isolated workspace directory storage)
 └── AI Provider Abstraction (Ollama, LM Studio, OpenAI, Google Gemini, OpenRouter)
```

---

## Key Features Built & Implemented

### 1. Workspace Management
- Create, rename, customize, and delete course or study workspaces.
- Real-time workspace statistics (sources count, tests completed, flashcards reviewed, notes count).
- Per-workspace model settings and preferences.

### 2. Source Grounding & Document Processing Pipeline
- Ingestion of **PDF** (page-by-page text extraction), **Markdown** (heading-based sectioning), and **Plain Text**.
- Processing pipeline states: `queued` → `parsing` → `extracted` → `chunking` → `indexing` → `ready` (or `failed`).
- Sliding-window chunking with configurable overlap and offset tracking.
- Local **SQLite FTS5** indexing for instant BM25 keyword and semantic search.

### 3. Source-Grounded AI Chat & Verifiable Citations
- Multi-turn conversation history stored in SQLite.
- Real-time token streaming with live citation indicators.
- Each citation references source title, page number, and original excerpt.
- Interactive citation inspector popup in the UI.
- Direct model switcher in the chat interface.
- Safe markdown rendering via shared `Prose` component; no `dangerouslySetInnerHTML`.

### 4. Multi-Provider AI Abstraction Layer
- **Local Runtimes**: Ollama (`http://127.0.0.1:11434`), LM Studio (`http://127.0.0.1:1234/v1`).
- **Cloud Providers**: OpenAI, Google Gemini, OpenRouter, and generic OpenAI-compatible custom endpoints.
- Auto-discovery mechanism for detecting active local models.
- Capability tracking per model (streaming, vision, embeddings, tools, structured output).

### 5. Strict Local-Only Privacy Mode
- One-click global toggle.
- When enabled, all external cloud provider calls are strictly blocked in the ModelRouter.
- Only local models (Ollama, LM Studio) are routed; silent fallback to cloud is prohibited.
- Clear visual indicator in the desktop header.

### 6. Examination Mode & Assessments
- AI-generated multiple-choice questions (MCQs) with strict JSON schema validation via Zod.
- Domain integrity checks: validates that questions have distinct options and correct answers match existing options.
- Timed examination mode with interactive answering stepper.
- Automatic scoring, percentage calculation, and per-question explanations.

### 7. Spaced Repetition Flashcards
- Deck view of flashcards with prompt front and explanation back.
- AI card generator grounded in course documents.
- Manual card creator.
- Interactive 3D flip card review session with "Got It Right" vs "Need Practice" spaced repetition interval tracking.

### 8. Study Notes
- Dedicated note-taking workspace for summaries, formulas, and lecture takeaways with auto-save.

### 9. UI Design System
- Academic & editorial design tokens: "Ink & Graphite" dark theme and "Parchment & Warm Editorial" light theme.
- Shared primitives: `cn()` utility, `Prose` safe markdown renderer, accessible focus-visible outlines, `prefers-reduced-motion` support.
- Standardized tactile radii: 4px controls, 6px buttons/inputs, 8px dialogs.
- Quiet model status indicator in sidebar footer; no loud novelty badges or emoji in UI.

### 10. Security & Secret Protection
- `contextIsolation: true`, `nodeIntegration: false`, strict Content Security Policy.
- API keys are encrypted via the operating system secure credential storage (or AES-256-GCM fallback).
- API keys are never stored in plaintext in SQLite, never logged, and masked in the UI (`sk-••••••••abcd`).
- Anti-prompt-injection boundaries isolate untrusted retrieved source content from system instructions.

---

## Build & Distribution

Production builds are generated with `electron-vite` and packaged with `electron-builder`.

```bash
pnpm build
npx electron-builder build --linux --win --config.directories.output=release
```

Current binaries in `release/`:
- **Linux**: `Learn and Test-1.0.0.AppImage`
- **Windows**: `Learn and Test Setup 1.0.0.exe`

> Note: A macOS DMG can only be built on a Mac because `electron-builder` requires `sips`, which is a macOS-only image-processing tool.

## Development & Testing

### Requirements
- Node.js >= 18 (Tested on v26)
- pnpm >= 10

### Commands

```bash
# Install dependencies
pnpm install

# Run TypeScript typecheck
pnpm typecheck

# Run automated unit and integration tests (Vitest)
pnpm test

# Build production bundle for Electron Main, Preload, and Renderer
pnpm build

# Launch application in Electron development mode
pnpm dev
```

---

## Project Structure

```text
Learn&Test/
├── electron.vite.config.ts    # Electron-Vite multi-target configuration
├── electron-builder.yml       # Packaging config for Windows, Linux, macOS
├── migrations/                # SQLite deterministic migration scripts
│   └── 001_initial.sql        # Tables, foreign keys, indexes, FTS5 virtual table
├── release/                   # Platform binaries (AppImage, NSIS installer)
├── src/
│   ├── main/                  # Electron Main process
│   │   ├── ai/                # Provider adapters, registry, router, gateway
│   │   ├── database/          # Connection, migrations, 13 SQLite repositories
│   │   ├── ipc/               # Typed IPC registration and validation
│   │   ├── rag/               # PDF/MD/TXT parsers, chunker, BM25 retriever
│   │   ├── security/          # OS credential storage, path validator
│   │   ├── services/          # Workspace, Source, Chat, Test, Flashcard, Note, AI
│   │   └── index.ts           # App lifecycle and window creation
│   ├── preload/               # Secure context bridge (window.learnTest)
│   ├── renderer/              # React frontend application
│   │   └── src/
│   │       ├── App.tsx        # Application root, initialization, toast container
│   │       ├── main.tsx       # React DOM mount
│   │       ├── layout/        # Application shell: AppShell, Header, Sidebar
│   │       ├── common/        # Shared components: CommandPalette, Prose, ToastContainer
│   │       ├── core/          # Global Zustand stores: workspace, model, theme, toast
│   │       ├── features/      # Feature modules (components/, store/, hooks/, services/, types/)
│   │       │   ├── analytics/
│   │       │   ├── chat/
│   │       │   ├── flashcards/
│   │       │   ├── learning/
│   │       │   ├── notes/
│   │       │   ├── pomodoro/
│   │       │   ├── settings/
│   │       │   ├── sources/
│   │       │   ├── tests/
│   │       │   └── workspaces/
│   │       ├── styles/        # Tailwind CSS v4 globals, design tokens, prose, motion
│   │       └── utils/         # Shared helpers: cn(), sound
│   └── shared/                # Shared TypeScript contracts, DTOs, and error types
└── tests/                     # Automated Vitest test suites
    ├── ai_routing.test.ts     # Privacy mode and model routing tests
    ├── rag.test.ts            # Parser, chunking, and prompt injection tests
    └── repositories.test.ts   # SQLite CRUD, FTS5 search, exam scoring tests
```
