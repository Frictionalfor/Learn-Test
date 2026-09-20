import { create } from 'zustand'
import { playChime } from '../../../utils/sound'
import { useWorkspaceStore } from '../../../core/workspaceStore'
import { useAnalyticsStore } from '../../analytics/store/analyticsStore'

export type PomodoroMode = 'focus' | 'shortBreak' | 'longBreak'
export type PomodoroStatus = 'idle' | 'running' | 'paused'

interface PomodoroState {
  mode: PomodoroMode
  status: PomodoroStatus
  timeLeft: number // in seconds
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  completedSessions: number
  soundEnabled: boolean
  autoStartBreaks: boolean

  // Actions
  start: () => void
  pause: () => void
  reset: () => void
  skip: () => void
  setMode: (mode: PomodoroMode) => void
  updateSettings: (focusMin: number, shortBreakMin: number, longBreakMin: number) => void
  toggleSound: () => void
  toggleAutoStartBreaks: () => void
  tick: () => void
}

let intervalRef: ReturnType<typeof setInterval> | null = null

export const usePomodoroStore = create<PomodoroState>((set, get) => ({
  mode: 'focus',
  status: 'idle',
  timeLeft: 25 * 60,
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  completedSessions: 0,
  soundEnabled: true,
  autoStartBreaks: false,

  start: () => {
    if (get().status === 'running') return

    // Request notification permission if not yet decided
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {})
      }
    }

    set({ status: 'running' })

    if (intervalRef) clearInterval(intervalRef)
    intervalRef = setInterval(() => {
      get().tick()
    }, 1000)
  },

  pause: () => {
    if (intervalRef) {
      clearInterval(intervalRef)
      intervalRef = null
    }
    set({ status: 'paused' })
  },

  reset: () => {
    if (intervalRef) {
      clearInterval(intervalRef)
      intervalRef = null
    }
    const { mode, focusMinutes, shortBreakMinutes, longBreakMinutes } = get()
    let initialSeconds = focusMinutes * 60
    if (mode === 'shortBreak') initialSeconds = shortBreakMinutes * 60
    if (mode === 'longBreak') initialSeconds = longBreakMinutes * 60

    set({
      status: 'idle',
      timeLeft: initialSeconds
    })
  },

  skip: () => {
    if (intervalRef) {
      clearInterval(intervalRef)
      intervalRef = null
    }
    const { mode, completedSessions, focusMinutes, shortBreakMinutes, longBreakMinutes } = get()

    if (mode === 'focus') {
      const nextCount = completedSessions + 1
      const isLongBreak = nextCount % 4 === 0
      const nextMode: PomodoroMode = isLongBreak ? 'longBreak' : 'shortBreak'
      const duration = isLongBreak ? longBreakMinutes * 60 : shortBreakMinutes * 60

      set({
        mode: nextMode,
        status: 'idle',
        completedSessions: nextCount,
        timeLeft: duration
      })
    } else {
      set({
        mode: 'focus',
        status: 'idle',
        timeLeft: focusMinutes * 60
      })
    }
  },

  setMode: (targetMode: PomodoroMode) => {
    if (intervalRef) {
      clearInterval(intervalRef)
      intervalRef = null
    }
    const { focusMinutes, shortBreakMinutes, longBreakMinutes } = get()
    let seconds = focusMinutes * 60
    if (targetMode === 'shortBreak') seconds = shortBreakMinutes * 60
    if (targetMode === 'longBreak') seconds = longBreakMinutes * 60

    set({
      mode: targetMode,
      status: 'idle',
      timeLeft: seconds
    })
  },

  updateSettings: (focusMin: number, shortBreakMin: number, longBreakMin: number) => {
    const validFocus = Math.max(1, Math.min(180, focusMin))
    const validShort = Math.max(1, Math.min(60, shortBreakMin))
    const validLong = Math.max(1, Math.min(60, longBreakMin))

    set({
      focusMinutes: validFocus,
      shortBreakMinutes: validShort,
      longBreakMinutes: validLong
    })

    // If currently idle, reset timeLeft to reflect current mode's updated duration
    if (get().status === 'idle') {
      const { mode } = get()
      let seconds = validFocus * 60
      if (mode === 'shortBreak') seconds = validShort * 60
      if (mode === 'longBreak') seconds = validLong * 60
      set({ timeLeft: seconds })
    }
  },

  toggleSound: () => {
    set((state) => ({ soundEnabled: !state.soundEnabled }))
  },

  toggleAutoStartBreaks: () => {
    set((state) => ({ autoStartBreaks: !state.autoStartBreaks }))
  },

  tick: () => {
    const {
      mode,
      timeLeft,
      completedSessions,
      focusMinutes,
      shortBreakMinutes,
      longBreakMinutes,
      soundEnabled,
      autoStartBreaks
    } = get()

    if (timeLeft > 1) {
      set({ timeLeft: timeLeft - 1 })
      return
    }

    // Interval finished!
    if (soundEnabled) {
      playChime()
    }

    if (mode === 'focus') {
      const nextSessions = completedSessions + 1
      const isLongBreak = nextSessions % 4 === 0
      const nextMode: PomodoroMode = isLongBreak ? 'longBreak' : 'shortBreak'
      const nextDuration = isLongBreak ? longBreakMinutes * 60 : shortBreakMinutes * 60

      // Auto-log completed focus session to active workspace analytics
      const activeWorkspace = useWorkspaceStore.getState().activeWorkspace
      if (activeWorkspace) {
        useAnalyticsStore
          .getState()
          .recordSession(activeWorkspace.id, focusMinutes * 60)
          .catch(() => {})
      }

      // Notify user
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Focus Session Complete', {
          body: isLongBreak
            ? `Outstanding focus! You completed 4 sessions. Enjoy a ${longBreakMinutes}-minute restorative break.`
            : `Focus session finished. Take a ${shortBreakMinutes}-minute break.`
        })
      }

      set({
        mode: nextMode,
        completedSessions: nextSessions,
        timeLeft: nextDuration,
        status: autoStartBreaks ? 'running' : 'idle'
      })

      if (!autoStartBreaks && intervalRef) {
        clearInterval(intervalRef)
        intervalRef = null
      }
    } else {
      // Break finished
      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        new Notification('Break Finished', {
          body: 'Ready for your next focused study session?'
        })
      }

      set({
        mode: 'focus',
        timeLeft: focusMinutes * 60,
        status: 'idle'
      })

      if (intervalRef) {
        clearInterval(intervalRef)
        intervalRef = null
      }
    }
  }
}))
