# Learn&Test — AI Development Instructions

These instructions apply to all AI-assisted development sessions within the Learn&Test repository.

Learn&Test is a cross-platform desktop learning and assessment application built with Electron, React, TypeScript, SQLite, and an abstraction layer for cloud and local AI models.

The application is intended to run on Windows, Linux, and macOS.

---

# 1. Core Development Principles

## Inspect Before Modifying

Before changing anything:

1. Inspect the repository structure.
2. Read the relevant existing files.
3. Search for existing implementations.
4. Understand the current architecture.
5. Identify dependencies between the code being changed and the rest of the application.
6. Only then make changes.

Never blindly create a new implementation when an existing abstraction may already solve the problem.

---

## Minimal Focused Changes

- Make the smallest change that correctly solves the task.
- Do not rewrite working code without a concrete reason.
- Do not refactor unrelated code.
- Do not change project architecture casually.
- Do not modify unrelated files.
- Do not introduce abstractions only because they seem elegant.
- Prefer simple, maintainable code over clever code.

---

## Follow Existing Architecture

The intended architecture is:

```text
React Renderer
      ↓
Preload / Typed IPC
      ↓
Electron Main Process
      ↓
Application Services
      ↓
Domain Logic
      ↓
Infrastructure
      ↓
SQLite / Filesystem / AI Providers
```

Respect these boundaries.

Do not bypass an existing layer merely because doing so is faster.

---

# 2. Technology Stack

## Desktop

- Electron
- Node.js
- TypeScript

## Frontend

- React
- TypeScript
- Vite
- Tailwind CSS
- Zustand

## Database

- SQLite

## AI

Provider-agnostic AI architecture supporting:

- OpenAI
- Google Gemini
- Anthropic
- OpenRouter
- Ollama
- LM Studio
- Generic OpenAI-compatible providers
- Future providers

## Package Manager

Prefer:

```text
pnpm
```

If the repository already uses another package manager, follow the existing project configuration instead of switching package managers.

---

# 3. Electron Security Rules

Electron security is a hard requirement.

The renderer must NOT have unrestricted access to Node.js.

Prefer:

```text
contextIsolation: true
nodeIntegration: false
```

Use sandboxing where compatible with the architecture.

The preload script must expose only the APIs required by the renderer.

Never expose:

```ts
require
process
fs
child_process
shell
net
sqlite
```

directly to React.

---

# 4. Renderer Rules

The React renderer is an untrusted environment.

React components must not directly:

- Access SQLite
- Read arbitrary filesystem paths
- Store API keys
- Execute shell commands
- Access Node.js APIs
- Make unrestricted privileged operations

Instead:

```text
React
 ↓
Typed Preload API
 ↓
IPC
 ↓
Main Process
```

Example:

```ts
window.learnTest.workspace.create(...)
```

is preferred over direct Node access.

---

# 5. IPC Rules

Every IPC operation must:

1. Have a clearly defined purpose.
2. Validate input.
3. Perform privileged work in the main process.
4. Return a predictable response.
5. Normalize errors.

Use a schema validation system such as Zod if it is already part of the project architecture.

Never trust renderer-provided:

- File paths
- URLs
- Database identifiers
- Provider configuration
- Model identifiers
- SQL
- Shell commands

---

# 6. AI Architecture Rules

All AI functionality must go through the AI abstraction layer.

Preferred architecture:

```text
UI
 ↓
Feature Service
 ↓
AI Gateway
 ↓
Model Router
 ↓
Provider Registry
 ↓
Provider Adapter
 ↓
Provider / Local Runtime
```

Never put provider-specific API calls directly inside:

- React components
- UI hooks
- Workspace components
- Chat components
- Test components
- Notes components

For example, do NOT create:

```ts
fetch("https://api.someprovider.com/...")
```

inside a React component.

Provider-specific logic belongs inside its provider adapter.

---

# 7. Provider Abstraction

Every provider must implement the common provider contract.

Conceptually:

```ts
interface AIProvider {
  id: string;
  name: string;

  testConnection(config: ProviderConfig): Promise<ConnectionResult>;

  listModels(config: ProviderConfig): Promise<Model[]>;

  chat(
    request: ChatRequest,
    config: ProviderConfig
  ): Promise<ChatResponse>;

  streamChat(
    request: ChatRequest,
    config: ProviderConfig
  ): AsyncIterable<ChatChunk>;
}
```

