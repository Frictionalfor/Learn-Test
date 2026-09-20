import { describe, it, expect, beforeEach, vi } from 'vitest'
import { usePomodoroStore } from '../src/renderer/src/features/pomodoro/store/pomodoroStore'

describe('Pomodoro Timer Store', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    usePomodoroStore.setState({
      completedSessions: 0,
      mode: 'focus',
      status: 'idle',
      timeLeft: 25 * 60,
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15
    })
  })

  it('initializes in focus mode with 25 minutes', () => {
    const state = usePomodoroStore.getState()
    expect(state.mode).toBe('focus')
    expect(state.status).toBe('idle')
    expect(state.timeLeft).toBe(25 * 60)
  })

  it('switches between focus, shortBreak, and longBreak modes', () => {
    const store = usePomodoroStore.getState()

    store.setMode('shortBreak')
    expect(usePomodoroStore.getState().mode).toBe('shortBreak')
    expect(usePomodoroStore.getState().timeLeft).toBe(5 * 60)

    store.setMode('longBreak')
    expect(usePomodoroStore.getState().mode).toBe('longBreak')
    expect(usePomodoroStore.getState().timeLeft).toBe(15 * 60)

    store.setMode('focus')
    expect(usePomodoroStore.getState().mode).toBe('focus')
    expect(usePomodoroStore.getState().timeLeft).toBe(25 * 60)
  })

  it('starts and ticks countdown', () => {
    const store = usePomodoroStore.getState()
    store.start()
    expect(usePomodoroStore.getState().status).toBe('running')

    vi.advanceTimersByTime(3000)
    expect(usePomodoroStore.getState().timeLeft).toBe(25 * 60 - 3)

    store.pause()
    expect(usePomodoroStore.getState().status).toBe('paused')
  })

  it('resets timer back to initial mode duration', () => {
    const store = usePomodoroStore.getState()
    store.start()
    vi.advanceTimersByTime(5000)

    store.reset()
    expect(usePomodoroStore.getState().status).toBe('idle')
    expect(usePomodoroStore.getState().timeLeft).toBe(25 * 60)
  })

  it('advances cycle and switches to shortBreak after focus', () => {
    const store = usePomodoroStore.getState()
    expect(store.completedSessions).toBe(0)

    store.skip()
    const nextState = usePomodoroStore.getState()
    expect(nextState.completedSessions).toBe(1)
    expect(nextState.mode).toBe('shortBreak')
    expect(nextState.timeLeft).toBe(5 * 60)
  })

  it('triggers longBreak on 4th completed focus session', () => {
    const store = usePomodoroStore.getState()

    // 1st session -> shortBreak
    store.skip()
    expect(usePomodoroStore.getState().mode).toBe('shortBreak')

    // back to focus -> 2nd session -> shortBreak
    store.skip()
    store.skip()
    expect(usePomodoroStore.getState().mode).toBe('shortBreak')
    expect(usePomodoroStore.getState().completedSessions).toBe(2)

    // back to focus -> 3rd session -> shortBreak
    store.skip()
    store.skip()
    expect(usePomodoroStore.getState().completedSessions).toBe(3)

    // back to focus -> 4th session -> LONG BREAK!
    store.skip()
    store.skip()
    const fourthState = usePomodoroStore.getState()
    expect(fourthState.completedSessions).toBe(4)
    expect(fourthState.mode).toBe('longBreak')
    expect(fourthState.timeLeft).toBe(15 * 60)
  })

  it('allows updating custom interval settings', () => {
    const store = usePomodoroStore.getState()
    store.updateSettings(50, 10, 20)

    const updated = usePomodoroStore.getState()
    expect(updated.focusMinutes).toBe(50)
    expect(updated.shortBreakMinutes).toBe(10)
    expect(updated.longBreakMinutes).toBe(20)
    expect(updated.timeLeft).toBe(50 * 60)
  })
})
