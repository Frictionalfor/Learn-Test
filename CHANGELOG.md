# Changelog

All notable changes to **Learn&Test** (a product of Krow) are documented in this file.

## [26.0.1] — 2026-12-27

First public cross-platform release with native installers for Linux, Windows, macOS, and Android.

### Added
- Native GitHub Release downloads for Linux (`.AppImage`, `.deb`), Windows (`.exe`), macOS (`arm64` & `x64` `.dmg`), and Android (`.apk`).
- Automated `SHA256SUMS.txt` generation and attachment in `.github/workflows/release.yml`.
- Built-in **Update Available** popup for Desktop (`UpdateService` + `UpdateModal`) and Android (`UpdateChecker` + Compose dialog) with HTTPS allowlist validation and platform-specific asset selection.
- Direct **Download v26.0.1** buttons, secondary package pills, and checksum links on the website and docs portal.
- Krow ecosystem attribution in `README.md`, `website/index.html`, and `website/docs.html`.

### Changed
- Bumped Desktop (`package.json`), Android (`build.gradle.kts`, `versionCode = 26001`), and Sidebar version indicators to `26.0.1`.
- Configured deterministic `artifactName` patterns in `electron-builder.yml` without spaces for predictable download URLs.
- Android `UpdateChecker` now requires an explicit `https://` prefix in addition to the repository allowlist.

## [1.0.0] — Initial Workspace Baseline

- Local-first Electron + React + TypeScript + SQLite (FTS5 BM25 + optional local embeddings) desktop app.
- Native Kotlin + Jetpack Compose Android companion app (HTTPS API-key-only with Android Keystore AES-256-GCM vault).
- Encrypted LAN Device Sync (`learntest-sync-v1`, QR + 6-digit OTP, AES-256-GCM).
- Real PDF, DOCX, and TXT note exporters on both Desktop and Android.
- Unified Paper & Emerald theme with WCAG AA contrast across light and dark modes.