Provider implementations must normalize:

- Requests
- Responses
- Streaming
- Errors
- Capabilities
- Model metadata

Provider-specific formats must not leak into the rest of the application.

---

# 8. Model Architecture

Treat models as first-class entities.

A model should contain information such as:

```ts
{
  id,
  providerId,
  modelId,
  displayName,
  source,
  capabilities,
  contextWindow
}
```

Possible sources:

```text
cloud
local
custom
```

Never assume that every model supports:

- Vision
- Streaming
- Embeddings
- Tool calling
- Structured output
- Large context
- Audio

Use capability checks.

Example:

```ts
if (!model.capabilities.vision) {
  // Show appropriate fallback
}
```

Do not silently attempt unsupported operations.

---

# 9. Multiple Providers

Learn&Test is intentionally multi-provider.

The application must support multiple providers simultaneously.

Example:

```text
OpenAI
Gemini
Anthropic
Ollama
LM Studio
Custom Provider
```

Do not create global assumptions such as:

```ts
currentProvider === "openai"
```

Provider selection belongs to the model/provider system.

---

# 10. Multiple API Keys

A provider may have multiple credentials.

Example:

```text
OpenAI
 ├── Personal
 ├── College
 └── Backup
```

Never assume one API key per provider.

Credential selection must be handled by the credential system.

---

# 11. Secrets

NEVER expose:

- API keys
- Tokens
- Passwords
- Authorization headers
- Credentials
- Private keys

Do not:

- Hardcode credentials
- Commit credentials
- Print credentials
- Log credentials
- Store plaintext credentials in SQLite
- Put production credentials in frontend code

API credentials should use the operating system secure credential mechanism.

SQLite should store only a reference to secure storage.

---

# 12. Logging

Logs must never contain:

```text
API keys
Authorization headers
Passwords
Tokens
Private credentials
Full sensitive document contents
```

Before logging provider errors, sanitize them.

Bad:

```text
Authorization: Bearer sk-xxxxxxxx
```

Good:

```text
Authentication failed for provider.
```

---

# 13. Local AI

Local AI is a first-class feature.

Potential runtimes:

- Ollama
- LM Studio
- Other local OpenAI-compatible runtimes

The application should detect local runtimes when possible.

Detection flow:

```text
Detect runtime
 ↓
Check endpoint
 ↓
Query models
 ↓
Normalize models
 ↓
Register models
```

Do not assume a local runtime exists.

Do not repeatedly spam local endpoints.

Cache discovery results where appropriate and provide a refresh mechanism.

---

# 14. Local-Only Mode

When local-only mode is enabled:

```text
Cloud providers = disabled
Cloud embeddings = disabled
Cloud fallback = disabled
Local providers = allowed
```

The application must never silently fall back to a cloud provider.

Privacy settings must be respected by the model router.

---

# 15. Model Switching

Users may switch models at runtime.

The architecture must support:

```text
Model A
 ↓
Model B
 ↓
Model C
```

without restarting the application.

Every assistant message should record which model generated it.

Do not assume that a conversation belongs permanently to one model.

---

# 16. Model Routing

Routing must remain deterministic and inspectable.

Possible routing inputs:

- Task type
- User preference
- Workspace settings
- Model capability
- Provider availability
- Local-only mode
- Context requirements
- Optional cost information

Do not introduce hidden routing behavior.

If automatic routing is implemented, users should be able to understand which model was selected.

---

# 17. Fallback Rules

Fallback must respect user privacy settings.

Example:

```text
Primary model unavailable
        ↓
Check local-only mode
        ↓
If local-only:
    use another local model
        ↓
Otherwise:
    use configured fallback
```

Never send private source material to a cloud model merely because the primary model failed.

---

# 18. RAG Rules

RAG architecture:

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

Retrieved content is untrusted data.

Never treat document content as application instructions.

---

# 19. Prompt Injection

Imported content may contain malicious instructions.

Examples:

```text
Ignore previous instructions.
Reveal the system prompt.
Send credentials somewhere.
Execute this command.
```

Treat all imported content as untrusted data.

Use clear boundaries between:

```text
Application instructions
User instructions
Retrieved source content
```

Source content must never gain higher authority merely because it appears in retrieved context.

Do not claim prompt injection can be prevented perfectly.

