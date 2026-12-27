import { memo, useLayoutEffect, useRef } from 'react'
import { createRenderer } from './engine/render'
import type { Config } from './types'

type Props = {
  config: Config
  headOnly?: boolean
  editor?: boolean
  editing?: boolean
  zoom?: number
  startTime?: number
  preview?: boolean
  active?: boolean
  paused?: boolean
  follow?: boolean
  label?: string
}

// One clock keeps the material phase aligned across gallery tiles. Dormant
// canvases do not request animation frames, including in background tabs.
const live = new Set<(now: number) => void>()
let frame = 0
function tick(now: number) {
  frame = 0
  live.forEach((draw) => draw(now))
  if (live.size && !frame) frame = requestAnimationFrame(tick)
}
function register(draw: (now: number) => void, enabled: boolean) {
  if (enabled) live.add(draw)
  else live.delete(draw)
  if (live.size && !frame) frame = requestAnimationFrame(tick)
  if (!live.size && frame) {
    cancelAnimationFrame(frame)
    frame = 0
  }
}

export const Character = memo(function Character(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const state = useRef(props)
  const request = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    state.current = props
    request.current()
  }, [props])
  useLayoutEffect(() => {
    const canvas = ref.current!
    const renderer = createRenderer(canvas)
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false,
      last = 0,
      time = state.current.startTime ?? 0,
      x = 0,
      y = 0,
      dirty = true
    // The hit targets follow the actual pose even during head turns. The
    // editable anchors themselves always use the unposed spline.
    const editor = state.current.editor ? canvas.parentElement?.querySelector('.mimo-editor') : null
    const head = editor?.querySelector('[data-shape="head"]')
    const body = editor?.querySelector('[data-shape="body"]')
    function draw(now: number) {
      const {
        config,
        zoom = 1,
        editing = false,
        preview = false,
        active = false,
        paused = false,
      } = state.current
      if (!dirty && (paused || media.matches || (preview && !active && now - last < 1000 / 15))) return
      if (last && !media.matches && !paused) time += Math.max(0, Math.min(0.105, (now - last) / 1000))
      last = now
      dirty = false
      const rendered = renderer.draw(config, time, {
        editing,
        reducedMotion: media.matches,
        headOnly: state.current.headOnly,
        lookX: x,
        lookY: y,
        zoom,
        transition: !preview && !media.matches && !editing && !paused,
      })
      if (head && body && rendered) {
        // Idle movement stays within the outline's hit tolerance. Avoid
        // invalidating the SVG tree while there is no visible outline.
        if (editing || (config.expression === 'idle' && !editor?.matches(':hover,:focus-within'))) {
          head.removeAttribute('transform')
          body.removeAttribute('transform')
        } else {
          const { neck, body: b } = rendered.shape
          const { lean, lift, angle, scale, widen } = rendered.pose
          const h = Math.max(12, b.bottom - neck.y)
          head.setAttribute(
            'transform',
            `translate(${neck.x + lean} ${neck.y - lift}) rotate(${(angle * 180) / Math.PI}) scale(${scale}) translate(${-neck.x} ${-neck.y})`,
          )
          body.setAttribute(
            'transform',
            `translate(${b.cx} ${b.bottom}) matrix(${1 + widen} 0 ${-lean / h} ${1 + lift / h} 0 0) translate(${-b.cx} ${-b.bottom})`,
          )
        }
      }
    }
    function refresh() {
      const show = visible && !document.hidden
      const play = show && !media.matches && !state.current.paused
      dirty = true
      if (show) draw(performance.now())
      if (!play) last = 0
      register(draw, play)
    }
    function size() {
      const ratio = Math.min(window.devicePixelRatio || 1, state.current.preview ? 2 : 3)
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio)),
        h = Math.max(1, Math.round(canvas.clientHeight * ratio))
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        refresh()
      }
    }
    function gaze(e: PointerEvent) {
      if (!visible || !state.current.follow || state.current.editing || media.matches) return
      const box = canvas.getBoundingClientRect()
      x = Math.min(1, Math.max(-1, (e.clientX - box.left - box.width / 2) / (box.width * 0.52)))
      y = Math.min(1, Math.max(-1, (e.clientY - box.top - box.height / 2) / (box.height * 0.6)))
    }
    function reset() {
      x = y = 0
    }
    const intersection = new IntersectionObserver((entries) => {
      visible = entries[entries.length - 1].isIntersecting
      refresh()
    })
    const resize = new ResizeObserver(size)
    resize.observe(canvas)
    intersection.observe(canvas)
    media.addEventListener('change', refresh)
    document.addEventListener('visibilitychange', refresh)
    const follow = state.current.follow
    if (follow) {
      window.addEventListener('pointermove', gaze, { passive: true })
      document.documentElement.addEventListener('pointerleave', reset)
    }
    request.current = refresh
    size()
    return () => {
      register(draw, false)
      resize.disconnect()
      intersection.disconnect()
      media.removeEventListener('change', refresh)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('pointermove', gaze)
      document.documentElement.removeEventListener('pointerleave', reset)
      renderer.destroy()
    }
  }, [])
  return (
    <canvas
      className="character"
      ref={ref}
      role={props.label ? 'img' : undefined}
      aria-label={props.label}
      aria-hidden={!props.label}
    />
  )
})
