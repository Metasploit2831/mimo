import { DEFAULTS, PALETTES, preset } from './geometry.js'
import { createRenderer, EXPRESSIONS } from './render.js'
import { createSound } from './sound.js'

export { DEFAULTS, PALETTES, EXPRESSIONS, preset }

export const assistantStates = Object.freeze({
  waiting: 'idle',
  listening: 'listening',
  processing: 'thinking',
  generating: 'speaking',
  complete: 'success',
  error: 'error',
  confirmation: 'curious',
  inactive: 'sleepy',
})

function dimension(value) {
  return typeof value === 'number' ? Math.max(1, value) + 'px' : value
}

// Keep mutable points owned by their caller. Changing a setting between frames
// should never alter a saved configuration or another Mimo on the same page.
function unpack(options) {
  const { companions, ...rest } = options
  if (companions) {
    rest.dog = companions.includes('dog')
    rest.cat = companions.includes('cat')
  }
  for (const key of ['headPoints', 'bodyPoints']) {
    if (rest[key]) rest[key] = rest[key].map((point) => [...point])
  }
  return rest
}

/** Mount one independent character into a browser element. */
export function createMimo(options = {}) {
  let config = {
    ...DEFAULTS,
    width: '100%',
    height: 'auto',
    background: 'transparent',
    sound: false,
    ...unpack(options),
  }
  let canvas, renderer, motion, sound, resizeObserver, intersectionObserver
  let paused = false,
    inView = true,
    frameId = 0,
    previous = 0,
    time = 0
  let lookX = 0,
    lookY = 0

  function canAnimate() {
    return canvas && !paused && inView && !document.hidden && !motion?.matches
  }

  function draw() {
    renderer?.draw(config, time, {
      lookX,
      lookY,
      reducedMotion: !!motion?.matches,
      transition: !paused && !motion?.matches,
    })
  }

  function tick(now) {
    frameId = 0
    if (!canAnimate()) return
    if (previous) time += Math.min(0.09, (now - previous) / 1000)
    previous = now
    draw()
    frameId = requestAnimationFrame(tick)
  }

  function schedule() {
    if (canAnimate()) {
      if (!frameId) frameId = requestAnimationFrame(tick)
    } else {
      if (frameId) cancelAnimationFrame(frameId)
      frameId = 0
      previous = 0
    }
  }

  function resize() {
    if (!canvas) return
    const ratio = Math.min(window.devicePixelRatio || 1, 3)
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio))
    const h = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== w) canvas.width = w
    if (canvas.height !== h) canvas.height = h
    draw()
  }

  function sync() {
    if (!canvas) return
    canvas.style.width = dimension(config.width)
    canvas.style.height = dimension(config.height)
    canvas.style.background = config.background
    canvas.setAttribute('aria-label', 'Mimo, ' + config.expression)
    resize()
  }

  function onMotionChange() {
    draw()
    schedule()
  }

  function look(event) {
    if (paused || motion?.matches) return
    const rect = canvas.getBoundingClientRect()
    lookX = ((event.clientX - rect.left) / rect.width) * 2 - 1
    lookY = ((event.clientY - rect.top) / rect.height) * 2 - 1
  }

  function center() {
    lookX = lookY = 0
  }

  function mount(element) {
    if (!element?.appendChild) throw new TypeError('Mimo needs a host element.')
    destroy()
    canvas = document.createElement('canvas')
    canvas.setAttribute('role', 'img')
    canvas.style.cssText = 'display:block;aspect-ratio:600/440;max-width:100%'
    element.appendChild(canvas)
    renderer = createRenderer(canvas)
    motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    motion?.addEventListener('change', onMotionChange)
    document.addEventListener('visibilitychange', schedule)
    window.addEventListener('resize', resize)
    canvas.addEventListener('pointermove', look)
    canvas.addEventListener('pointerleave', center)
    if (window.ResizeObserver) {
      resizeObserver = new ResizeObserver(resize)
      resizeObserver.observe(canvas)
    }
    if (window.IntersectionObserver) {
      intersectionObserver = new IntersectionObserver((entries) => {
        const entry = entries[entries.length - 1]
        if (entry.target !== canvas) return
        inView = entry.isIntersecting
        schedule()
      })
      intersectionObserver.observe(canvas)
    }
    sync()
    schedule()
    return api
  }

  function update(options) {
    const previousExpression = config.expression
    config = { ...config, ...unpack(options) }
    if (!config.sound && sound) {
      sound.destroy()
      sound = null
    }
    if (canvas && config.sound && previousExpression !== config.expression) {
      sound ??= createSound()
      sound.play('expression', config.expression)
    }
    sync()
    return api
  }

  function destroy() {
    if (!canvas) return
    resizeObserver?.disconnect()
    intersectionObserver?.disconnect()
    motion?.removeEventListener('change', onMotionChange)
    document.removeEventListener('visibilitychange', schedule)
    window.removeEventListener('resize', resize)
    canvas.removeEventListener('pointermove', look)
    canvas.removeEventListener('pointerleave', center)
    canvas.remove()
    renderer.destroy()
    sound?.destroy()
    canvas = renderer = sound = motion = resizeObserver = intersectionObserver = null
    center()
    inView = true
    schedule()
  }

  const api = {
    mount,
    update,
    destroy,
    getConfig: () => unpack(config),
    getCanvas: () => canvas || null,
    setExpression: (expression) => update({ expression }),
    setState: (state) =>
      update({
        expression:
          typeof assistantStates[state] === 'string'
            ? assistantStates[state]
            : EXPRESSIONS.includes(state)
              ? state
              : 'idle',
      }),
    setPalette: (palette) => update({ palette }),
    setSpeed: (speed) => update({ speed }),
    setSize: (width, height = 'auto') => update({ width, height }),
    setCompanions: (companions) => update({ companions }),
    setCompanionColor: (kind, color) => update({ [kind + 'Color']: color }),
    pause() {
      paused = true
      schedule()
      return api
    },
    resume() {
      paused = false
      schedule()
      return api
    },
  }
  return api
}
