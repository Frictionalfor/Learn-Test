# Learn & Test — Android App

Native Kotlin + Jetpack Compose + Material 3 companion app for **Learn & Test**, redesigned with the **Paper & Emerald** Flashcard Stack aesthetic and **HTTPS API-key-only** AI providers.

## Features
- **Library (`Sources`):** Multi-workspace SQLite library, Storage Access Framework import for **PDF** (`pdfbox-android`), **DOCX** (ZIP/XML pull parser with decompression cap), **Markdown**, and **TXT**, paste-text indexing, chunking, and search (FTS5 BM25 when available, automatic keyword fallback on stock Android SQLite builds).
- **Notes:** Spacious bottom-sheet Markdown editor with `Edit` / `Preview` segmented toggle and safe native Compose Markdown rendering (zero WebView / HTML execution).
- **Study (`Cards` · `Quizzes` · `Synthesis`):**
  - **Flashcards (SM-2):** Stacked card deck with animated flip, color-coded `Again` / `Hard` / `Good` / `Easy` scheduling, and AI deck generation.
  - **Quizzes:** Manual & AI-generated MCQs with strict JSON validation, skipped-item warnings, selectable option cards, grading banner, explanations, and attempt history.
  - **Synthesis Lab:** Summary, Explain Simply, Academic, Key Concepts, and Study Outline — save output straight to Notes.
- **Chat:** Streaming SSE answers with floating pill composer, `Stop` control, clickable source citation pills, safe Markdown rendering, and quick provider switching across saved keys.
- **Tools:** Unified **Global Search**, **Pomodoro Focus Timer** with circular progress ring (logs minutes to SQLite), **Study Analytics** bento grid + quiz accuracy bar chart, **API Keys** vault card, and portable **JSON Workspace Backup** export.

## AI Providers (API-Key Only, HTTPS Only)
No local Ollama/LM Studio runtimes or cleartext HTTP traffic are used on Android. Supported providers:
- **Google Gemini** (`x-goog-api-key`)
- **OpenAI** (`Authorization: Bearer`)
- **Anthropic Claude** (`x-api-key` + `anthropic-version`)
- **OpenRouter** (`Authorization: Bearer`)
- **Custom HTTPS API** (OpenAI-compatible `https://` base URL)

API keys are encrypted on-device with **Android Keystore (AES-256-GCM)** and are never logged or exported in workspace backups. Automatic backup fallback runs strictly across providers that already have a saved key.

## Security Notes
- `android:allowBackup="false"` and `android:usesCleartextTraffic="false"` with global `cleartextTrafficPermitted="false"` in `network_security_config.xml`.
- Parameterized SQLite queries with `foreign_keys = ON`.
- Retrieved source chunks are wrapped inside `<untrusted_sources>` tags; tokens are redacted from error messages.
- Release signing reads `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, and `ANDROID_KEY_PASSWORD` from environment variables.

## Build & Test

```bash
cd android
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"

./gradlew testDebugUnitTest assembleDebug
```

Debug APK output:
`android/app/build/outputs/apk/debug/app-debug.apk`
