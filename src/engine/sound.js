// Per-instance synthesized UI feedback. Audio is created only in a user gesture.
export function createSound() {
  let context
  const last = new Map()
  function play(kind, value) {
    const now = performance.now()
    const interval = kind === 'slide' ? 85 : kind === 'drag' ? 120 : 42
    if (now - (last.get(kind) ?? -Infinity) < interval) return
    last.set(kind, now)
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      context ??= new Audio()
      if (context.state === 'suspended') context.resume().catch(() => {})
      const chirp = (frequency, end, length, delay = 0, volume = 0.042) => {
        const start = context.currentTime + delay
        const oscillator = context.createOscillator()
        const gain = context.createGain()
        oscillator.frequency.setValueAtTime(frequency, start)
        oscillator.frequency.exponentialRampToValueAtTime(end, start + length * 0.72)
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(volume, start + 0.007)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + length)
        oscillator.connect(gain)
        gain.connect(context.destination)
        oscillator.onended = () => {
          oscillator.disconnect()
          gain.disconnect()
        }
        oscillator.start(start)
        oscillator.stop(start + length + 0.01)
      }
      switch (kind) {
        case 'slide': {
          const f = 280 + 360 * Number(value || 0)
          chirp(f, f * 1.08, 0.045, 0, 0.018)
          break
        }
        case 'shape':
          chirp(370, 195, 0.1)
          break
        case 'color':
          chirp(500, 960, 0.16)
          break
        case 'drag':
          chirp(200, 310, 0.11, 0, 0.021)
          break
        case 'pet':
          chirp(440, 720, 0.105)
          chirp(600, 465, 0.14, 0.07)
          break
        case 'surprise':
          chirp(300, 1080, 0.22)
          chirp(680, 980, 0.11, 0.14)
          break
        case 'life':
          chirp(290, 620, 0.2)
          chirp(580, 1160, 0.27, 0.1)
          break
        case 'export':
          chirp(680, 670, 0.16)
          chirp(1010, 1030, 0.21, 0.07)
          break
        case 'expression': {
          const low = ['sad', 'angry', 'sleepy', 'error', 'bored', 'suspicious', 'shy'].includes(value)
          const base = (low ? 205 : 405) + ([...String(value)].reduce((a, c) => a + c.charCodeAt(0), 0) % 140)
          chirp(base, base * (low ? 0.55 : 1.52), low ? 0.29 : 0.15)
          if (!low && value !== 'idle') chirp(base * 1.35, base * 1.1, 0.15, 0.075, 0.033)
          break
        }
        default:
          chirp(470, 320, 0.08)
      }
    } catch {
      /* The visual interaction is independent of browser audio policy. */
    }
  }
  function destroy() {
    if (context && context.state !== 'closed') context.close().catch(() => {})
    context = undefined
    last.clear()
  }
  return { play, destroy }
}
