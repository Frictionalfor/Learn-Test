# Learn&Test — Technical Architecture

> An open-source product of Krow, created by Swanand Gajkeshwar. Current release: `v26.0.1`.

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

## Android Companion Architecture (`android/`)

The Android app mirrors the same layered, local-first separation using native Kotlin and Jetpack Compose:

```text
Compose UI (Sources / Notes / Study / Chat / Tools)
      ↓
MainViewModel (StateFlow<MainUiState>)
      ↓
Domain (Models, Sm2Scheduler, AIGenerators)
      ↓
Data & AI (LearnTestDatabase, LearnTestRepository, DocumentParser, KeystoreSecretStore, AIClient)
```

- **Storage:** Android `SQLiteOpenHelper` v2 (`PRAGMA foreign_keys = ON`, parameterized SQL, optional FTS5 `chunks_fts` with automatic Kotlin keyword fallback when stock SQLite lacks FTS5).
- **Documents:** Offline PDF (`pdfbox-android`) and DOCX (`ZipInputStream` + `XmlPullParser`) parsing with strict size limits.
- **AI:** HTTPS API-key-only streaming client (Google Gemini, OpenAI, Anthropic Claude, OpenRouter, custom HTTPS API).


## Update Checking Architecture

- **Desktop:** `src/main/services/UpdateService.ts` queries GitHub Releases API (`releases/latest`), enforces an HTTPS + repository allowlist, selects the matching installer asset, persists dismissed versions in SQLite `SettingsRepository`, and surfaces `UpdateModal.tsx`.
- **Android:** `android/app/src/main/java/com/learntest/app/data/UpdateChecker.kt` queries the same endpoint over HTTPS (`cleartextTrafficPermitted="false"`), prefers a trusted `.apk` asset URL, and surfaces a Material 3 dialog via `MainViewModel`.

## Website & CI/Release Architecture

- **`website/`:** Standalone static landing page (`index.html`), interactive Studio demo, live capture video (`assets/demo.mp4`), and open-source documentation portal (`docs.html`) sharing self-hosted WOFF2 fonts and light/dark tokens.
- **`.github/workflows/`:**
  - `app-ci.yml` — Desktop typecheck, Vitest, build, and headless Playwright Electron E2E
  - `android-ci.yml` — Android JDK 21 JUnit unit tests and debug APK build
  - `website-ci.yml` — Static assets, signatures, JS syntax, link checks, secret scan, and HTTP smoke test
  - `release.yml` — Native 3-OS build matrix (`ubuntu-latest` AppImage/deb, `windows-2022` NSIS exe, `macos-latest` dmg x64/arm64) + Android APK + `SHA256SUMS.txt`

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

## 25. Cross-Platform Additions (Current State)

### Encrypted Device Sync (`learntest-sync-v1`)
- **Desktop:** `src/main/services/SyncService.ts` + `src/renderer/src/features/settings/components/DeviceSyncPanel.tsx` + `src/shared/types/sync.ts` / `sync.schema.ts`.
- **Android:** `android/app/src/main/java/com/learntest/app/data/DeviceSyncManager.kt` + `MoreScreen.kt` + `LearnTestRepository.kt`.
- **Protocol:** Length-prefixed TCP frames (max 16 MB), `SHA-256("learntest-sync-v1:" || secret || ":" || otp)` key derivation, **AES-256-GCM** envelope encryption with AAD binding and ±5 min replay window, QR code pairing (`qrcode` / ZXing `core`), and encrypted peer key storage (`CredentialStorage` / `KeystoreSecretStore`).
- **Modes & merge:** `auto` (*Sync whenever*) and `ask` (*Ask before syncing* pending approval queue), animated syncing status indicators, LWW notes, max-repetition flashcards, and idempotent union for study sessions and quiz attempts.

### Note Exporters (PDF, DOCX, TXT)
- **Desktop:** `src/main/utils/noteExporters.ts` (pure TypeScript PDF 1.4, OOXML `.docx` ZIP via `zlib`, and formatted `.txt`) exposed through `ExportService` and native Save Dialog.
- **Android:** `android/app/src/main/java/com/learntest/app/data/NoteExporter.kt` (`PdfDocument`, `ZipOutputStream`, and UTF-8 `.txt`) exposed via Android SAF `CreateDocument`.

### Release & CI Matrix
- `app-ci.yml` (`ubuntu-latest`): Desktop `typecheck`, Vitest (17 files / 81 tests), `build`, and Playwright E2E.
- `android-ci.yml` (`ubuntu-latest`): JDK 21 `testDebugUnitTest` (13 tests) and `assembleDebug`.
- `website-ci.yml` (`ubuntu-latest`): Asset checks, JS syntax (`app.js`, `docs.js`), internal refs, secret scan, and HTTP MIME checks.
- `release.yml`: Native builds on `ubuntu-latest` (`.AppImage` & `.deb` `x64`), `windows-2022` (NSIS `.exe` `x64`, VS C++ tools for `better-sqlite3`), and `macos-latest` (`.dmg` `x64` & `arm64`). Creates a GitHub Release only on `v*` tag pushes.
