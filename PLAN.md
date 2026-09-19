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
- [ ] Final requirements
- [ ] Architecture review
- [ ] Database review
- [ ] Provider abstraction review
- [ ] Security review

## Phase 1 — Repository Foundation
- [ ] Initialize repository
- [ ] Electron
- [ ] React
- [ ] TypeScript
- [ ] Vite
- [ ] Tailwind
- [ ] ESLint
- [ ] Prettier
- [ ] pnpm
- [ ] Production builds
- [ ] README

## Phase 2 — Electron Foundation
- [ ] Main process
- [ ] Preload
- [ ] Renderer
- [ ] Secure IPC
- [ ] Context isolation
- [ ] Window management
- [ ] Filesystem abstraction

## Phase 3 — UI Foundation
- [ ] Application shell
- [ ] Sidebar
- [ ] Header
- [ ] Main content area
- [ ] Modal system
- [ ] Toasts
- [ ] Loading states
- [ ] Error states
- [ ] Empty states
- [ ] Command palette
- [ ] Global search
- [ ] Theme system

## Phase 4 — Workspace System
- [ ] Create workspace
- [ ] Open workspace
- [ ] Rename workspace
- [ ] Archive workspace
- [ ] Delete workspace
- [ ] Workspace search
- [ ] Workspace metadata
- [ ] Workspace statistics

## Phase 5 — Source System
Initial formats:
- [ ] PDF
- [ ] TXT
- [ ] Markdown
- [ ] DOCX

Features:
- [ ] Import
- [ ] Remove
- [ ] Rename
- [ ] Metadata
- [ ] Processing status
- [ ] Re-index
- [ ] Source search
- [ ] Source selection

## Phase 6 — Document Processing
Pipeline:
`File → Parser → Text → Cleaning → Metadata → Chunking → Embedding → Index`

- [ ] Parser abstraction
- [ ] PDF parser
- [ ] TXT parser
- [ ] Markdown parser
- [ ] DOCX parser
- [ ] Normalization
- [ ] Page tracking
- [ ] Section tracking
- [ ] Chunking
- [ ] Chunk storage
- [ ] Processing queue
- [ ] Background processing

## Phase 7 — Knowledge / RAG
- [ ] Embedding abstraction
- [ ] Local embeddings
- [ ] Vector storage
- [ ] Similarity search
- [ ] Top-K retrieval
- [ ] Metadata filtering
- [ ] Source filtering
- [ ] Context limits
- [ ] Citation system
- [ ] Retrieval testing

## Phase 8 — AI Provider System
- [ ] AIProvider interface
- [ ] Provider registry
- [ ] Model registry
- [ ] Capability system
- [ ] Streaming abstraction
- [ ] Error abstraction
- [ ] Health checks
- [ ] Request normalization
- [ ] Response normalization

## Phase 9 — Providers
- [ ] OpenAI
- [ ] Google Gemini
- [ ] Anthropic
- [ ] OpenRouter
- [ ] Ollama
- [ ] LM Studio
- [ ] Generic OpenAI-compatible APIs

Each provider should support only capabilities it actually exposes.

## Phase 10 — Credentials
- [ ] Add credential
- [ ] Delete credential
- [ ] Rename credential
- [ ] Test credential
- [ ] Multiple credentials per provider
- [ ] Default credential
- [ ] OS secure storage
- [ ] Mask secrets
- [ ] Never log secrets

## Phase 11 — Model Registry
- [ ] Register models
- [ ] Discover models
- [ ] Refresh models
- [ ] Availability detection
- [ ] Capability metadata
- [ ] Search
- [ ] Filtering
- [ ] Cloud/local grouping

## Phase 12 — Local Model Detection
Detect:
- [ ] Ollama
- [ ] LM Studio
- [ ] Other OpenAI-compatible local endpoints

Startup:
`Detect runtime → Detect endpoint → Query models → Register models → Display`

## Phase 13 — Model Switching
- [ ] Model selector
- [ ] Provider grouping
- [ ] Local/cloud indicator
- [ ] Capability indicator
- [ ] Runtime switching
- [ ] Conversation model tracking
- [ ] Workspace defaults

## Phase 14 — Model Routing
Modes:
- [ ] Manual
- [ ] Task-based
- [ ] Automatic
- [ ] Fallback

Example:
`Chat → Model A`
`Summary → Model B`
`Quiz → Model C`
`Embeddings → Model D`