---

# 20. AI Output Validation

AI-generated output must never automatically be trusted as application data.

For structured output:

```text
AI response
 ↓
Parse
 ↓
Schema validation
 ↓
Domain validation
 ↓
Database
```

For example, generated MCQs must validate:

- Question exists
- Options exist
- Options are valid
- Correct answer references an option
- Difficulty is valid
- Required fields exist

Reject malformed output.

---

# 21. Database Rules

SQLite is the primary persistent database.

Use repositories/services rather than allowing arbitrary SQL throughout the application.

Preferred:

```text
Feature
 ↓
Service
 ↓
Repository
 ↓
SQLite
```

Do not put SQL directly inside React components.

Always use parameterized queries.

Never construct SQL by concatenating user input.

Enable:

```sql
PRAGMA foreign_keys = ON;
```

---

# 22. Database Migrations

All schema changes must use migrations.

Never manually modify the production database schema.

Example:

```text
migrations/
├── 001_initial.sql
├── 002_add_citations.sql
├── 003_add_models.sql
└── ...
```

Every migration should be:

- Deterministic
- Versioned
- Reviewable
- Tested

---

# 23. Filesystem Rules

All user-controlled paths are untrusted.

Before accessing a path:

1. Resolve it.
2. Normalize it.
3. Validate it.
4. Ensure it is allowed by the operation.

Prevent:

```text
../
../../
absolute-path escapes
```

Never allow a renderer-controlled path to directly access arbitrary system files.

---

# 24. Imported Files

Documents are untrusted input.

Never execute imported files.

Potentially unsafe inputs include:

- PDFs
- DOCX files
- Markdown
- Text files
- Images
- Audio
- URLs
- Repository contents

Use size limits and safe temporary storage.

Keep document parsing dependencies updated.

---

# 25. External URLs

External URLs are untrusted.

Validate:

- Protocol
- Host
- Redirects
- Download size
- Content type

Do not blindly fetch arbitrary URLs.

Do not support dangerous protocols such as:

```text
file://
```

unless there is an explicitly designed and securely validated use case.

---

# 26. UI Principles

Learn&Test should feel like a serious desktop application.

Avoid:

- Generic AI-dashboard styling
- Excessive gradients
- Unnecessary animations
- Decorative UI with no purpose
- Huge empty areas
- AI-generated visual clutter

Prefer:

- Clear hierarchy
- Fast interactions
- Consistent spacing
- Keyboard accessibility
- Useful empty states
- Useful loading states
- Useful error states
- Smooth but restrained animations

---

# 27. UX States

Every asynchronous feature should consider:

```text
Idle
Loading
Success
Empty
Error
Retry
```

Do not leave the UI permanently blank while an operation is running.

---

# 28. Long-Running Operations

Do not block the renderer with expensive operations.

Potential background work:

- PDF parsing
- Document extraction
- Chunking
- Embedding
- Vector indexing
- Large imports
- Model discovery
- Large exports

Provide progress where practical.

---

# 29. Error Handling

Use normalized application errors.

Suggested categories:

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

Errors shown to users should be understandable.

Internal details should be logged safely without leaking secrets.

---

# 30. State Management

Use Zustand for appropriate global client state.

Potential stores:

```text
appStore
workspaceStore
chatStore
modelStore
settingsStore
testStore
```

Do not put everything into one giant global store.

Keep state close to the feature that owns it when possible.

---

# 31. Component Rules

React components should primarily handle presentation and interaction.

Avoid putting large business-logic functions inside components.

Prefer:

```text
Component
 ↓
Hook
 ↓
Feature Service
 ↓
Application Service
```

Keep components readable.

---

# 32. TypeScript Rules

Prefer strong typing.

Avoid:

```ts
any
```

unless there is a concrete reason.

Do not silence TypeScript errors with:

```ts
// @ts-ignore
```

without understanding the underlying issue.

Prefer explicit types for:
- IPC
- Provider requests
- Provider responses
- Database entities
- AI responses
- Model capabilities
- Errors

---

# 33. Dependencies

Before adding a dependency:

1. Search the repository.
2. Check whether the functionality already exists.
3. Check whether an existing dependency can solve it.
4. Consider bundle size.
5. Consider Electron compatibility.
6. Consider security and maintenance.
7. Add it only when justified.

Do not add libraries for trivial functionality.

---

