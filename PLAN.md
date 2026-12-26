# Learn&Test — Master Development Plan

> Cross-platform AI-powered learning and assessment workspace built with Electron + React.

## Target Platforms
- Windows
- Linux
- macOS

## Core Stack
- Electron
- React
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- SQLite
- Node.js
- pnpm

## Product Mission
Learn&Test combines AI chat, source-grounded learning, RAG, notes, summaries, flashcards, quizzes, examinations, analytics, multiple AI providers, local models, model switching, routing, and local-first storage.

## Development Principles
1. Local-first.
2. Provider agnostic.
3. Model agnostic.
4. Modular.
5. Secure by default.
6. Long-running operations must not block the UI.
7. AI-generated structured data must be validated.
8. Do not put provider-specific logic in React components.

# Roadmap

## Phase 0 — Planning
- [x] Product concept
- [x] Electron + React
- [x] Planning documents
- [x] Final requirements
- [x] Architecture review
- [x] Database review
- [x] Provider abstraction review
- [x] Security review

## Phase 1 — Repository Foundation
- [x] Initialize repository
- [x] Electron
- [x] React
- [x] TypeScript
- [x] Vite
- [x] Tailwind
- [x] ESLint
- [x] Prettier
- [x] pnpm
- [x] Production builds
- [x] README

## Phase 2 — Electron Foundation
- [x] Main process
- [x] Preload
- [x] Renderer
- [x] Secure IPC
- [x] Context isolation
- [x] Window management
- [x] Filesystem abstraction

## Phase 3 — UI Foundation
- [x] Application shell
- [x] Sidebar
- [x] Header
- [x] Main content area
- [x] Modal system
- [x] Toasts
- [x] Loading states
- [x] Error states
- [x] Empty states
- [x] Command palette
- [x] Global search
- [x] Theme system

## Phase 4 — Workspace System
- [x] Create workspace
- [x] Open workspace
- [x] Rename workspace
- [x] Archive workspace
- [x] Delete workspace
- [x] Workspace search
- [x] Workspace metadata
- [x] Workspace statistics

## Phase 5 — Source System
Initial formats:
- [x] PDF
- [x] TXT
- [x] Markdown
- [x] DOCX

Features:
- [x] Import
- [x] Remove
- [x] Rename
- [x] Metadata
- [x] Processing status
- [x] Re-index
- [x] Source search
- [x] Source selection

## Phase 6 — Document Processing
Pipeline:
`File → Parser → Text → Cleaning → Metadata → Chunking → Embedding → Index`

- [x] Parser abstraction
- [x] PDF parser
- [x] TXT parser
- [x] Markdown parser
- [x] DOCX parser
- [x] Normalization
- [x] Page tracking
- [x] Section tracking
- [x] Chunking
- [x] Chunk storage
- [x] Processing queue
- [x] Background processing

## Phase 7 — Knowledge / RAG
- [x] Embedding abstraction
- [x] Local embeddings
- [x] Vector / FTS storage
- [x] Similarity search
- [x] Top-K retrieval
- [x] Metadata filtering
- [x] Source filtering
- [x] Context limits
- [x] Citation system
- [x] Retrieval testing

## Phase 8 — AI Provider System
- [x] AIProvider interface
- [x] Provider registry
- [x] Model registry
- [x] Capability system
- [x] Streaming abstraction
- [x] Error abstraction
- [x] Health checks
- [x] Request normalization
- [x] Response normalization

## Phase 9 — Providers
- [x] OpenAI
- [x] Google Gemini
- [x] Anthropic
- [x] OpenRouter
- [x] Ollama
- [x] LM Studio
- [x] Generic OpenAI-compatible APIs

Each provider should support only capabilities it actually exposes.

## Phase 10 — Credentials
- [x] Add credential
- [x] Delete credential
- [x] Rename credential
- [x] Test credential
- [x] Multiple credentials per provider
- [x] Default credential
- [x] OS secure storage
- [x] Mask secrets
- [x] Never log secrets

## Phase 11 — Model Registry
- [x] Register models
- [x] Discover models
- [x] Refresh models
- [x] Availability detection
- [x] Capability metadata
- [x] Search
- [x] Filtering
- [x] Cloud/local grouping

## Phase 12 — Local Model Detection
Detect:
- [x] Ollama
- [x] LM Studio
- [x] Other OpenAI-compatible local endpoints

