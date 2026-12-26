# Learn&Test Website

Static marketing and documentation landing page for the Learn&Test desktop application. Built with plain HTML, CSS, JavaScript, and self-hosted WOFF2 fonts (`Source Serif 4`, `Schibsted Grotesk`, and `JetBrains Mono`) so it works offline with zero extra dependencies.

## Preview locally

From the repository root:

```bash
python3 -m http.server 4173 --directory website
```

Then open <http://127.0.0.1:4173>.

## Structure

- `index.html` — Semantic page layout and interactive desktop workstation demo
- `styles.css` — Parchment (light) and Ink & Graphite (dark) design tokens and responsive layout
- `fonts.css` — Self-hosted `@font-face` rules
- `app.js` — Theme switcher, workstation tabs, Local-Only Mode toggle, citation inspector, mini-exam, flashcard flip demo, retrieval pipeline explorer, routing simulator, and platform build tabs
- `assets/fonts/` — Self-hosted WOFF2 font files

## Deployment

Deploy the `website/` directory directly to any static host (GitHub Pages, Netlify, Cloudflare Pages, Vercel, or nginx).