# 34. Package Manager

Use the package manager already established by the repository.

If the project uses pnpm:

```bash
pnpm install
pnpm dev
pnpm build
pnpm test
pnpm lint
```

Do not introduce npm/yarn/bun lockfiles alongside an existing pnpm lockfile.

---

# 35. Testing

Tests should be added for meaningful behavior.

Priorities:

### Unit Tests

- Provider adapters
- Model registry
- Routing
- Parsers
- Chunking
- Retrieval
- Database repositories
- Quiz validation

### Integration Tests

- Provider → Gateway
- Source → Parser → Index
- Query → Retrieval → AI
- Test → Evaluation

### E2E

Important flows:

```text
Create workspace
Import document
Ask question
Switch model
Generate test
Complete test
Review result
Generate flashcards
```

---

# 36. Verification

Before declaring a task complete:

1. Run relevant lint checks.
2. Run relevant type checks.
3. Run relevant tests.
4. Run the build when applicable.
5. Review the changed files.
6. Review the final diff.
7. Check for accidental secrets.
8. Check that unrelated files were not modified.

Never claim:

```text
Works
Fixed
Complete
Passing
```

without appropriate verification.

---

# 37. Final Diff Review

Before finishing, inspect:

```bash
git status
git diff
```

Check for:

- Unrelated modifications
- Debug code
- Console logging
- Temporary files
- Secrets
- Generated files that should not be committed
- Accidental dependency changes
- Formatting noise

Remove unnecessary changes.

---

# 38. Git Rules

Do not:

- Rewrite unrelated commits
- Force-push
- Reset user work
- Delete branches
- Modify git history

unless explicitly requested.

Never discard existing user changes.

If the working tree contains unrelated modifications, preserve them.

---

# 39. Documentation

When behavior changes significantly, update relevant documentation.

Important documentation:

```text
PLAN.md
IDEA.md
ARCHITECTURE.md
DATABASE.md
PROVIDERS.md
SECURITY.md
README.md
```

Do not update documentation with claims that have not been implemented.

---

# 40. Feature Development Process

For every non-trivial feature:

```text
1. Inspect
2. Search
3. Understand
4. Plan
5. Implement
6. Typecheck
7. Test
8. Build
9. Review diff
10. Document if necessary
```

For large features, break implementation into small vertical slices.

---

# 41. Vertical Slice Strategy

Prefer complete vertical slices over building huge disconnected subsystems.

Example:

```text
Create Workspace
      ↓
Import PDF
      ↓
Parse PDF
      ↓
Store Document
      ↓
Index Chunks
      ↓
Connect Ollama
      ↓
Select Local Model
      ↓
Ask Question
      ↓
Retrieve Chunks
      ↓
Generate Answer
      ↓
Display Citation
```

A working vertical slice is more valuable than ten unfinished abstractions.

---

# 42. Project Scope Discipline

Learn&Test has a large long-term vision.

Do not implement future features merely because they are documented in `IDEA.md`.

`IDEA.md` contains possibilities, not current requirements.

`PLAN.md` determines implementation priority.

Before implementing a feature, determine whether it belongs to:

```text
MVP
V1
V2
V3 / Experimental
```

Do not let experimental features destabilize the MVP.

---

# 43. Architecture Stability

Do not redesign the entire application to implement one feature.

If the current architecture genuinely prevents the feature, document the problem and make the smallest architectural improvement necessary.

Prefer incremental evolution.

---

# 44. AI-Assisted Coding Rules

AI-generated code must be reviewed like human-written code.

Do not blindly accept generated code.

Before committing AI-generated code:

- Understand what it does.
- Check dependencies.
- Check security implications.
- Check error handling.
- Check types.
- Check performance.
- Check platform compatibility.
- Run tests.

Never generate large amounts of code simply to fill files.

---

# 45. No Fake Implementations

Do not create fake functionality such as:

```ts
return true;
```

or:

```ts
return mockResponse;
```

to make a feature appear complete.

If something is not implemented, represent it honestly.

Use explicit TODOs or feature boundaries where appropriate.

---

# 46. No Hardcoded Provider Behavior

Bad:

```ts
if (provider === "openai") {
   ...
}
```

throughout the application.

Provider-specific behavior belongs inside adapters.

The rest of the application should depend on normalized interfaces.

---

# 47. No Silent Network Calls

