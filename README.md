<p align="center">
  <img src="./build/icon.png" alt="Learn&Test logo" width="112" height="112" />
</p>

<h1 align="center">Learn&amp;Test</h1>

<p align="center">
  Local-first desktop and Android learning &amp; assessment workspace — source-grounded citations, exams, SM-2 flashcards, study notes, and provider-agnostic AI.
</p>

<p align="center">
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/app-ci.yml"><code>Application CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/android-ci.yml"><code>Android CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/website-ci.yml"><code>Website CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/security-scan.yml"><code>Security Scan</code></a><br />
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/sync-and-export-ci.yml"><code>Sync &amp; Export CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/theme-contrast-ci.yml"><code>Theme Parity CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/docs-links.yml"><code>Docs &amp; Links CI</code></a> ·
  <a href="https://github.com/Frictionalfor/Learn-Test/actions/workflows/dependency-audit.yml"><code>Dependency Hygiene</code></a>
</p>

<p align="center">
  <code>A Krow Product</code>
</p>

<p align="center">
  <strong>Learn&amp;Test is a product of Krow.</strong><br />
  Learn&amp;Test is developed and maintained as part of the Krow ecosystem. Krow is the brand behind the project, while Learn&amp;Test remains its own independent product with a dedicated application, website, documentation and repository.
</p>

<p align="center">
  <strong>Created by Swanand Gajkeshwar.</strong><br />
  <a href="https://krow-mocha.vercel.app/">Krow Website</a> ·
  <a href="https://github.com/krowft/">Krow GitHub</a>
</p>

---

## Download v26.0.1

