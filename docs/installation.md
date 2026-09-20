# Learn&Test — Installation Guide

Learn&Test is a cross-platform desktop application engineered for local-first studying, verifiable AI citations, exam generation, and active recall flashcards.

---

## Prerequisites

- **Node.js**: v20 or v22+ recommended
- **pnpm**: v9+ (preferred package manager)
- **Local AI (Optional but Recommended)**:
  - [Ollama](https://ollama.ai) running on `http://127.0.0.1:11434`
  - Or [LM Studio](https://lmstudio.ai) running local server on `http://127.0.0.1:1234/v1`

---

## Getting Started (Development)

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Frictionalfor/Learn-Test.git
   cd Learn-Test
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Run development mode:**
   ```bash
   pnpm dev
   ```

4. **Verify types and test suites:**
   ```bash
   pnpm typecheck
   pnpm test
   ```

---

## Production Build

To bundle the application for production:

```bash
# Compile renderer and main process
pnpm build
```

The output bundles are generated into `out/main/`, `out/preload/`, and `out/renderer/`.

---

## AI Provider Configuration

Learn&Test is multi-provider:
- **Local Runtimes (Zero Cloud Network Calls)**:
  - Start Ollama (`ollama run llama3.2` or `ollama run qwen2.5:7b`).
  - Learn&Test auto-detects running local instances upon window focus or startup.
- **Cloud Providers**:
  - Open **Settings** (`Ctrl+,` or Header gear icon).
  - Add API keys for Google Gemini, Anthropic Claude, OpenAI, or OpenRouter.
  - Keys are encrypted locally using OS secure storage / AES-256 and never logged or exposed in URLs.
