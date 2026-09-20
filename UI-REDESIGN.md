# Learn&Test — UI Design Architecture Document

> **Version**: 1.0.0  
> **Status**: Final  
> **Date**: 2026-09-20  
> **Scope**: Post-MVP UI redesign aligning with the "Academic & Editorial Workstation" vision defined in `UI-DESIGN.md`, addressing documented deficiencies, missing accessibility/performance items, and establishing a concrete migration roadmap.

---

## 1. Executive Summary

Learn&Test has reached MVP. The underlying domain logic, AI abstraction, database, and IPC architecture are solid. The current React renderer, however, exhibits the "generic dark-mode SaaS dashboard" visual language that `UI-DESIGN.md` explicitly rejects.

This document specifies a complete redesign of the presentation layer to achieve:

- A tactile, editorial workstation aesthetic that supports 3–4 hour study sessions without visual fatigue.
- Elimination of "AI novelty" visual noise in favor of quiet, functional tooling.
- Plane-based hierarchy through typography, hairline rules, and restrained surface layering rather than nested cards.
- Strict adherence to the existing architecture: React cannot bypass the IPC boundary; feature structure must remain modular.
- Incremental migration from the current shell to the new design without disrupting the working MVP.

**Guiding Principle**: The UI should feel like a serious desktop application — correct, secure, maintainable, modular, and cross-platform — not a flashy demo.

---

## 2. Current State Analysis

### 2.1 What Exists

| Area | Status | Key Files |
|------|--------|-----------|
| Application Shell | `AppShell.tsx` with tab-based navigation, `Sidebar.tsx`, `Header.tsx` | `src/renderer/src/components/layout/{AppShell,Sidebar,Header}.tsx` |
| Theme System | `themeStore.ts`, CSS variables for light/dark, global noise texture class | `src/renderer/src/stores/themeStore.ts`, `src/renderer/src/styles/globals.css` |
| Feature Components | Chat, Sources, Tests, Flashcards, Learning Tools, Notes, Analytics, Settings, Workspace Modal | `src/renderer/src/components/features/*/` |
| Command Palette | Global search and navigation | `src/renderer/src/components/common/CommandPalette.tsx` |
| Toast System | `ToastContainer` with `toastStore` | `src/renderer/src/components/common/ToastContainer.tsx`, `src/renderer/src/stores/toastStore.ts` |
| Stores | Zustand stores per feature | `src/renderer/src/stores/{workspace,chat,model,source,test,flashcard,note,learning,analytics,pomodoro,theme,toast}Store.ts` |
| CSS Tokens | `globals.css` defines both dark and light theme CSS custom properties with editorial values | `src/renderer/src/styles/globals.css` |

### 2.2 What Is Missing or Deficient

#### Visual Deficiencies (from `UI-DESIGN.md` audit and code inspection)

1. **Inconsistent token usage**: Despite CSS variables existing in `globals.css`, components inconsistently use Tailwind arbitrary colors (`bg-slate-900/60`, `border-slate-800`) instead of the defined tokens. For example:
   - `Sidebar.tsx:108` uses `rounded-xl bg-[var(--surface-raised)] border border-[var(--border-default)]`
   - `Header.tsx:200` uses `rounded-xl shadow-2xl` for the model dropdown
   - `App.tsx:115` uses `rounded-lg`
2. **Surfaces**: Nested `rounded-2xl` cards with borders create visual clutter. The plane-based hierarchy is not enforced.
3. **Radii**: Components use `rounded-xl` and `rounded-2xl` (12px/16px). The standard is 2px/4px/8px.
4. **Typography**: Default sans-serif is used everywhere. No editorial serif application for long-form content.
5. **Texture**: `.app-noise-texture` exists in `globals.css:81-83` but is only applied to `AppShell.tsx:50`. It should be applied consistently to sidebar and neutral panels.
6. **AI Visibility**: Chat view imports `Sparkles` (line 19 of `ChatView.tsx`) with glow, "✨" language in empty states, prominent "AI Chat" branding.
7. **Model Status**: Header model dropdown uses electric colors, bold "LOCAL RUNTIME" / "HYBRID AI" labels (`Sidebar.tsx:176`), and loud source tags (`Header.tsx:186-194`).
8. **Unsafe markdown**: `ChatView.tsx` uses `dangerouslySetInnerHTML` for markdown rendering. This must be replaced with a sanitized parser.

#### Missing Architecture / UX Items

| Category | Item | Status |
|----------|------|--------|
| **Accessibility** | Screen-reader labels for icon-only buttons | Missing |
| **Accessibility** | `prefers-reduced-motion` support | Missing |
| **Performance** | Virtualized lists for long conversation/history views | Missing |
| **Performance** | Lazy loading of feature modules / code splitting | Missing |
| **Performance** | Large workspace testing (>1000 sources) | Missing |
| **E2E** | Playwright E2E tests | Missing |
| **Packaging** | Electron builder config / installers | Missing |

#### Code Quality Issues

- `rounded-2xl`, `rounded-xl` used extensively across all features.
- Many components mix presentational concerns with business logic (inline handlers, complex state).
- Modal dialogs lack `role="dialog"`, `aria-modal`, and focus trapping.
- Dropdown menus lack `role="menu"`, `aria-expanded`, keyboard navigation.
- No `React.memo`, `useMemo`, or `useCallback` in list-heavy components.

---

## 3. Visual Identity & Design Tokens (Refined)

### 3.1 Philosophy

The design language is **"Academic & Editorial Workstation"**:

- **Precision over decoration**: Every pixel should serve readability, hierarchy, or feedback.
- **Tactile surfaces**: Subtle noise, hairline borders, and restrained shadows.
- **Quiet AI**: The AI is a tool, not the product. It is mentioned only when contextually relevant.
- **Typography as structure**: Serif for long-form reading and mastheads; grotesque sans for UI chrome and data.

### 3.2 Color System

All colors must be consumed via CSS variables or semantic Tailwind utilities. Hardcoded Tailwind palette classes are forbidden in new code and will be removed during migration.