Startup:
`Detect runtime → Detect endpoint → Query models → Register models → Display`

## Phase 13 — Model Switching
- [x] Model selector
- [x] Provider grouping
- [x] Local/cloud indicator
- [x] Capability indicator
- [x] Runtime switching
- [x] Conversation model tracking
- [x] Workspace defaults

## Phase 14 — Model Routing
Modes:
- [x] Manual
- [x] Task-based
- [x] Automatic
- [x] Fallback
- [x] Privacy local-only mode

Example:
`Chat → Model A`
`Summary → Model B`
`Quiz → Model C`
`Embeddings → Model D`

## Phase 15 — Chat
- [x] Conversations
- [x] Rename
- [x] Delete
- [x] Send
- [x] Streaming
- [x] Stop
- [x] Regenerate
- [x] Edit
- [x] Delete message
- [x] Copy
- [x] Source-aware chat
- [x] Citations
- [x] Model switching

## Phase 16 — Learning Tools
- [x] Short summary
- [x] Detailed summary
- [x] Key concepts
- [x] Exam summary
- [x] Explain simply
- [x] Explain deeply
- [x] Examples
- [x] Generated notes
- [x] Editable notes
- [x] Source-linked notes

## Phase 17 — Flashcards
- [x] Generate
- [x] Edit
- [x] Delete
- [x] Review
- [x] Shuffle
- [x] Difficulty
- [x] Performance
- [x] Spaced repetition later

## Phase 18 — Test Generator
Question types:
- [x] MCQ
- [ ] True/False
- [ ] Short answer
- [ ] Fill in the blank
- [ ] Descriptive

Controls:
- [x] Number
- [x] Difficulty
- [x] Topic
- [x] Source
- [x] Type
- [x] Time limit

## Phase 19 — Examination Mode
- [x] Start
- [x] Timer
- [x] Navigation
- [x] Mark for review
- [x] Save answers
- [x] Submit
- [x] Results

## Phase 20 — Evaluation
- [x] Score
- [x] Accuracy
- [x] Correct/incorrect
- [x] Topic performance
- [x] Difficulty performance
- [x] Time per question
- [x] Mistake tracking

## Phase 21 — Analytics
- [x] Tests completed
- [x] Average score
- [x] Questions answered
- [x] Flashcards reviewed
- [x] Study sessions
- [x] Topic performance
- [x] Score history

## Phase 22 — Search
Search across:
- [x] Workspaces
- [x] Sources
- [x] Conversations
- [x] Notes
- [x] Flashcards
- [x] Tests

## Phase 23 — Import / Export
- [x] Markdown
- [x] TXT
- [x] JSON
- [ ] PDF
- [x] Workspace export
- [x] Workspace import
- [x] Backup validation
- [x] Versioned backup format

## Phase 24 — Security
- [x] Secure API key storage
- [x] Context isolation
- [x] IPC validation
- [x] Input validation
- [x] Path validation
- [x] Prompt injection defenses
- [x] No secrets in logs
- [x] No secrets in source control
- [x] Safe document handling
- [x] Network transparency

## Phase 25 — Performance
- [x] Background processing
- [x] Streaming
- [x] Virtualized lists
- [x] Database indexes
- [x] Caching
- [x] Lazy loading
- [x] React render optimization
- [x] Large workspace testing

## Phase 26 — Testing
### Unit
- [x] Providers
- [x] Registry
- [x] Parsers
- [x] Chunking
- [x] Retrieval
- [x] Database
- [x] Quiz validation

### Integration
- [x] Provider → Gateway
- [x] Source → Parser → Index
- [x] Query → Retrieval → AI
- [x] Test → Evaluation

### E2E
- [x] Create workspace (UI)
- [x] Import document (UI, pasted text)
- [x] Indexed source verification and global search (UI/IPC)
- [x] Safe notes preview (UI regression test)
- [ ] Ask question (requires live AI provider)
- [ ] Switch model (requires live AI provider)
- [ ] Generate test (requires live AI provider)
- [ ] Complete test (requires live AI provider)
- [ ] Generate flashcards (requires live AI provider)

The automated E2E suite runs against an isolated temporary userData directory with local model discovery disabled, so it is deterministic and does not require external credentials or a running local runtime.

## Phase 27 — Accessibility
- [x] Keyboard navigation
- [x] Focus states
- [x] Screen-reader labels
- [x] Contrast
- [x] Reduced motion

