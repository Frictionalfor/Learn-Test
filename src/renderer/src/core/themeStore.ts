import { create } from 'zustand'

export type ThemeMode = 'system' | 'dark' | 'light'

interface ThemeState {
  themeMode: ThemeMode
  isDark: boolean
  initTheme: () => void
  setThemeMode: (mode: ThemeMode) => void
  cycleTheme: () => void
}

const STORAGE_KEY = 'learntest_theme_mode'

export const useThemeStore = create<ThemeState>((set, get) => ({
  themeMode: 'system',
  isDark: true,

  initTheme: () => {
    // 1. Check saved preference or default to 'system'
    const saved = (localStorage.getItem(STORAGE_KEY) as ThemeMode) || 'system'
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const resolvedDark = saved === 'system' ? systemDark : saved === 'dark'

    document.documentElement.classList.toggle('dark', resolvedDark)
    set({ themeMode: saved, isDark: resolvedDark })

    // 2. Listen for real-time OS theme preference changes
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handler = (e: MediaQueryListEvent) => {
      if (get().themeMode === 'system') {
        document.documentElement.classList.toggle('dark', e.matches)
        set({ isDark: e.matches })
      }
    }
    mediaQuery.addEventListener('change', handler)
  },

  setThemeMode: (mode: ThemeMode) => {
    localStorage.setItem(STORAGE_KEY, mode)
    const systemDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    const resolvedDark = mode === 'system' ? systemDark : mode === 'dark'

    document.documentElement.classList.toggle('dark', resolvedDark)
    set({ themeMode: mode, isDark: resolvedDark })
  },

  cycleTheme: () => {
    const current = get().themeMode
    const next: ThemeMode = current === 'system' ? 'dark' : current === 'dark' ? 'light' : 'system'
    get().setThemeMode(next)
  }
}))