#### Dark Theme — "Ink & Graphite"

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
  --color-text-primary: #e6edf3;
  --color-text-secondary: #9da7b3;
  --color-text-tertiary: #656f7d;
  --color-text-on-accent: #ffffff;

  /* Restrained Accents */
  --color-accent-primary: #3b82f6;      /* Slate blue — used sparingly */
  --color-accent-hover: #2563eb;
  --color-accent-subtle: rgba(59, 130, 246, 0.12);

  /* Study & Status Signals */
  --color-local: #10b981;
  --color-cloud: #60a5fa;
  --color-danger: #ef4444;
  --color-success: #22c55e;
  --color-warning: #f59e0b;
}
```

#### Light Theme — "Parchment & Warm Editorial"

```css
:root:not(.dark) {
  --color-canvas: #f8f7f4;
  --color-canvas-subtle: #f0ede6;
  --color-surface: #ffffff;
  --color-surface-raised: #fbfaf8;
  --color-surface-hover: #eae6dd;

  --color-border-subtle: rgba(0, 0, 0, 0.06);
  --color-border-default: rgba(0, 0, 0, 0.11);
  --color-border-strong: rgba(0, 0, 0, 0.22);

  --color-text-primary: #1c1d1f;
  --color-text-secondary: #5c626d;
  --color-text-tertiary: #8b929e;
  --color-text-on-accent: #ffffff;

  --color-accent-primary: #1e3a8a;
  --color-accent-hover: #172554;
  --color-accent-subtle: rgba(30, 58, 138, 0.08);

  --color-local: #059669;
  --color-cloud: #2563eb;
  --color-danger: #dc2626;
  --color-success: #16a34a;
  --color-warning: #d97706;
}
```

### 3.3 Typography Scale

| Token | Size | Line Height | Weight | Usage |
|-------|------|-------------|--------|-------|
| `display` | 20px / 1.25rem | 1.25 | 600 | Workspace masthead, active assessment headers |
| `heading` | 15px / 0.9375rem | 1.35 | 600 | Panel headers, section dividers |
| `subheading` | 13px / 0.8125rem | 1.4 | 500 | Card titles, question prompts |
| `body` | 13px / 0.8125rem | 1.55 | 400 | Explanations, source chunks, chat messages |
| `caption` | 11px / 0.6875rem | 1.3 | 400/500 | Citations, metadata, timestamps |
| `micro` | 10px / 0.625rem | 1.2 | 600 (caps) | Keycaps, table headers, status pips |

**Font Stacks**:

- **Interface Sans**: `Inter`, `-apple-system`, `BlinkMacSystemFont`, `"Segoe UI"`, `Roboto`, sans-serif
- **Editorial Serif**: `"Newsreader"`, `Charter`, `"Georgia"`, `"Cambria"`, serif — for study notes, reading passages, mastheads
- **Monospace**: `"JetBrains Mono"`, `"SF Mono"`, `Menlo`, `Monaco`, monospace — for timers, scores, code, model IDs

**Implementation**:

```css
@import url('https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');

:root {
  --font-sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  --font-serif: Newsreader, Charter, Georgia, Cambria, serif;
  --font-mono: "JetBrains Mono", "SF Mono", Menlo, Monaco, monospace;
}
```

### 3.4 Structural Surfaces & Radii Hierarchy

| Element | Radius | Rationale |
|---------|--------|-----------|
| Controls & Buttons | `4px` | Tight, disciplined desktop feel |
| Form Inputs | `4px` | Consistent with buttons |
| Modals & Dialogs | `8px` | Clear grouping without softness |
| Status Pips / Circular | `full` (w-2 h-2) | Reserved exclusively for indicators |
| **Never** | `12px`, `16px` | No `rounded-xl`, `rounded-2xl` for content containers |

**Plane-Based Grouping**: Replace nested cards with:

- 1px hairline borders (`border-[var(--color-border-subtle)]`)
- Subtle background shifts (`bg-[var(--color-surface-hover)]`)
- Typographic contrast for separation
- Structural panels (sidebar, header, content) rather than card-in-card nesting

### 3.5 Texture System

Apply the existing SVG noise overlay (`.app-noise-texture`) to:

- Root app canvas (`AppShell`)
- Sidebar background
- Neutral panel backgrounds

**Rules**:

1. Opacity strictly `0.02` to `0.035`.
2. Never over interactive text inputs, reading passages, or buttons.
3. Use `pointer-events: none` to prevent interaction interference.

---

## 4. Application Shell Design

### 4.1 Layout Structure

```text
┌────────────────────────────────────────────────────────────────────┐
│ Header (48px) — Workspace, Search, Model, Privacy, Theme, Settings│
├──────────┬─────────────────────────────────────────────────────────┤
│          │                                                         │
│ Sidebar  │  Main Content Area                                      │
│ (240px)  │  ┌─────────────────────────────────────────────────┐  │
│          │  │ Panel Header (optional context bar)               │  │
│          │  ├─────────────────────────────────────────────────┤  │
│          │  │                                                 │  │
│          │  │ Scrollable Content Plane                        │  │
│          │  │                                                 │  │
│          │  │                                                 │  │
│          │  └─────────────────────────────────────────────────┘  │
│          │                                                         │
└──────────┴─────────────────────────────────────────────────────────┘
```

### 4.2 Sidebar

**Current**: `src/renderer/src/components/layout/Sidebar.tsx`

**Specific fixes required**:

| Line | Current | Fix |
|------|---------|-----|
| 108 | `rounded-xl bg-[var(--surface-raised)] border border-[var(--border-default)]` | Replace `rounded-xl` with `rounded` (4px). Keep other tokens. |
| 138 | `rounded-xl text-left transition-all relative tactile-btn cursor-pointer` | Replace `rounded-xl` with `rounded`. |
| 155-157 | `kbd` inside NavButton | Ensure no `rounded-xl`. Use `rounded` (4px). |
| 176 | `uppercase {isLocal ? 'LOCAL RUNTIME' : 'HYBRID AI'}` | Replace with quiet text: `{isLocal ? 'LOCAL' : 'CLOUD'}`. Remove electric badge styling. |

**Design**:

- Width: `240px` (fixed), not responsive-collapsible in MVP.
- Background: `var(--color-canvas-subtle)` with noise texture.
- Masthead: Small serif logotype "Learn & Test" with a `Library` icon in a `4px`-radius box.
- Navigation: Grouped sections with `10px` uppercase micro-labels. Items use `4px` radius.
- Active state: Delicate left border accent (`border-l-2 border-[var(--color-accent-primary)]`), not a glowing fill.
- Hover state: `bg-[var(--color-surface-hover)]`.
- Footer: Quiet status area showing model indicator and version.

**Pseudocode**:

```tsx
// components/layout/Sidebar.tsx (refactored)
import React from 'react'
import { Library, FileText, BookOpen, Compass, CheckSquare, Layers, MessageSquare, BarChart3 } from 'lucide-react'
import { useModelStore } from '../../stores/modelStore'

