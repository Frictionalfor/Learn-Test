# Learn&Test — UI & Design System Specification

> **A serious, tactile desktop & mobile learning workspace that happens to contain AI — not an “AI app” that happens to contain learning features.**

> **Current Unified Implementation (Paper & Emerald — Desktop & Android):**
> Both platforms now share one cohesive palette defined in `src/renderer/src/styles/globals.css` and `android/app/src/main/java/com/learntest/app/ui/theme/Theme.kt`:
> - **Light:** canvas `#F6F4EF`, surface `#FFFFFF`, raised `#FAF9F5`, hover `#F1EEE7`, primary `#0A7D5C` (hover `#065640`), ink `#1A2126`, muted/tertiary text `#566169` (WCAG AA).
> - **Dark:** canvas `#12161A`, surface `#181E23`, raised `#1F272D`, hover `#29323A`, borders `#283139` / `#39444E`, primary button `#0A7D5C` (white text, AA), bright local/accent ink `#4ADEA8`, ink `#F0EDE6`, muted/tertiary text `#9EA9B2` (WCAG AA).
> - **Logo tile:** Android top-bar tile uses `surfaceContainerHigh` + `outlineVariant` so it adapts cleanly to dark mode.
> - **Sync animation:** Restrained rotating sync icon, inline status strip / `Syncing…` label, and subtle progress bar during active LAN sync or pairing.

---

## 1. Product Philosophy & Visual Direction

### What Learn&Test Feels Like
- **An Academic & Editorial Workstation**: A digital research desk, a physical notebook, a modern reference library.
- **Calm, High-Concentration Atmosphere**: Built for uninterrupted 3-to-4 hour deep learning sessions without visual fatigue.
- **Tactile & Substantial**: Subtle micro-texture, crisp 1px hair-line dividers, restrained contrast, physical surface layering.
- **Tool-First Model Integration**: AI is treated as an ergonomic precision tool (like a dictionary, compiler, or index search) rather than a flashy conversational mascot.

### What Learn&Test Strictly Avoids ("Anti-AI-Slop")
- No glowing neon purple/cyan cards or gradient borders.
- No floating 3D AI orbs or sparkles (`✨`) stamped on every button.
- No excessive pill badges or 16px/24px rounded corners that make desktop software look like a mobile feed.
- No endless nested card-in-card containers.
- No floaty, sluggish 400ms spring animations or meaningless decoration.
- No SaaS marketing-tier hero banners inside a productivity interface.

---

## 2. Current UI Audit & Deficiencies

| Element / Area | Current State | Defect / Slop Factor | Target Redesign Direction |
| :--- | :--- | :--- | :--- |
| **Color Scheme** | Monolithic Tailwind `slate-900` / `slate-950` with high-contrast electric blue `blue-600` | Generic dark-mode SaaS dashboard look | Refined editorial dark/light tokens: warm ink/charcoal, bone/parchment surfaces, restrained bronze/amber/slate accents |
| **Surfaces & Cards** | Every item is inside a rounded `bg-slate-900/60 border-slate-800` card | Visual clutter from redundant container borders | Plane-based hierarchy: content delineated by hairline rules, typography contrast, and structural panels |
| **Border Radii** | Heavy use of `rounded-xl` (12px) and `rounded-2xl` (16px) across panels | Looks soft and bulbous rather than precise | Crisp desktop radius system: 2px (inputs), 4px (buttons/menus), 6px (dialogs/modals) |
| **Typography** | Default sans-serif at standard weights without typographic tension | Lacks editorial gravitas; poor reading comfort for long passages | Editorial typographic stack: clear serif for long-form study/document titles, crisp grotesque sans for dense UI chrome |
| **Texture & Depth** | Flat digital background with simple translucent blurs | Cold, plastic feel | Subtle SVG micro-grain noise overlay giving tactile paper/stationery presence |
| **AI Visibility** | "✨ AI Learning Synthesizer", glowing badges, prominent "AI Chat" branding | Over-indexes on AI novelty | Quiet, functional terminology: "Synthesizer", "Knowledge Base", "Exams", "Terminal / Query" |
| **Model Status** | Electric purple/indigo CPU badge with loud source tags | Visual distraction in top bar | Quiet status indicator: Model Name + subtle pip (green for Local, muted slate for Cloud) |

---

## 3. Design Token Architecture

