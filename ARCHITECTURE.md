# Learn&Test — Technical Architecture

## 1. Stack

- Electron
- React
- TypeScript
- Vite
- Tailwind CSS
- Zustand
- SQLite
- Node.js

## 2. High-Level Architecture

```text
┌──────────────────────────────────────────────┐
│                 React Renderer               │
│ Dashboard / Workspace / Chat / Tests / Notes│
└───────────────────────┬──────────────────────┘
                        │
                  Secure IPC API
                        │
┌───────────────────────▼──────────────────────┐
│              Electron Main Process           │
│ Application Services / DB / AI / Filesystem │
└───────────────┬────────────────┬─────────────┘
                │                │
          ┌─────▼─────┐   ┌──────▼────────┐
          │  SQLite   │   │ AI Providers  │
          └───────────┘   └───────────────┘
```

## 3. Electron Processes

### Main
Responsible for:
- Lifecycle
- Windows
- Database
- Filesystem
- Secure credentials
- Provider operations
- Local runtime detection
- IPC handlers

### Preload
Expose only a typed, controlled API:

```ts
window.learnTest.workspace.create()
window.learnTest.sources.import()
window.learnTest.ai.chat()
```

Do not expose unrestricted Node APIs.

### Renderer
Responsible for:
- UI
- Navigation
- User interaction
- UI state
- Rendering application data

The renderer should not directly access SQLite, filesystem, credentials, or arbitrary Node APIs.

## 4. IPC

Example channels:

```text
workspace:create
workspace:list
workspace:get
workspace:update
workspace:delete

source:import
source:list
source:delete
source:process

ai:providers
ai:models
ai:chat
ai:stop

test:create
test:submit
test:results
```

Every input must be validated.

## 5. Layers

```text
Presentation
     ↓
Application Services
     ↓
Domain Logic
     ↓
Infrastructure
```

### Presentation
React components, hooks, UI state.

### Application
Services such as:
- WorkspaceService
- SourceService
- ChatService
- TestService
- FlashcardService
- ModelService
- ProviderService
- SearchService

### Domain
Entities, interfaces, business rules, validation.

### Infrastructure
SQLite repositories, file storage, provider adapters, parsers, embeddings, OS integrations.

## 6. AI Architecture

```text
React
 ↓
ChatService
 ↓
AIGateway
 ↓
ModelRouter
 ↓
ProviderRegistry
 ↓
ProviderAdapter
 ↓
Cloud API / Local Runtime
```

## 7. AI Gateway

```ts
interface AIGateway {
  chat(request: ChatRequest): Promise<ChatResponse>;
  streamChat(request: ChatRequest): AsyncIterable<ChatChunk>;
  listModels(): Promise<Model[]>;
  healthCheck(providerId: string): Promise<HealthStatus>;
}
```

## 8. Provider Registry

```text
OpenAI
Gemini
Anthropic
OpenRouter
Ollama
LM Studio
Custom OpenAI-Compatible
```

## 9. Model Registry

The registry combines:
- Configured cloud models
- Provider-discovered models
- Detected local models

Example:

```ts
interface Model {
  id: string;
  providerId: string;
  modelId: string;
  displayName: string;
  source: "cloud" | "local" | "custom";
  capabilities: {
    chat: boolean;
    streaming: boolean;
    vision: boolean;
    embeddings: boolean;
    tools: boolean;
    structuredOutput: boolean;
  };
  contextWindow?: number;
}
```

## 10. Capability-Based Design

Never assume every model supports every operation.

Check capabilities before use and provide an alternative when unsupported.

## 11. Model Router

Input:
- Task
- Workspace
- User settings
- Available models
- Provider status

Output:
- Selected model

## 12. RAG

```text
Source
 ↓
Parser
 ↓
Document
 ↓
Chunker
 ↓
Embedding
 ↓
Vector Store
```

Query:

```text
Question
 ↓
Embedding
 ↓
Vector Search
 ↓
Relevant Chunks
 ↓
Context Builder
 ↓
AI Gateway
```

## 13. Source Pipeline

```text
Imported
 ↓
Queued
 ↓
Parsing
 ↓
Extracted
 ↓
Chunking
 ↓
Embedding
 ↓
Indexed
 ↓
Ready
```

Failure from any stage goes to a `Failed` state with an error.

## 14. Background Work

Move expensive work away from the UI:
- PDF parsing
- Embeddings
- Indexing
- Model discovery
- Large imports

Use workers/processes where appropriate.

## 15. Database

SQLite is the persistence layer. Repositories hide the database implementation.

```text
Service
 ↓
Repository
 ↓
SQLite
```

## 16. Filesystem

Prefer metadata in SQLite and large files in filesystem storage.

Example:

```text
Learn&Test/
├── database.sqlite
├── sources/
│   └── workspace-id/
├── cache/
├── exports/
└── logs/
```

## 17. Search

Use:
- SQLite FTS for keyword search
- Vector retrieval for semantic search

Keep these concepts separate.

## 18. Events

Examples:

```text
workspace.created
source.imported
source.indexed
model.detected
provider.connected
test.completed
flashcard.reviewed
```

## 19. Error Model

```ts
type AppError = {
  code: string;
  message: string;
  category: ErrorCategory;
  retryable: boolean;
};
```

Categories:

```text
AUTHENTICATION
NETWORK
PROVIDER
DATABASE
FILESYSTEM
PARSING
VALIDATION
MODEL
SECURITY
UNKNOWN
```

## 20. State Management

Use Zustand for global client state.

Possible stores:
- appStore
- workspaceStore
- chatStore
- modelStore
- settingsStore
- testStore

Use TanStack Query where asynchronous application data benefits from caching/query semantics.

## 21. Feature Structure

```text
features/chat/
├── components/
├── hooks/
├── services/
├── types/
├── store/
└── index.ts
```

Shared cross-cutting concerns live outside `features/`:

```text
renderer/src/
├── layout/        # AppShell, Header, Sidebar
├── common/        # CommandPalette, Prose, ToastContainer
├── core/          # Global Zustand stores (workspace, model, theme, toast)
├── utils/         # Shared helpers
└── styles/        # Tailwind v4 globals and tokens
```

## 22. Security Boundary

```text
Untrusted Renderer
        ↓
Validated IPC
        ↓
Trusted Main Process
        ↓
Database / Filesystem / Providers
```

## 23. Architectural Rule

No React component should know how:
- SQLite works
- API keys are stored
- Ollama works
- PDF parsing works
- Vector search works

React calls application services.

## 24. Final Architecture Goal

Adding or replacing a provider/local runtime should not require rewriting chat, tests, notes, workspaces, or the UI.