export type NavTab =
  | 'sources'
  | 'notes'
  | 'learning'
  | 'tests'
  | 'flashcards'
  | 'chat'
  | 'analytics'

interface NavSection {
  title: string
  items: { id: NavTab; label: string; shortcut: string; icon: React.ComponentType<{ className?: string }> }[]
}

export const Sidebar: React.FC<{ activeTab: NavTab; onSelectTab: (tab: NavTab) => void }> = ({
  activeTab,
  onSelectTab
}) => {
  const { activeModelId, privacyMode } = useModelStore()
  const activeModel = useModelStore((s) => s.models.find((m) => m.id === s.activeModelId))
  const isLocal = activeModel?.source === 'local' || privacyMode

  const sections: NavSection[] = [
    { title: 'WORKSPACE', items: [
      { id: 'sources', label: 'Primary Sources', shortcut: '⌘1', icon: FileText },
      { id: 'notes', label: 'Study Notes', shortcut: '⌘2', icon: BookOpen },
      { id: 'learning', label: 'Synthesis', shortcut: '⌘3', icon: Compass },
    ]},
    { title: 'ASSESSMENTS', items: [
      { id: 'tests', label: 'Examination Desk', shortcut: '⌘4', icon: CheckSquare },
      { id: 'flashcards', label: 'Active Recall Cards', shortcut: '⌘5', icon: Layers },
    ]},
    { title: 'INQUIRY & METRICS', items: [
      { id: 'chat', label: 'Inquiry & Citations', shortcut: '⌘6', icon: MessageSquare },
      { id: 'analytics', label: 'Performance Ledger', shortcut: '⌘7', icon: BarChart3 },
    ]},
  ]

  return (
    <aside className="w-60 border-r border-[var(--border-subtle)] bg-[var(--canvas-subtle)] noise-texture flex flex-col justify-between select-none shrink-0">
      <div className="p-3.5">
        {/* Masthead */}
        <div className="flex items-center gap-2.5 px-2.5 py-3 mb-3 border-b border-[var(--border-subtle)]">
          <div className="w-8 h-8 rounded bg-[var(--surface)] border border-[var(--border-default)] flex items-center justify-center text-[var(--accent-primary)]">
            <Library className="w-4 h-4" />
          </div>
          <div>
            <h1 className="text-[13px] font-bold tracking-tight text-[var(--text-primary)] font-serif leading-none">
              Learn &amp; Test
            </h1>
            <p className="text-[9px] text-[var(--text-tertiary)] font-mono tracking-widest uppercase mt-1">
              DESKTOP WORKSPACE
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-4 pt-1" aria-label="Primary">
          {sections.map((section) => (
            <div key={section.title} className="space-y-1">
              <div className="px-2.5 py-1 text-[9px] font-mono font-semibold tracking-widest text-[var(--text-tertiary)] uppercase">
                {section.title}
              </div>
              <div className="space-y-0.5" role="list">
                {section.items.map((item) => {
                  const Icon = item.icon
                  const isActive = activeTab === item.id
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectTab(item.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={clsx(
                        'w-full flex items-center justify-between px-2.5 py-1.5 rounded text-left transition-colors border cursor-pointer',
                        isActive
                          ? 'bg-[var(--surface)] border-[var(--border-default)] text-[var(--text-primary)] font-medium shadow-xs'
                          : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
                      )}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {isActive && <span className="absolute left-1.5 top-2.5 bottom-2.5 w-1 bg-[var(--accent-primary)] rounded-full" />}
                        <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[var(--accent-primary)] ml-1' : 'text-[var(--text-tertiary)]'}`} />
                        <span className="text-xs leading-tight truncate">{item.label}</span>
                      </span>
                      <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--surface-raised)] border border-[var(--border-subtle)] text-[var(--text-tertiary)]">
                        {item.shortcut}
                      </kbd>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Status */}
      <div className="px-4 py-3 border-t border-[var(--border-subtle)] text-[10px] font-mono text-[var(--text-tertiary)] flex items-center justify-between">
        <span className="flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isLocal ? 'bg-[var(--color-local)]' : 'bg-[var(--color-cloud)]'}`} />
          <span className="font-semibold text-[var(--text-secondary)] uppercase">
            {isLocal ? 'LOCAL' : 'CLOUD'}
          </span>
        </span>
        <span className="tracking-tight">v1.0.0</span>
      </div>
    </aside>
  )
}
```

### 4.3 Header

**Current**: `src/renderer/src/components/layout/Header.tsx`

**Specific fixes required**:

| Line | Current | Fix |
|------|---------|-----|
| 91 | `h-12 border-b border-[var(--border-subtle)] bg-[var(--canvas-subtle)] px-4` | Keep, but ensure height is `48px` (h-12). |
| 137-161 | Privacy toggle with `LOCAL ONLY` / `NETWORK ON` labels | Keep logic, but simplify labels to `LOCAL` / `STANDARD` to reduce noise. |
| 163-363 | Model dropdown with `rounded-xl`, badges, `LOCAL RUNTIME`, `HYBRID AI` labels | Redesign to `rounded` (4px), remove badges, use quiet text + pip. |
| 176 | `uppercase {isLocal ? 'LOCAL RUNTIME' : 'HYBRID AI'}` | Change to `{isLocal ? 'LOCAL' : 'CLOUD'}`. |
| 186-194 | Loud source tag | Remove colored badge. Use small monospace text. |

**Design**:

- Height: `48px`.
- Background: `var(--color-canvas-subtle)`.
- Left: Workspace selector (bookplate-style button), Search trigger (`⌘K`), optional workspace stats.
- Right: Pomodoro widget, Privacy toggle, Model indicator (quiet text + pip), Theme toggle, Settings.
- **No** electric badges, glowing borders, or "AI Chat" branding.

**Model Indicator Redesign**:

Replace the loud dropdown with a compact, quiet indicator:

```
[ ● qwen2.5 · Ollama  ▾ ]
```

- Text only, no colored badges.
- Click opens a minimal popover with model list.
- Pip color: `var(--color-local)` for local, `var(--color-cloud)` for cloud.

**Pseudocode**:

```tsx
// components/layout/Header.tsx (refactored)
import React, { useState, useRef, useEffect } from 'react'
import { ShieldCheck, ShieldAlert, Folder, Settings, Search, Sun, Moon, Monitor, RefreshCw, ChevronDown, Check, Server, Cloud, Lock } from 'lucide-react'
import { useWorkspaceStore } from '../../stores/workspaceStore'
import { useModelStore } from '../../stores/modelStore'
import { useThemeStore } from '../../stores/themeStore'
import { PomodoroWidget } from '../features/pomodoro/PomodoroWidget'
import { clsx } from '../../utils/cn'

interface HeaderProps {
  onOpenSettings: () => void
  onOpenWorkspaces: () => void
  onOpenCommandPalette: () => void
}

export const Header: React.FC<HeaderProps> = ({
  onOpenSettings, onOpenWorkspaces, onOpenCommandPalette
}) => {
  const { activeWorkspace, stats } = useWorkspaceStore()
  const { models, activeModelId, setActiveModelId, privacyMode, setPrivacyMode, detectLocalModels, isDetecting } = useModelStore()
  const { themeMode, isDark, cycleTheme } = useThemeStore()
  const [isModelDropdownOpen, setIsModelDropdownOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const activeModel = models.find((m) => m.id === activeModelId)

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsModelDropdownOpen(false)
    }
    const handleKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setIsModelDropdownOpen(false) }
    if (isModelDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isModelDropdownOpen])

  const getThemeIcon = () => {
    if (themeMode === 'system') return <Monitor className="w-3.5 h-3.5" />
    if (themeMode === 'dark') return <Moon className="w-3.5 h-3.5" />
    return <Sun className="w-3.5 h-3.5" />
  }

  return (
    <header className="h-12 border-b border-[var(--border-subtle)] bg-[var(--canvas-subtle)] px-4 flex items-center justify-between shrink-0 select-none">
      {/* Left */}
      <div className="flex items-center gap-2.5">
        <button onClick={onOpenWorkspaces} aria-label="Switch workspace" className="...">
          <Folder className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
          <span className="max-w-[170px] truncate font-serif">{activeWorkspace?.name || 'Select Workspace'}</span>
        </button>

        <button onClick={onOpenCommandPalette} aria-label="Search (Ctrl+K)" className="...">
          <Search className="w-3.5 h-3.5 text-[var(--text-tertiary)]" />
          <span className="hidden sm:inline text-xs">Search...</span>
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--canvas-subtle)] border border-[var(--border-subtle)] font-mono text-[9px] text-[var(--text-tertiary)]">⌘K</kbd>
        </button>

        {stats && (
          <div className="hidden lg:flex items-center gap-2.5 text-[11px] font-mono text-[var(--text-tertiary)] pl-2 border-l border-[var(--border-subtle)]">
            <span className="tabular-nums">{stats.sourceCount} sources</span>
            <span>·</span>
            <span className="tabular-nums">{stats.testCount} tests</span>
            <span>·</span>
            <span className="tabular-nums">{stats.flashcardCount} cards</span>
          </div>
        )}
      </div>

      {/* Right */}
      <div className="flex items-center gap-2">
        <PomodoroWidget />
        <div className="h-4 w-px bg-[var(--border-subtle)]" />

        {/* Privacy */}
        <button onClick={() => setPrivacyMode(!privacyMode)} aria-label="Toggle privacy mode" className={...}>
          {privacyMode ? <ShieldCheck className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
          <span>{privacyMode ? 'LOCAL' : 'STANDARD'}</span>
        </button>

        {/* Model Indicator */}
        <div className="relative" ref={dropdownRef}>
          <button onClick={() => setIsModelDropdownOpen(!isModelDropdownOpen)} aria-expanded={isModelDropdownOpen} aria-haspopup="listbox" className="...">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${activeModel?.source === 'local' ? 'bg-[var(--color-local)]' : 'bg-[var(--color-cloud)]'}`} />
            <span className="max-w-[120px] truncate text-xs font-mono">{activeModel ? activeModel.displayName || activeModel.modelId : 'Select Model'}</span>
            <span className="text-[9px] font-mono text-[var(--text-tertiary)] uppercase">{activeModel?.source === 'local' ? 'Local' : activeModel?.providerId || 'None'}</span>
            <ChevronDown className="w-3 h-3 text-[var(--text-tertiary)]" />
          </button>

          {isModelDropdownOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-72 bg-[var(--surface)] border border-[var(--border-strong)] rounded shadow-xl p-2 z-50" role="listbox">
              {/* Local models */}
              {/* Cloud models */}
            </div>
          )}
        </div>

        {/* Theme */}
        <button onClick={cycleTheme} aria-label={`Theme: ${themeMode}`} className="...">
          {getThemeIcon()}
        </button>

        {/* Settings */}
        <button onClick={onOpenSettings} aria-label="Settings" className="...">
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  )
}
```

### 4.4 Main Content Area

- No border around the content plane; it is the canvas.
- Optional context subheader (`h-10`, `border-b border-[var(--border-subtle)]`) for feature-specific navigation.
- Content scrolls within the main plane; do not nest scrollable areas inside scrollable areas unless necessary.

---

## 5. Feature Area Designs

### 5.1 Workspace Management

**Current**: `WorkspaceModal.tsx` inside `features/workspaces/`

**Design**:

- Modal uses `8px` radius, thin border, `tactile-dialog` shadow.
- Workspace list: plain rows with `hover:bg-[var(--surface-hover)]`, no cards.
- Color swatches: small `4px` radius circles.
- Empty state: centered editorial serif heading + monospace instructions.

**Key changes**:

- Remove `rounded-xl` from workspace list items.
- Use `border-b border-[var(--border-subtle)]` separators instead of cards.

### 5.2 Sources & Documents

**Current**: `SourceManager.tsx`

**Deficiencies**: Grid cards use `rounded-2xl`; table view uses `rounded-2xl` wrapper; status badges are overly prominent.

**Design**:

- **Grid items**: Remove `rounded-2xl`. Use `rounded` (4px) or no radius at all with `border border-[var(--border-subtle)] bg-[var(--surface)]`. Selection state uses `border-[var(--accent-primary)]`.
- **Table wrapper**: `rounded` (4px) with `border border-[var(--border-default)]`.
- **Status indicators**: Small `w-1.5 h-1.5` pips with `rounded-full`. No badges.
- **Metrics bar**: Plane-based grid with 1px separators, not nested cards.
- **Empty state**: Clean editorial heading "No documents in this library yet" with two restrained buttons.
- **Inspector modal**: `8px` radius, `border-[var(--border-strong)]`.

**Typography**: Use `font-serif` for document titles, `font-mono` for type/size metadata.

### 5.3 Study Notes

**Current**: `NotesView.tsx`

**Design**:

- Split layout: note list (left, 280px) + editor (right).
- List items: `hover:bg-[var(--surface-hover)]` with `border-b` separator.
- Editor: clean typography with `font-serif` for body text.
- No card wrapping around editor; it sits directly on the canvas.

### 5.4 Learning Synthesizer (formerly "AI Learning Synthesizer")

**Current**: `LearningToolsView.tsx`

**Design**:

- Rename internal references from "AI Learning Synthesizer" to **"Study Synthesizer"** or **"Synthesis"**.
- Tool buttons: `rounded` (4px), no glowing borders, no sparkle icons.
- Output area: editorial typography, citation footnotes.
- Background processing indicator: quiet micro-spinner + "Processing..." text, not animated banners.

### 5.5 Tests & Examinations

**Current**: `TestView.tsx`, `FlashcardView.tsx`

**Design**:

- **Test generation form**: restrained inputs, no rounded cards.
- **Exam mode** (focused proctor view):
  - Navigation dims or collapses.
  - Monospace countdown timer.
  - Answer options: clean lettered `A`, `B`, `C`, `D` with `1px` border.
  - Keyboard shortcuts shown as `[1] [2] [3] [4]`.
  - Results: formatted like an academic report card with serif headings and monospace scores.
- **Flashcards**:
  - Card front/back: `border border-[var(--border-strong)]`, no `rounded-2xl`.
  - Flip: `transform rotateY(180deg)` with `150ms` ease.
  - Review buttons: `[ 1 Need Practice ]` and `[ 2 Mastered ]`.

### 5.6 Spaced Repetition Flashcards

**Current**: `FlashcardView.tsx`

**Design**:

- Card deck: `border border-[var(--border-strong)]`, no shadow.
- Review controls: monospace, tight spacing, explicit keyboard binding labels.
- Progress: subtle progress bar, not a loud circular indicator.

### 5.7 AI Chat & Verifiable Citations

**Current**: `ChatView.tsx`

**Deficiencies**: `rounded-2xl` message bubbles, `Sparkles` icon with glow, "✨" branding, `dangerouslySetInnerHTML`, "AI Chat" prominent labels.

**Redesign**:

- **Message container**: Remove bubble metaphor. Messages are transcript entries:
  - User messages: `border-l-2 border-[var(--accent-primary)] pl-4` — a subtle left accent bar.
  - Assistant messages: no bubble, no border-radius, just clean typography with a hairline separator between them.
- **Model header**: Quiet text "Generated with qwen2.5 · Ollama" — no badges.
- **Citations**: `[1: Chapter 3, p. 42]` as footnote-style clickable chips. Expand on click to show snippet in a drawer, not a modal.
- **Composer**: Minimal textarea with `4px` radius, no heavy border.
- **Empty state**: "Begin a grounded inquiry" — no sparkles.

**Pseudocode**:

```tsx
// components/features/chat/ChatView.tsx (refactored)
export const ChatView: React.FC = () => {
  // ...
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {messages.map((msg) => (
        <div key={msg.id} className={clsx('relative', msg.role === 'user' ? 'pl-4 border-l-2 border-[var(--accent-primary)]' : '')}>
          {/* Meta */}
          <div className="flex items-center gap-3 mb-1.5 text-[10px] font-mono text-[var(--text-tertiary)]">
            {msg.role === 'assistant' && <span>{modelLabel}</span>}
            <span>{timestamp}</span>
            <button onClick={() => copy(msg.content)} aria-label="Copy message">Copy</button>
          </div>

          {/* Content */}
          <div className="font-serif text-[13px] leading-relaxed text-[var(--text-primary)]">
            <Prose content={msg.content} />
          </div>

          {/* Citations */}
          {msg.citations?.length > 0 && (
            <div className="mt-3 pt-2 border-t border-[var(--border-subtle)] flex flex-wrap gap-2">
              {msg.citations.map((c, i) => (
                <button key={c.id} onClick={() => openCitation(c)} className="text-[11px] font-mono text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                  [{i + 1}: {c.sourceName} {c.pageNumber ? `p. ${c.pageNumber}` : ''}]
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
```

### 5.8 Analytics

**Current**: `AnalyticsView.tsx`

**Design**:

- Charts: use `border-[var(--border-subtle)]` axes, `text-[var(--text-tertiary)]` labels.
- Stat cards: `border border-[var(--border-subtle)]`, no `rounded-2xl`.
- Typography: `font-mono tabular-nums` for all numbers.

### 5.9 Settings

**Current**: `SettingsModal.tsx`

**Design**:

- Modal: `8px` radius, thin border.
- Tabs: `border-b border-[var(--border-subtle)]` active indicator.
- Provider cards: `border border-[var(--border-subtle)]`, no `rounded-xl`.
- API key fields: `4px` radius, show/hide toggle.

### 5.10 Command Palette

**Current**: `CommandPalette.tsx`

**Design**:

- Modal overlay: `bg-black/60 backdrop-blur-sm`.
- Palette: `8px` radius, `border-[var(--border-strong)]`.
- Items: `hover:bg-[var(--surface-hover)]`, `rounded` (4px).
- Keyboard navigation: Arrow keys + Enter + Escape.

---

## 6. Component Architecture

### 6.1 Existing Feature Structure

The current structure follows `features/{name}/` with `components/`, `hooks/`, `services/`, `types/`, `store/`. **This is correct and must be preserved.**

```
src/renderer/src/
├── components/
│   ├── common/          # Shared UI primitives (Button, Modal, Input, etc.)
│   ├── layout/          # AppShell, Header, Sidebar
│   └── features/
│       ├── sources/
│       ├── chat/
│       ├── tests/
│       ├── flashcards/
│       ├── notes/
│       ├── learning/
│       ├── analytics/
│       ├── settings/
│       └── workspaces/
├── stores/              # Zustand stores (global)
├── styles/
│   └── globals.css      # Design tokens
├── utils/               # Helpers
├── App.tsx
└── main.tsx
```

### 6.2 Required New Shared Components

All shared components must live in `components/common/` and be fully typed.

| Component | Purpose | Notes |
|-----------|---------|-------|
| `Button` | Primary, secondary, ghost, danger variants | Accepts `variant`, `size`, `disabled`. No `rounded-xl`. |
| `Input` | Text, textarea, select | `4px` radius. |
| `Modal` | Dialog overlay | `role="dialog"`, `aria-modal`, focus trap, Escape close. |
| `Drawer` | Slide-in panel | For citations, inspector. |
| `Dropdown` | Menu popover | `role="menu"`, `aria-expanded`, keyboard nav. |
| `Badge` | Status pip | `w-1.5 h-1.5 rounded-full` only. |
| `EmptyState` | Empty / no data | Editorial heading + instructions. |
| `ErrorState` | Error display | `border-l-2 border-[var(--color-danger)]` |
| `LoadingState` | Spinner + text | Not full-screen by default. |
| `VirtualList` | Virtualized scrolling | For long lists (conversations, flashcards). |
| `CitationChip` | Footnote-style citation | `[1: p. 42]` pattern. |
| `Prose` | Markdown renderer | Sanitized, no raw `dangerouslySetInnerHTML`. |

### 6.3 Typography Component

Create a small set of typography primitives to enforce the scale:

```tsx
// components/common/Typography.tsx
export const Display = ({ children }: { children: React.ReactNode }) => (
  <h1 className="text-display font-semibold text-[var(--text-primary)]">{children}</h1>
)
export const Heading = ({ children }: { children: React.ReactNode }) => (
  <h2 className="text-heading font-semibold text-[var(--text-primary)]">{children}</h2>
)
export const Subheading = ({ children }: { children: React.ReactNode }) => (
  <h3 className="text-subheading font-medium text-[var(--text-primary)]">{children}</h3>
)
export const Body = ({ children }: { children: React.ReactNode }) => (
  <p className="text-body text-[var(--text-primary)] leading-relaxed">{children}</p>
)
export const Caption = ({ children }: { children: React.ReactNode }) => (
  <span className="text-caption text-[var(--text-tertiary)]">{children}</span>
)
export const Mono = ({ children }: { children: React.ReactNode }) => (
  <span className="font-mono text-caption">{children}</span>
)
```

These map to CSS custom properties for `font-size`, `line-height`, `font-weight`.

### 6.4 Feature Boundaries

Each feature must communicate only through:

- Zustand stores (UI state)
- IPC (main process)
- Shared types (`@shared/types/*`)

No feature should import another feature's internal components directly.

---

## 7. Tailwind / CSS Implementation Strategy

### 7.1 Tailwind v4 Configuration

Tailwind v4 uses CSS-based configuration. The current `globals.css` imports `tailwindcss` and defines tokens. Extend it with semantic utility mappings.

**Current state** (`globals.css`):

```css
@import "tailwindcss";
:root { /* tokens */ }
.dark { /* tokens */ }
```

**Proposed additions** (`globals.css`):

```css
@theme {
  /* Map semantic tokens to Tailwind utilities */
  --color-canvas: var(--color-canvas);
  --color-canvas-subtle: var(--color-canvas-subtle);
  --color-surface: var(--color-surface);
  --color-surface-raised: var(--color-surface-raised);
  --color-surface-hover: var(--color-surface-hover);
  --color-border-subtle: var(--color-border-subtle);
  --color-border-default: var(--color-border-default);
  --color-border-strong: var(--color-border-strong);
  --color-text-primary: var(--color-text-primary);
  --color-text-secondary: var(--color-text-secondary);
  --color-text-tertiary: var(--color-text-tertiary);
  --color-accent-primary: var(--color-accent-primary);
  --color-accent-hover: var(--color-accent-hover);
  --color-accent-subtle: var(--color-accent-subtle);
  --color-local: var(--color-local);
  --color-cloud: var(--color-cloud);
  --color-danger: var(--color-danger);
  --color-success: var(--color-success);
  --color-warning: var(--color-warning);
}
```

### 7.2 Utility Classes to Enforce

All new code must use these patterns:

- **Surfaces**: `bg-[var(--color-surface)]`, `bg-[var(--color-surface-raised)]`, `bg-[var(--color-canvas-subtle)]`.
- **Borders**: `border border-[var(--border-subtle)]`, `border border-[var(--border-default)]`, `border border-[var(--border-strong)]`.
- **Text**: `text-[var(--text-primary)]`, `text-[var(--text-secondary)]`, `text-[var(--text-tertiary)]`.
- **Radius**: `rounded` (4px), `rounded-md` (6px), `rounded-lg` (8px). **Never** `rounded-xl` or `rounded-2xl`.
- **Typography**: Use `font-sans`, `font-serif`, `font-mono` classes mapped to the stacks.
- **Focus**: `focus:outline-none focus:ring-1 focus:ring-[var(--accent-primary)] focus:ring-offset-0`.
- **Transitions**: `transition-colors duration-150`, `transition-all duration-200`. No spring animations.

### 7.3 Anti-Patterns (Forbidden)

```tsx
// FORBIDDEN
className="bg-slate-900/60 border-slate-800 rounded-2xl"
className="bg-blue-600 hover:bg-blue-700"
className="rounded-xl"
className="shadow-lg shadow-purple-500/20"

// REQUIRED
className="bg-[var(--color-surface)] border border-[var(--border-default)] rounded"
className="bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)]"
className="rounded"
className="shadow-xs"
```

### 7.4 Component Variants via `cn()`

Use `tailwind-merge` (already installed) with a `cn()` helper:

```ts
// utils/cn.ts
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

---

## 8. Migration Roadmap

### Phase A — Foundation (Week 1–2)

**Goal**: Lock in design tokens and create shared primitives.

1. **Finalize `globals.css`**:
   - Add `@theme` block mapping all tokens.
   - Add font-family custom properties.
   - Verify light/dark switching works.
2. **Create `utils/cn.ts`**.
3. **Create `components/common/` primitives**:
   - `Button` (primary, secondary, ghost, danger)
   - `Input`, `Textarea`, `Select`
   - `Modal` (with focus trap)
   - `Badge` (pip only)
   - `Typography` set
4. **Audit current components** for forbidden patterns (`rounded-xl`, `bg-slate-*`, etc.).
5. **Add `prefers-reduced-motion` media query**:

```css
@media (prefers-reduced-motion: reduce) {
  * {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

**Deliverables**: `globals.css` v2, `components/common/` populated, no breaking functional changes.

---

### Phase B — Shell Redesign (Week 3)

**Goal**: Rebuild the application shell without changing feature internals.

1. **Refactor `Sidebar.tsx`**:
   - Replace `rounded-xl` with `rounded`.
   - Replace any remaining hardcoded colors with token utilities.
   - Ensure active state uses left border, not glow.
   - Add `aria-current="page"`.
   - Simplify footer status text from `LOCAL RUNTIME` / `HYBRID AI` to `LOCAL` / `CLOUD`.
2. **Refactor `Header.tsx`**:
   - Quiet model indicator (text + pip, no colored badges).
   - Reduce model dropdown noise (no `LOCAL RUNTIME` / `HYBRID AI` labels).
   - Ensure privacy toggle uses restrained styling.
   - Add `aria-label` to icon-only buttons.
3. **Refactor `AppShell.tsx`**:
   - Apply `noise-texture` to root.
   - Ensure content plane is borderless.
   - Add focus management for modals.
4. **Refactor `CommandPalette.tsx`**:
   - `role="dialog"`, `aria-modal`.
   - Keyboard nav (arrows + enter + escape).

**Deliverables**: Shell visually aligned with design tokens. All existing tabs render correctly.

---

### Phase C — Feature Vertical Slice (Week 4–5)

**Goal**: Redesign one complete feature end-to-end as a reference implementation.

**Pick**: **Sources** (`SourceManager.tsx`).

Changes:

1. Remove all `rounded-2xl` and `rounded-xl`. Use `rounded` (4px) or no radius.
2. Replace card-in-card metrics with plane-based grid (`border-collapse` with 1px separators).
3. Replace source cards with flat, bordered rows or tight bordered blocks.
4. Use `font-serif` for document titles, `font-mono` for metadata.
5. Reduce status indicators to pips + small monospace text.
6. Update empty state to use editorial typography.
7. Add `role="list"`, `aria-label` to source list.
8. Ensure table view uses proper `th` scope attributes.

**Deliverables**: `SourceManager.tsx` fully redesigned. Copy this pattern to other features.

---

### Phase D — Remaining Features (Week 6–8)

Apply the Source redesign pattern to:

1. **Notes** (`NotesView.tsx`)
2. **Learning Tools** (`LearningToolsView.tsx`) — also rename "Synthesizer" branding
3. **Chat** (`ChatView.tsx`) — biggest change:
   - Remove `dangerouslySetInnerHTML`. Implement a sanitized markdown renderer (use `marked` + DOMPurify).
   - Remove bubble styling, use transcript style.
   - Remove `Sparkles` and glow effects.
   - Reduce "AI" branding in empty states and headers.
4. **Tests** (`TestView.tsx`)
5. **Flashcards** (`FlashcardView.tsx`)
6. **Analytics** (`AnalyticsView.tsx`)
7. **Settings** (`SettingsModal.tsx`)

---

### Phase E — Accessibility (Week 9)

Address missing Phase 27 items:

1. **Screen-reader labels**:
   - Every icon-only button: `aria-label="..."`.
   - Form inputs: `<label htmlFor="...">` or `aria-label`.
   - Modals: `role="dialog"`, `aria-modal`, `aria-labelledby`.
   - Dropdowns: `role="menu"`, `aria-expanded`, `role="menuitem"`.
2. **Reduced motion**: Already added in Phase A. Verify with OS setting.
3. **Focus management**:
   - Trap focus in modals.
   - Return focus on close.
   - Visible focus rings (`focus:ring-1 focus:ring-[var(--accent-primary)]`).
4. **Semantic HTML**:
   - Use `<nav>`, `<main>`, `<header>`, `<aside>`.
   - Headings in logical order.
   - Landmarks with `aria-label` where needed.

**Verification**: Manual screen-reader testing (NVDA/VoiceOver) + automated axe-core checks.

---

### Phase F — Performance (Week 10)

Address missing Phase 25 items:

1. **Virtualized lists**:
   - Implement `VirtualList` in `components/common/`.
   - Use in: conversation list, flashcard review queue, test question list, source list when >50 items.
   - Implement a lightweight windowing hook or use `@tanstack/react-virtual` if justified.
2. **Lazy loading**:
   - Split feature routes using `React.lazy()` + `Suspense`.
   - Lazy load `CommandPalette`, `SettingsModal`, `WorkspaceModal`.
3. **Large workspace testing**:
   - Create test fixtures with 1000+ sources.
   - Verify scrolling performance, render times, memory usage.
   - Optimize with `React.memo`, `useMemo`, `useCallback` in list components.
4. **Bundle analysis**:
   - Run `pnpm build` and inspect bundle size.
   - Target: < 5MB gzipped for main bundle.

---

### Phase G — Polish & Packaging (Week 11–12)

1. **E2E Tests** (Playwright):
   - Create workspace → import document → ask question → switch model → generate test → complete test → review result → generate flashcards.
   - Tests go in `tests/e2e/`.
2. **Packaging**:
   - Configure `electron-builder.yml`.
   - Build installers for Windows, Linux, macOS.
   - Test install/uninstall flow.
3. **Documentation**:
   - Update `UI-DESIGN.md` with final screenshots and component catalog.
   - Update `ARCHITECTURE.md` if component structure changes.
   - Update `PLAN.md` to mark remaining items complete.

---

## 9. Accessibility Plan

### 9.1 Checklist

| Item | Status | Target |
|------|--------|--------|
| All interactive elements focusable | Partial | Phase B |
| Visible focus indicators | Partial | Phase B |
| `aria-label` on icon-only buttons | Missing | Phase E |
| `role="dialog"` + `aria-modal` on modals | Missing | Phase E |
| `role="menu"` + `aria-expanded` on dropdowns | Missing | Phase E |
| Semantic HTML landmarks | Partial | Phase E |
| Keyboard navigation for all features | Partial | Phase E |
| `prefers-reduced-motion` | Missing | Phase A |
| Color contrast (WCAG AA) | Partial | Verify in Phase E |
| Screen-reader labels for dynamic regions (toasts, streaming) | Missing | Phase E |

### 9.2 Focus Management Pattern

```tsx
// hooks/useFocusTrap.ts
export function useFocusTrap(containerRef: RefObject<HTMLElement>, isActive: boolean) {
  useEffect(() => {
    if (!isActive) return
    const container = containerRef.current
    if (!container) return

    const focusable = container.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    const first = focusable[0]
    const last = focusable[focusable.length - 1]

    const handleTab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus() }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }

    container.addEventListener('keydown', handleTab)
    first?.focus()

    return () => container.removeEventListener('keydown', handleTab)
  }, [isActive, containerRef])
}
```

---

## 10. Performance & UX States Plan

### 10.1 UX State Matrix

Every async feature must handle:

| State | UI Pattern |
|-------|------------|
| Idle | Restrained placeholder, no clutter |
| Loading | Small spinner + "Loading..." text, or skeleton |
| Success | Content rendered |
| Empty | Editorial empty state with action |
| Error | `border-l-2 border-[var(--color-danger)]` + retry button |
| Retry | Error state with explicit retry action |

**No** permanently blank screens while loading. **No** spinners without text.

### 10.2 Virtualization

Target features:

- `ChatView` message list (conversations with 500+ messages)
- `FlashcardView` review queue (1000+ cards)
- `SourceManager` source list (1000+ documents)
- `NotesView` note list

**Implementation**:

```tsx
// components/common/VirtualList.tsx
interface VirtualListProps<T> {
  items: T[]
  itemHeight: number
  overscan?: number
  renderItem: (item: T, index: number) => React.ReactNode
}

export function VirtualList<T>({ items, itemHeight, overscan = 5, renderItem }: VirtualListProps<T>) {
  // ... windowing logic
}
```

### 10.3 Lazy Loading

```tsx
// AppShell.tsx
const ChatView = React.lazy(() => import('../features/chat/ChatView'))
const SourceManager = React.lazy(() => import('../features/sources/SourceManager'))

<Suspense fallback={<LoadingState />}>
  {activeTab === 'chat' && <ChatView />}
</Suspense>
```

### 10.4 Memoization Strategy

- `React.memo` on list item components (`NavButton`, `SourceCard`, `ConversationItem`).
- `useMemo` on filtered/sorted lists.
- `useCallback` on handlers passed to list items.
- Avoid inline object/array creation in render.

---

## 11. Pseudocode / Component Structure Examples

### 11.1 Modal Component

```tsx
// components/common/Modal.tsx
interface ModalProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
  size?: 'sm' | 'md' | 'lg'
}

export const Modal = ({ isOpen, onClose, title, children, size = 'md' }: ModalProps) => {
  const dialogRef = useRef<HTMLDivElement>(null)
  useFocusTrap(dialogRef, isOpen)

  useEffect(() => {
    if (!isOpen) return
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

  if (!isOpen) return null

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        onClick={(e) => e.stopPropagation()}
        className={clsx(
          'w-full bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg shadow-xl',
          size === 'sm' && 'max-w-sm',
          size === 'md' && 'max-w-lg',
          size === 'lg' && 'max-w-2xl'
        )}
      >
        {title && (
          <div className="flex items-center justify-between p-4 border-b border-[var(--border-subtle)]">
            <h2 id="modal-title" className="text-heading font-semibold">{title}</h2>
            <button onClick={onClose} aria-label="Close" className="p-1 rounded text-[var(--text-tertiary)] hover:text-[var(--text-primary)]">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
        <div className="p-4">{children}</div>
      </div>
    </div>,
    document.body
  )
}
```

### 11.2 Prose / Markdown Renderer

```tsx
// components/common/Prose.tsx
import { marked } from 'marked'
import DOMPurify from 'dompurify'

export const Prose = ({ content }: { content: string }) => {
  const html = useMemo(() => DOMPurify.sanitize(marked(content)), [content])
  return <div className="prose prose-sm max-w-none font-serif text-body text-[var(--text-primary)]" dangerouslySetInnerHTML={{ __html: html }} />
}
```

**Dependencies**: Add `marked` and `dompurify` to `dependencies`.

---

## 12. Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Breaking existing features during redesign | Medium | High | Migrate one feature at a time; keep functional tests passing. |
| Performance regression from new components | Low | Medium | Profile after each phase; memoize aggressively. |
| Inconsistent token adoption | Medium | Medium | Enforce via code review; add lint rule for forbidden classes. |
| Accessibility gaps missed | Medium | Medium | Use checklist + automated axe-core testing. |
| Tailwind v4 token mapping issues | Low | Low | Test in both themes before rollout. |

---

## 13. Success Metrics

- **Visual**: 90%+ of UI uses token-based colors; zero `rounded-xl`/`rounded-2xl` in new code; zero `bg-slate-*` / `bg-blue-*` in new code.
- **Accessibility**: axe-core score 100 on all major views; all modals/dropdowns keyboard accessible; `prefers-reduced-motion` respected.
- **Performance**: Smooth 60fps scrolling with 1000+ items in lists; bundle size increase < 10%.
- **Functional**: All existing tests pass; no regression in feature behavior.

---

## 14. Appendix: Migration Checklist

### Per-Feature Checklist

- [ ] All `rounded-xl` / `rounded-2xl` removed
- [ ] All hardcoded Tailwind palette colors replaced with token utilities
- [ ] Typography uses `font-sans`, `font-serif`, or `font-mono` appropriately
- [ ] Empty state matches editorial pattern
- [ ] Error state matches `border-l-2` pattern
- [ ] Loading state has text + spinner
- [ ] Icon-only buttons have `aria-label`
- [ ] Interactive elements have `:focus-visible` styles
- [ ] No `dangerouslySetInnerHTML` without sanitization
- [ ] No provider-specific logic in component
- [ ] Feature remains in `features/{name}/` structure
- [ ] Tests pass after changes

### Global Checklist

- [ ] `globals.css` has `@theme` mapping
- [ ] `cn()` utility used for conditional classes
- [ ] `Modal`, `Button`, `Input` shared components used consistently
- [ ] `prefers-reduced-motion` media query present
- [ ] Noise texture applied to canvas and sidebar only
- [ ] No "AI Chat" / "✨" / sparkle branding in new code
- [ ] Model status uses quiet text + pip pattern
- [ ] Privacy toggle uses restrained styling
- [ ] All IPC calls remain in main process
- [ ] Build passes (`pnpm build`)
- [ ] Typecheck passes (`pnpm typecheck`)
- [ ] Tests pass (`pnpm test`)

---

*Document generated for Learn&Test UI redesign planning. Aligns with architecture rules, design tokens, and incremental development principles.*