## Phase 15 — Chat
- [ ] Conversations
- [ ] Rename
- [ ] Delete
- [ ] Send
- [ ] Streaming
- [ ] Stop
- [ ] Regenerate
- [ ] Edit
- [ ] Delete message
- [ ] Copy
- [ ] Source-aware chat
- [ ] Citations
- [ ] Model switching

## Phase 16 — Learning Tools
- [ ] Short summary
- [ ] Detailed summary
- [ ] Key concepts
- [ ] Exam summary
- [ ] Explain simply
- [ ] Explain deeply
- [ ] Examples
- [ ] Generated notes
- [ ] Editable notes
- [ ] Source-linked notes

## Phase 17 — Flashcards
- [ ] Generate
- [ ] Edit
- [ ] Delete
- [ ] Review
- [ ] Shuffle
- [ ] Difficulty
- [ ] Performance
- [ ] Spaced repetition later

## Phase 18 — Test Generator
Question types:
- [ ] MCQ
- [ ] True/False
- [ ] Short answer
- [ ] Fill in the blank
- [ ] Descriptive

Controls:
- [ ] Number
- [ ] Difficulty
- [ ] Topic
- [ ] Source
- [ ] Type
- [ ] Time limit

## Phase 19 — Examination Mode
- [ ] Start
- [ ] Timer
- [ ] Navigation
- [ ] Mark for review
- [ ] Save answers
- [ ] Submit
- [ ] Results

## Phase 20 — Evaluation
- [ ] Score
- [ ] Accuracy
- [ ] Correct/incorrect
- [ ] Topic performance
- [ ] Difficulty performance
- [ ] Time per question
- [ ] Mistake tracking

## Phase 21 — Analytics
- [ ] Tests completed
- [ ] Average score
- [ ] Questions answered
- [ ] Flashcards reviewed
- [ ] Study sessions
- [ ] Topic performance
- [ ] Score history

## Phase 22 — Search
Search across:
- [ ] Workspaces
- [ ] Sources
- [ ] Conversations
- [ ] Notes
- [ ] Flashcards
- [ ] Tests

## Phase 23 — Import / Export
- [ ] Markdown
- [ ] TXT
- [ ] JSON
- [ ] PDF
- [ ] Workspace export
- [ ] Workspace import
- [ ] Backup validation
- [ ] Versioned backup format

## Phase 24 — Security
- [ ] Secure API key storage
- [ ] Context isolation
- [ ] IPC validation
- [ ] Input validation
- [ ] Path validation
- [ ] Prompt injection defenses
- [ ] No secrets in logs
- [ ] No secrets in source control
- [ ] Safe document handling
- [ ] Network transparency

## Phase 25 — Performance
- [ ] Background processing
- [ ] Streaming
- [ ] Virtualized lists
- [ ] Database indexes
- [ ] Caching
- [ ] Lazy loading
- [ ] React render optimization
- [ ] Large workspace testing

## Phase 26 — Testing
### Unit
- [ ] Providers
- [ ] Registry
- [ ] Parsers
- [ ] Chunking
- [ ] Retrieval
- [ ] Database
- [ ] Quiz validation

### Integration
- [ ] Provider → Gateway
- [ ] Source → Parser → Index
- [ ] Query → Retrieval → AI
- [ ] Test → Evaluation

### E2E
- [ ] Create workspace
- [ ] Import document
- [ ] Ask question
- [ ] Switch model
- [ ] Generate test
- [ ] Complete test
- [ ] Generate flashcards

## Phase 27 — Accessibility
- [ ] Keyboard navigation
- [ ] Focus states
- [ ] Screen-reader labels
- [ ] Contrast
- [ ] Reduced motion

## Phase 28 — Packaging
### Windows
- [ ] Installer
- [ ] Build test
- [ ] Uninstall test

### Linux
- [ ] AppImage
- [ ] .deb
- [ ] Optional .rpm

### macOS
- [ ] .app
- [ ] .dmg
- [ ] Build test

## Phase 29 — Documentation
- [ ] README
- [ ] Architecture
- [ ] Database
- [ ] Providers
- [ ] Security
- [ ] Development setup
- [ ] Installation
- [ ] Troubleshooting
- [ ] API documentation
- [ ] ADRs

# MVP

The MVP should include:
- Electron
- React
- TypeScript
- SQLite
- Workspace system
- PDF/TXT/Markdown
- Document processing
- RAG
- Citations
- AI abstraction
- At least one cloud provider
- OpenAI-compatible provider
- Ollama
- Model switching
- AI chat
- MCQ generation
- Test system
- Scoring
- Flashcards
- Secure credential storage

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