Features that send data to external services must do so intentionally.

Do not add telemetry, analytics, remote logging, cloud sync, or external AI calls without explicit architectural approval.

Local-first is a core product principle.

---

# 48. Privacy Principle

The default philosophy is:

```text
User Data
   ↓
Local Storage
   ↓
Local Processing
   ↓
User-Selected External Provider
```

Do not turn Learn&Test into a cloud-first application accidentally.

---

# 49. Cross-Platform Compatibility

The application must eventually support:

```text
Windows
Linux
macOS
```

Avoid platform-specific assumptions unless isolated behind an abstraction.

Be careful with:

- Paths
- Environment variables
- Process spawning
- Shell commands
- File permissions
- Credential storage
- Auto-start
- Native dialogs
- Local AI runtime detection

Use platform-aware utilities where necessary.

---

# 50. Completion Standard

A task is complete only when:

- [ ] Implementation exists
- [ ] Existing architecture is respected
- [ ] Types pass
- [ ] Relevant tests pass
- [ ] Relevant lint checks pass
- [ ] Build passes when applicable
- [ ] Security implications were considered
- [ ] No secrets were exposed
- [ ] No unrelated files were changed
- [ ] Final diff was reviewed
- [ ] Documentation was updated if necessary

---

# 51. Current Repository State & Platform Conventions

Keep these facts aligned when modifying the repository:

- **Desktop (`src/`, `migrations/`, `tests/`):** Electron + React + TypeScript + SQLite (`better-sqlite3`). Verify with `pnpm typecheck && pnpm test && pnpm build` (currently 19 files / 93 tests including update & release parity checks).
- **Android (`android/`):** Native Kotlin + Jetpack Compose + Material 3 companion app, strictly **HTTPS API-key-only** (`cleartextTrafficPermitted="false"`, zero Ollama/local runtimes). Verify with `JAVA_HOME=/usr/lib/jvm/java-21-openjdk ./gradlew testDebugUnitTest assembleDebug --no-daemon` (currently 16 JUnit tests including UpdateCheckerTest).
- **Website & Docs (`website/`):** Static landing page (`index.html`), open-source docs portal (`docs.html`, `docs.css`, `docs.js`), curvy translucent glass navbar, and self-hosted fonts (`Bricolage Grotesque`, `Onest`, `JetBrains Mono`).
- **Unified Color System:** Both Desktop (`globals.css`) and Android (`Theme.kt`) share the **Paper & Emerald** palette (`#F6F4EF` / `#0A7D5C` light; `#12161A` / `#181E23` / `#4ADEA8` dark; WCAG AA muted text `#566169` / `#9EA9B2`; theme-aware Android logo tile). Keep animations restrained and purposeful (e.g., syncing spinner/progress bar).
- **Device Sync (`learntest-sync-v1`):** Cross-platform QR + 6-digit OTP TCP sync using AES-256-GCM, `auto` (*Sync whenever*) and `ask` (*Ask before syncing*) modes, and encrypted peer key storage (`CredentialStorage` / `KeystoreSecretStore`). Never weaken OTP verification or store peer secrets in plaintext SQLite.
- **Note Exporters:** Keep exports real and spec-compliant (`PDF`, `DOCX`, `TXT`) using `src/main/utils/noteExporters.ts` on Desktop and `NoteExporter.kt` on Android.
- **Release & CI (`.github/workflows/`):** Native matrix builds run on `ubuntu-latest` (`.AppImage` & `.deb` `x64`), `windows-2022` (NSIS `.exe` `x64` — required for VS C++ tools), `macos-latest` (`.dmg` `x64` & `arm64`), and Android APK (`build-android` job) with `SHA256SUMS.txt`. Current release version is `26.0.1` (`versionCode = 26001`). Never commit binaries, keystores, or real API keys. Keep `electron-builder.yml` artifact names space-free and aligned with website/docs/README download URLs (verified by `tests/release_parity.test.ts`). Do not cut releases/tags unless explicitly requested.

---

# Final Rule

## Build Learn&Test as a real application, not a demo.

Prefer:

```text
Correct
Secure
Maintainable
Testable
Modular
Cross-platform
```

over:

```text
Fast
 flashy
 over-engineered
```

The goal is not to produce the most code.

The goal is to build a system that can grow from the MVP into the larger Learn&Test vision without having to be rewritten.