## Phase 28 — Packaging
### Windows
- [x] Installer
- [x] Build test
- [x] Uninstall test

### Linux
- [x] AppImage
- [x] .deb
- [ ] Optional .rpm

### macOS
- [x] .app
- [ ] .dmg
- [ ] Build test

## Phase 29 — Documentation
- [x] README
- [x] Architecture
- [x] Database
- [x] Providers
- [x] Security
- [x] Development setup
- [ ] Installation
- [ ] Troubleshooting
- [x] API documentation
- [x] ADRs

# MVP

The MVP should include:
- [x] Electron
- [x] React
- [x] TypeScript
- [x] SQLite
- [x] Workspace system
- [x] PDF/TXT/Markdown
- [x] Document processing
- [x] RAG
- [x] Citations
- [x] AI abstraction
- [x] At least one cloud provider
- [x] OpenAI-compatible provider
- [x] Ollama
- [x] Model switching
- [x] AI chat
- [x] MCQ generation
- [x] Test system
- [x] Scoring
- [x] Flashcards
- [x] Secure credential storage

# V1
- DOCX
- OpenAI
- Gemini
- Anthropic
- OpenRouter
- LM Studio
- Multiple API keys
- Local model detection
- Notes
- Search
- Import/export
- Backup
- Analytics

# V2
- Adaptive learning
- Model routing
- Provider fallback
- Cost tracking
- YouTube
- Web sources
- Audio
- Vision
- Mind maps
- Spaced repetition

# V3 / Experimental
- AI Tutor
- Voice Tutor
- Research Mode
- Knowledge Graph
- Collaboration
- Plugin system
- MCP
- Mobile companion
- Sync
- Custom agents

# First Vertical Slice

Build this before expanding:

`Electron → React → Create Workspace → Import PDF → Extract Text → Store Source → Configure Ollama → Select Local Model → Ask Question → Retrieve Text → Generate Answer → Display Citation`

# Definition of Done

A feature is complete only when:
- [ ] UI exists
- [ ] Logic exists
- [ ] Persistence exists where required
- [ ] Loading state exists
- [ ] Empty state exists
- [ ] Error handling exists
- [ ] Security is considered
- [ ] Tests exist where appropriate
- [ ] Documentation exists
- [ ] Supported-platform behavior is verified

# Golden Rule

Build the system, not the demo.

No provider-specific logic in UI.
No hardcoded API keys.
No assumptions that every model has every capability.
No blocking the UI with expensive work.
No trusting AI-generated structured data without validation.
Every major subsystem must remain replaceable.

# Completed Post-MVP Enhancements

## UI Redesign (Academic & Editorial Workstation)
- Design token system: "Ink & Graphite" dark theme, "Parchment & Warm Editorial" light theme
- Shared `cn()` utility for Tailwind class merging
- Shared `Prose` component replacing `dangerouslySetInnerHTML` in chat responses
- `.prose-chat` CSS module with `font-serif` typography and code-block styling
- `:focus-visible` outlines for keyboard navigation
- `prefers-reduced-motion` media query disabling animations
- Removed novelty branding: "Sparkles" icon, loud model status badges, emoji from UI
- Quiet sidebar footer showing active model name instead of "LOCAL RUNTIME"/"HYBRID AI"
- Standardized radii: controls 4px, inputs/buttons 6px, modals/dialogs 8px

## Folder Restructure
Moved from flat `components/`, `layout/`, `common/`, and single `stores/` directories to feature-scoped layout:

```text
src/renderer/src/
├── layout/          # AppShell, Header, Sidebar
├── common/          # CommandPalette, Prose, ToastContainer
├── core/            # workspaceStore, modelStore, themeStore, toastStore
├── features/
│   ├── analytics/
│   ├── chat/
│   ├── flashcards/
│   ├── learning/
│   ├── notes/
│   ├── pomodoro/
│   ├── settings/
│   ├── sources/
│   ├── tests/
│   └── workspaces/
```

Each feature contains: `components/`, `store/`, `hooks/`, `services/`, `types/`.

## Binaries
Built and placed in `release/`:
- `Learn and Test-1.0.0.AppImage` (Linux x64)
- `Learn and Test Setup 1.0.0.exe` (Windows x64 NSIS installer)

macOS DMG requires a Mac host due to `sips` dependency.