All colors and visual properties are governed by semantic CSS variables defined in [`src/renderer/src/styles/globals.css`](file:///home/frictional/Projects/Learn&Test/src/renderer/src/styles/globals.css). Hardcoded Tailwind palette classes (e.g. `bg-blue-600`, `text-slate-400`) are replaced by semantic tokens.

### 3.1 Color Tokens

#### Dark Theme ("Ink & Graphite")
Designed for low eye-strain during prolonged study.
```css
:root.dark {
  /* Canvas & Ground */
  --color-canvas: #0c0e12;             /* Deepest midnight ground */
  --color-canvas-subtle: #12151b;      /* Sidebar and secondary wells */
  --color-surface: #171b22;            /* Primary working plane */
  --color-surface-raised: #1f242d;     /* Active panels & dropdowns */
  --color-surface-hover: #262c37;      /* Hover states */

  /* Hairlines & Borders */
  --color-border-subtle: rgba(255, 255, 255, 0.07);
  --color-border-default: rgba(255, 255, 255, 0.12);
  --color-border-strong: rgba(255, 255, 255, 0.20);

  /* Typography */
  --color-text-primary: #e6edf3;       /* High legibility heading/body */
  --color-text-secondary: #9da7b3;     /* Labels, descriptions, secondary metadata */
  --color-text-tertiary: #656f7d;      /* Inactive elements, shortcuts, timestamps */
  --color-text-on-accent: #ffffff;

  /* Restrained Accents */
  --color-accent-primary: #3b82f6;      /* Slate blue (used sparingly for primary actions) */
  --color-accent-hover: #2563eb;
  --color-accent-subtle: rgba(59, 130, 246, 0.12);

  /* Study & Status Signals */
  --color-local: #10b981;              /* Verified local/offline engine (emerald pip) */
  --color-cloud: #60a5fa;              /* Cloud connection (slate-sky pip) */
  --color-danger: #ef4444;             /* Incorrect answer, deletion */
  --color-success: #22c55e;            /* Correct test answer, mastery */
  --color-warning: #f59e0b;            /* Needs practice */
}
```

#### Light Theme ("Parchment & Warm Editorial")
Natural, tactile study atmosphere evoking printed journals.
```css
:root:not(.dark) {
  /* Canvas & Ground */
  --color-canvas: #f8f7f4;             /* Warm alabaster paper */
  --color-canvas-subtle: #f0ede6;      /* Off-white desk well */
  --color-surface: #ffffff;            /* Crisp page surface */
  --color-surface-raised: #fbfaf8;     /* Floating card/dialog */
  --color-surface-hover: #eae6dd;      /* Selection well */

  /* Hairlines & Borders */
  --color-border-subtle: rgba(0, 0, 0, 0.06);
  --color-border-default: rgba(0, 0, 0, 0.11);
  --color-border-strong: rgba(0, 0, 0, 0.22);

  /* Typography */
  --color-text-primary: #1c1d1f;       /* Deep soot ink */
  --color-text-secondary: #5c626d;     /* Muted book text */
  --color-text-tertiary: #8b929e;      /* Footnotes & captions */
  --color-text-on-accent: #ffffff;

  /* Accents */
  --color-accent-primary: #1e3a8a;     /* Classic Oxford navy */
  --color-accent-hover: #172554;
  --color-accent-subtle: rgba(30, 58, 138, 0.08);

  /* Status */
  --color-local: #059669;
  --color-cloud: #2563eb;
  --color-danger: #dc2626;
  --color-success: #16a34a;
  --color-warning: #d97706;
}
```

---

## 4. Typography Scale & Hierarchy

### Font Stacks
1. **Interface & Metadata Sans**: Inter / `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `Roboto`, sans-serif.
   - Clean, geometric, neutral optical properties at small sizes (10px–13px).
2. **Editorial Serif (Study Notes & Reading)**: `"Newsreader"`, `Charter`, `"Georgia"`, `"Cambria"`, serif.
   - Used for document study titles, long-form essay reading, and deep concept synthesis.
3. **Technical & Tabular Monospace**: `"JetBrains Mono"`, `"SF Mono"`, `Menlo`, `Monaco`, monospace.
   - Strict `tabular-nums` for exam timers, scores, page numbers, and prompt debugging.

### Type Hierarchy
| Scale | Size | Line Height | Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `display` | 20px / 1.25rem | 1.25 | 600 (Semi-bold) | Workspace masthead & active assessment headers |
| `heading` | 15px / 0.9375rem | 1.35 | 600 (Semi-bold) | Panel headers, section dividers |
| `subheading` | 13px / 0.8125rem | 1.4 | 500 (Medium) | Card titles, question prompts |
| `body` | 13px / 0.8125rem | 1.55 | 400 (Regular) | Explanations, source chunks, chat messages |
| `caption` | 11px / 0.6875rem | 1.3 | 400 / 500 | Citations, metadata badges, timestamps |
| `micro` | 10px / 0.625rem | 1.2 | 600 (Caps) | Keycaps, table column headers, status pips |

---

## 5. Texture & Tactility System

To prevent cold, sterile digital plasticism without causing visual fatigue, Learn&Test employs an **extremely low-contrast procedural noise texture** applied to the application background.

```css
/* Procedural SVG Grain Overlay */
.app-noise-texture {
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.025'/%3E%3C/svg%3E");
}
```
- **Rules of Texture**:
  1. Opacity is strictly pegged between `0.02` and `0.035`.
  2. Applied only to root canvas and neutral sidebar surfaces.
  3. Never applied over interactive text inputs, reading passages, or buttons.

---

## 6. Structural Surfaces & Radii Hierarchy

### Plane-Based Grouping (No Nested Boxes)
- Containers communicate semantic separation using **1px hairline borders** (`border-[var(--color-border-subtle)]`).
- Interactive list items (notes, sources, chats) live directly on the surface with subtle background hover states rather than floating boxed shadows.

### Border Radii Standards
- **Controls & Buttons**: `4px` (`rounded-[4px]`) — tight, disciplined desktop feel.
- **Form Inputs**: `4px` (`rounded-[4px]`).
- **Modals & Dialogs**: `8px` (`rounded-[8px]`) with thin 1px border.
- **Pill / Circular (`rounded-full`)**: Exclusively reserved for status pips (`w-2 h-2`) and keyboard shortcut badges. **Never used for full rectangular content cards.**

---

## 7. Component Redesign Specifications

### 7.1 Sidebar & Application Masthead
- **Brand Identity**: Small, dignified serif/sans logotype with a small physical desk icon. No neon gradient box.
- **Navigation Grouping**:
  1. **Workspace Core**: Sources (Documents & Notes), Study Synthesizer.
  2. **Assessments**: Tests & Exams, Spaced Flashcards.
  3. **Inquiry**: AI Workspace Chat.
  4. **Analytics & Performance**: Study Activity & Weak Areas.
- **Tactile Item State**: Active items receive a delicate vertical bar or high-contrast 1px border highlight rather than a glowing neon blue fill.

### 7.2 Header & Workspace Control
- **Workspace Switcher**: Compact bookplate-style selector showing active workspace title.
- **Global Command Search**: Quiet `Ctrl K` search trigger with minimalist keycap glyph.
- **Model / Privacy Pip**: Quiet text string: `Ollama · qwen2.5` with a subtle green or gray dot indicator. Clicking opens the settings modal without screaming for attention.
- **Local-Only Privacy Toggle**: Subtle shield indicator that toggles strictly between `Local Engine Only` and `Cloud Enabled`.

### 7.3 Assessments & Exam Mode
- During exams, the interface switches to a **focused proctor view**:
  - Distraction-free: Global navigation dims or collapses.
  - Clear countdown timer using monospace figures.
  - Answer options styled as clean, lettered editorial options (`A`, `B`, `C`, `D`) with instant tactile keyboard triggers (`1-4` or `A-D`).
  - Score summary formatted like an official academic report card.

### 7.4 Spaced Repetition Flashcards
- Card surfaces feel like heavy index cards (`300gsm` paper feel).
- Front/Back flip uses a clean, immediate 150ms transition.
- Review buttons: `[ 1 Need Practice ]` and `[ 2 Mastered ]` with explicit keyboard bindings.

### 7.5 AI Chat & Verifiable Citations
- Messages appear as clean transcript entries rather than rounded text message bubbles.
- User entries are grounded with a subtle left accent bar.
- Citations appear as clean footnote brackets: `[1: Chapter 3, p. 42]` which expand into crisp reference excerpts on hover/click.

---

## 8. Implementation Order & Discipline

Following the established incremental workflow:

```text
1. DESIGN TOKENS & TEXTURE FOUNDATION (globals.css, Tailwind semantic mapping)
     ↓
2. APPLICATION SHELL & MASTHEAD (Sidebar, Header, AppShell, Theme Toggle)
     ↓
3. ONE VERTICAL SLICE: SOURCES & STUDY SYNTHESIZER
     ↓
4. ASSESSMENTS & EXAM CANVAS (TestView, FlashcardView)
     ↓
5. WORKSPACE CHAT & COMMAND PALETTE
     ↓
6. SETTINGS, ANALYTICS & POLISH
```

Every stage will be verified with:
- `pnpm typecheck`
- `pnpm test`
- `pnpm build`
- Visual checks for accessibility, contrast, and zero AI slop.