| Platform | Download | Notes |
| :--- | :--- | :--- |
| **Linux (x64)** | [AppImage](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-x64.AppImage) · [.deb](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-amd64.deb) | Use `--appimage-extract-and-run` if `libfuse2` is absent |
| **Windows (x64)** | [NSIS Setup .exe](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-Setup-26.0.1-x64.exe) | Native `windows-2022` build |
| **macOS** | [Apple Silicon (.dmg)](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-arm64.dmg) · [Intel (.dmg)](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-x64.dmg) | Native `arm64` and `x64` DMGs |
| **Android (API 26–35)** | [LearnAndTest-26.0.1-android.apk](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/LearnAndTest-26.0.1-android.apk) | HTTPS API-key-only companion app |
| **Checksums** | [SHA256SUMS.txt](https://github.com/Frictionalfor/Learn-Test/releases/download/v26.0.1/SHA256SUMS.txt) | [All release notes & assets](https://github.com/Frictionalfor/Learn-Test/releases/tag/v26.0.1) |

---

## Demos

| Desktop (Electron) | Android (Kotlin / Jetpack Compose) |
| :--- | :--- |
| <a href="./website/assets/demo.mp4"><img src="./website/assets/demo-poster.png" alt="Learn&amp;Test Desktop Demo" width="420" /></a><br />[Watch desktop demo (`demo.mp4`)](./website/assets/demo.mp4) | [Watch Android demo (`android-demo.mp4`)](./website/assets/android-demo.mp4)<br />Walkthrough of Sources, Notes, Study, Chat, Tools, and Device Sync with QR scanning |

---

## Platforms

| Platform | Stack | AI Providers | Storage |
| :--- | :--- | :--- | :--- |
| **Desktop** (Linux, Windows, macOS) | Electron, React, TypeScript, Vite, Tailwind CSS, Zustand | Ollama, LM Studio, OpenAI, Google Gemini, Anthropic, OpenRouter, custom OpenAI-compatible | SQLite (`better-sqlite3` + FTS5 BM25 + optional local embeddings) |
| **Android** (`android/`, API 26–35) | Kotlin, Jetpack Compose, Material 3, Gradle | HTTPS API-key-only: Google Gemini, OpenAI, Anthropic Claude, OpenRouter, custom HTTPS API | SQLite (`SQLiteOpenHelper`, optional FTS5 + keyword fallback) + Android Keystore |
| **Website & Docs** (`website/`) | Plain HTML, CSS, JS, self-hosted WOFF2 fonts | Static landing page, interactive demo, video (`demo.mp4`), and full docs hub (`docs.html`) | Zero external runtime dependencies |

---

## Desktop Features

- **Workspaces & Sources:** Multi-workspace library with PDF, Markdown, DOCX, and plain-text ingestion, sliding-window chunking, and SQLite FTS5 BM25 search (with hybrid local embedding reranking when Ollama/LM Studio exposes an embedding model).
- **Grounded Chat & Citations:** Multi-turn SQLite history, streaming responses with cancellation, clickable excerpt citations, runtime model switching, and safe Markdown rendering (`Prose` component; no `dangerouslySetInnerHTML`).
- **Local-Only Privacy Mode:** Global toggle that blocks cloud providers and prevents silent cloud fallback.
- **Assessments & Active Recall:** AI-generated MCQs with Zod schema validation and discrepancy warnings when malformed items are skipped, timed quiz mode, and SM-2 spaced-repetition flashcards.
- **Notes, Synthesis, Pomodoro & Analytics:** Unified Paper & Emerald UI (matched dark slate `#12161A` / `#181E23` surfaces and WCAG AA contrast), Markdown notes with **PDF, DOCX, and TXT export**, summarization/explanation tools, focus timer, study ledger, global search, and workspace export.
- **Device Sync (QR + OTP):** Encrypted peer-to-peer LAN sync (`learntest-sync-v1`, AES-256-GCM + shared 6-digit OTP) for notes, flashcards, quiz attempts, and study sessions with **Sync whenever** and **Ask before syncing** modes plus live syncing progress animation.
- **Electron Security:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, dialog-authorized file imports, OS-backed credential encryption (`safeStorage` with hardened AES-256-GCM fallback), and secret redaction.

## Android App (`android/`)

A native Kotlin + Jetpack Compose companion app using the unified **Paper & Emerald** design system:

- **Sources:** SAF import for PDF (`pdfbox-android`), DOCX (ZIP/XML pull parser with decompression cap), Markdown, and TXT, plus pasted text indexing and chunk search.
- **Notes:** Unboxed Markdown notes with a Write/Preview bottom sheet, zero-WebView safe Compose Markdown renderer (`SafeMarkdown`), and **PDF, DOCX, and TXT export** (single note or all notes).
- **Device Sync:** QR code + 6-digit shared OTP LAN sync (`learntest-sync-v1`, AES-256-GCM) compatible with Desktop, with **Sync whenever** and **Ask before syncing** modes plus animated syncing status.
- **Study:** SM-2 flashcards (`Again` / `Hard` / `Good` / `Easy`), manual & AI-drafted quizzes with strict JSON validation, and summary/outline generation.
- **Chat:** Streaming SSE answers with Stop button, clickable source citations, and keyed-only fallback across saved cloud API keys.
- **Tools:** Global search, typographic Pomodoro focus timer, ruled progress ledger, quiz score bars, API key management, and JSON workspace backup export (never includes keys).

Android enforces **HTTPS-only** traffic (`cleartextTrafficPermitted="false"`) and stores API keys encrypted with **Android Keystore (AES-256-GCM)**.

---

### Device Sync Setup (Phone ↔ Laptop ↔ Any)

1. On **Device A**, open **Settings → Device Sync** (Desktop) or **Tools → Device sync** (Android) and click **Generate QR & OTP**.
2. Choose **Sync whenever** (automatic merge) or **Ask before syncing** (review/approve incoming changes first).
3. On **Device B**, paste the `learntest-sync://pair?...` URI (or scan the QR), enter the **6-digit common OTP**, and tap **Pair & sync**.
4. Allow TCP port `43197` on your local firewall if prompted. Both sides share the same AES-256-GCM protocol; a wrong OTP is rejected immediately.

### Quick Start

### Desktop

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm dev
```

### Android

```bash
cd android
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"

./gradlew testDebugUnitTest assembleDebug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

### Website & Docs

```bash
python3 -m http.server 4173 --directory website
```

Open <http://127.0.0.1:4173> (landing page) or <http://127.0.0.1:4173/docs.html> (documentation hub).

---

## Packaging & CI Workflows

Pre-built binaries are not committed to git. Native installers are packaged via GitHub Actions ([`.github/workflows/release.yml`](.github/workflows/release.yml)) on `v*` tags or manual `workflow_dispatch`:

- **Linux (`ubuntu-latest`):** `.AppImage` & `.deb` (`pnpm package:linux`)
- **Windows (`windows-2022`):** NSIS `.exe` (`pnpm package:win`)
- **macOS (`macos-latest`):** `.dmg` (`pnpm package:mac`)

*(Because `better-sqlite3` compiles a native addon per OS and macOS `.dmg` requires macOS tooling, build each installer on its native OS or via the `release.yml` matrix.)*

| Workflow | Purpose |
| :--- | :--- |
| [`app-ci.yml`](.github/workflows/app-ci.yml) | Desktop typecheck, Vitest (`18` files / `84` tests), build, and Playwright Electron E2E |
| [`android-ci.yml`](.github/workflows/android-ci.yml) | Android JDK 21 JUnit unit tests (`15` tests) and debug APK build |
| [`website-ci.yml`](.github/workflows/website-ci.yml) | Static file, SVG/PNG/MP4 header, JS syntax, link integrity, secret scan, and HTTP checks |
| [`release.yml`](.github/workflows/release.yml) | Native 3-OS installer matrix + Android APK + `SHA256SUMS.txt` on `v*` tags |

---

## Documentation

- [CHANGELOG.md](CHANGELOG.md) — release history including `v26.0.1`
- [Open-Source Docs Portal](website/docs.html) — searchable sidebar docs (preview via `website/` server)
- [CONTRIBUTING.md](CONTRIBUTING.md) — setup, tests, branch/PR workflow
- [ARCHITECTURE.md](ARCHITECTURE.md) — desktop, Android, website, and CI layers
- [PROVIDERS.md](PROVIDERS.md) — provider contract, desktop local+cloud & Android API-key matrix
- [SECURITY.md](SECURITY.md) — Electron hardening, Keystore vault, prompt-injection boundaries
- [DATABASE.md](DATABASE.md) — SQLite schema and migrations
- [PLAN.md](PLAN.md) — MVP and roadmap scope
- [SECURITY_AUDIT_REPORT.md](SECURITY_AUDIT_REPORT.md) — audit history and verified fixes

## Project Structure

```text
Learn-Test/
├── .github/workflows/         # app-ci, android-ci, website-ci, release
├── android/                   # Native Kotlin + Jetpack Compose Android app
├── build/                     # Paper & Emerald icon assets (svg, png, ico)
├── migrations/                # SQLite migration scripts for desktop
├── src/
│   ├── main/                  # Electron main process, AI adapters, RAG, services, SQLite
│   ├── preload/               # Typed context bridge (window.learnTest)
│   ├── renderer/              # React 19 UI + logo.svg favicon
│   └── shared/                # Shared TypeScript contracts & Zod schemas
├── tests/                     # Vitest unit/integration tests + Playwright E2E
└── website/                   # Static site, demo.mp4, assets, and docs.html
```

---

<p align="center">
  Learn&amp;Test is proudly built as part of the Krow ecosystem.<br />
  <a href="https://krow-mocha.vercel.app/">Krow Website</a> ·
  <a href="https://learn-test-website.vercel.app/">Learn&amp;Test Website</a> ·
  <a href="https://github.com/krowft/">Krow GitHub</a>
</p>

<p align="center">
  <strong>Learn&amp;Test — An open-source product by Krow, created by Swanand Gajkeshwar.</strong>
</p>
