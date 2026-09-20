/**
 * Web Audio API synthesizer for scholarly tactile bell/chimes.
 * Does not require external audio files or network requests.
 */
export function playChime(): void {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return

    const ctx = new AudioContextClass()
    const now = ctx.currentTime

    // Harmonic bell chord: C5, E5, G5, C6 with gentle exponential decay
    const harmonics = [
      { freq: 523.25, gain: 0.15, decay: 2.0 }, // C5
      { freq: 659.25, gain: 0.12, decay: 1.8 }, // E5
      { freq: 783.99, gain: 0.09, decay: 1.6 }, // G5
      { freq: 1046.5, gain: 0.06, decay: 1.4 }  // C6
    ]

    harmonics.forEach(({ freq, gain: targetGain, decay }) => {
      const osc = ctx.createOscillator()
      const gainNode = ctx.createGain()

      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now)

      gainNode.gain.setValueAtTime(0, now)
      gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.03)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + decay)

      osc.connect(gainNode)
      gainNode.connect(ctx.destination)

      osc.start(now)
      osc.stop(now + decay + 0.1)
    })
  } catch (err) {
    console.warn('Audio chime playback failed:', err)
  }
}
