# Learn&Test — Troubleshooting Guide

Common issues, diagnostic steps, and resolutions for Learn&Test.

---

## 1. Local Model Discovery (Ollama / LM Studio)

### Symptoms
- "No local models detected" banner or empty model selector.

### Checks & Resolutions
1. **Verify Ollama daemon is active**:
   ```bash
   curl http://127.0.0.1:11434/api/tags
   ```
   If connection is refused, launch Ollama:
   ```bash
   ollama serve
   ```
2. **Verify models are pulled**:
   ```bash
   ollama list
   ```
   If no models are installed, download a lightweight model:
   ```bash
   ollama pull llama3.2
   # or for embeddings:
   ollama pull nomic-embed-text
   ```
3. **Trigger manual detection**:
   - Open Settings (`Ctrl+,`) and click **Scan Local Runtimes**.
   - Or simply click back onto the Learn&Test window (window focus triggers an automatic background scan).

---

## 2. Cloud Model Demands & Rate Limits (Gemini / Anthropic / OpenAI)

### Symptoms
- 503 ("Model experiencing high demand") or 429 ("Rate limit exceeded").

### Architectural Resolution
Learn&Test includes automatic model cascade fallback:
- In `GeminiAdapter`, if a model encounters high demand (503) or rate limits (429), it automatically cascades across `gemini-3.6-flash`, `gemini-flash-latest`, and `gemini-3.5-flash` with exponential backoff before failing.
- Cloud credentials use secure header-based authentication (`x-goog-api-key`, `Authorization: Bearer`, `x-api-key`) and are never leaked in network URLs.

---

## 3. Document Parsing & Size Limits

### Supported Document Types
- **PDF** (`.pdf`): parsed via `pdf-parse`
- **Markdown / Text** (`.md`, `.txt`): parsed with section splitting
- **Word Documents** (`.docx`): parsed via `mammoth`

### File Size Limits
- Maximum allowed file size for source import is **100MB**. Files larger than 100MB are rejected at IPC boundary to protect memory.
- Document processing pipeline has a **5-minute timeout** safety cap to prevent unhandled background hangs on corrupted files.

### Re-indexing
- If a document was imported while offline or updated on disk, click the **Re-index** icon next to the source in the Library to re-extract and re-generate FTS5 indices.

---

## 4. Privacy Mode Enforcement

### Verification
- When **Privacy Mode (Local Only)** is enabled in Settings, all cloud provider network requests are blocked at the `AIGateway` and `ModelRouter` level.
- If no local model is running, the app will explicitly alert you to start Ollama rather than falling back to cloud models silently.
