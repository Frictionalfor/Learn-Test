# Contributing to Learn&Test

Thank you for helping improve **Learn&Test**! This guide covers how to set up each platform, run checks, and send pull requests.

## Repository Layout

- `src/`, `migrations/`, `tests/` — Cross-platform **Electron + React + TypeScript + SQLite** desktop app
- `android/` — Native **Kotlin + Jetpack Compose + Material 3** Android companion app (HTTPS API-key-only)
- `website/` — Static landing page and **open-source documentation site** (`index.html`, `docs.html`)
- `.github/workflows/` — CI & cross-platform release workflows (`app-ci.yml`, `android-ci.yml`, `website-ci.yml`, `release.yml`)

## Prerequisites

- **Desktop:** Node.js 18+ (CI uses 22), pnpm 10+
- **Android:** JDK 17 or 21, Android SDK Platform 35, Build-Tools 35.0.0
- **Website:** Python 3 (for local preview server) and Node.js 22 (for syntax/reference checks)

## Local Setup & Verification

### Desktop Application

```bash
pnpm install
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm dev
```

### Android Application

```bash
cd android
export JAVA_HOME=/usr/lib/jvm/java-21-openjdk
export ANDROID_HOME="$HOME/Android/Sdk"

./gradlew testDebugUnitTest assembleDebug
```

Debug APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

### Website & Docs

```bash
node --check website/app.js
node --check website/docs.js
python3 -m http.server 4173 --directory website
```

Open <http://127.0.0.1:4173> and <http://127.0.0.1:4173/docs.html>.

## Pull Request Guidelines

1. **Inspect before editing** — reuse existing abstractions and keep changes minimal and focused.
2. **Respect security boundaries:**
   - Electron renderer must never access Node APIs, SQLite, arbitrary paths, or API keys directly.
   - Use parameterized SQL with `PRAGMA foreign_keys = ON`.
   - Never commit API keys, keystores (`*.jks` / `*.keystore`), `.env` files, or plaintext credentials.
   - Treat imported PDFs, DOCX, Markdown, and web content as untrusted data.
3. **Branch & PR workflow:**
   - Open an issue describing the bug or feature.
   - Branch from `main` using a descriptive name (`feat/...`, `fix/...`, `docs/...`, `ci/...`).
   - Run the relevant checks (`typecheck`, tests, build, or website checks) before opening your PR.
   - Reference the issue (`Closes #<number>`) in the PR body.

## Reporting Bugs & Security Issues

- For general bugs and feature requests, open a [GitHub Issue](https://github.com/Frictionalfor/Learn-Test/issues).
- For security concerns, review [SECURITY.md](SECURITY.md) and avoid posting real API keys, tokens, or sensitive documents publicly.
