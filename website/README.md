# Learn&Test Website & Docs

Standalone static landing page and open-source documentation portal for **Learn&Test**. Built with plain HTML, CSS, JavaScript, and self-hosted WOFF2 fonts (`Bricolage Grotesque`, `Onest`, and `JetBrains Mono`) with zero external runtime dependencies.

## Preview locally

From the repository root:

```bash
python3 -m http.server 4173 --directory website
```

- Landing page: <http://127.0.0.1:4173>
- Documentation portal: <http://127.0.0.1:4173/docs.html>

## Structure

- `index.html` — Product landing page, interactive 3-column Studio demo, live demo video, OS-aware build hub, and FAQ
- `docs.html` — Open-source documentation portal with sidebar navigation, instant search, on-page TOC, Desktop & Android guides, AI provider matrix, security model, and contributing guide
- `styles.css` — Shared design tokens (Light & Dark themes) and landing page layout
- `docs.css` — Documentation portal 3-column layout, sidebar, tables, callouts, and responsive drawer styles
- `fonts.css` — Self-hosted `@font-face` rules for `Bricolage Grotesque`, `Onest`, and `JetBrains Mono`
- `app.js` — Landing page interactions (theme toggle, interactive Studio demo, video chapters, copy buttons, FAQ)
- `docs.js` — Docs interactions (instant section search, scroll-spy TOC, copy buttons, theme sync, mobile sidebar drawer)
- `assets/` — `logo.svg`, `favicon.png`, `apple-touch-icon.png`, `demo.mp4`, `demo-poster.png`, and `fonts/`

## Validation

```bash
node --check website/app.js
node --check website/docs.js
```

GitHub Actions (`.github/workflows/website-ci.yml`) validates required files, SVG/PNG/MP4 headers, JS syntax, internal HTML/CSS asset references, accidental secrets, and HTTP `Content-Type` headers on every PR affecting `website/**`.

## Deployment

Deploy the `website/` directory directly to any static host (GitHub Pages, Netlify, Cloudflare Pages, Vercel, or nginx).
