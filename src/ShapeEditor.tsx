import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import { geometry } from './engine/geometry'
import type { Config, Change, Part, Point } from './types'
import './ShapeEditor.css'

type Props = {
  config: Config
  part: Part | null
  onPart: (part: Part | null) => void
  onChange: Change
  onDragSound: () => void
}

type Drag = { pointer: number; index: number; dx: number; dy: number; group: string }
type Contour = { points: Point[]; anchors: Point[]; samples: Point[]; local: (point: Point) => Point }

const delta: Record<string, Point> = {
  ArrowDown: [0, 1],
  ArrowUp: [0, -1],
  ArrowRight: [1, 0],
  ArrowLeft: [-1, 0],
}
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))
const distance = ([x, y]: Point, [u, v]: Point) => Math.hypot(x - u, y - v)
const cross = ([x, y]: Point, [u, v]: Point, [a, b]: Point) => (u - x) * (b - y) - (v - y) * (a - x)

// Stop a point from being pulled through the opposite edge. Validate the
// sampled spline, since a smooth curve can cross even when its chords don't.
function crosses(p: Point[]) {
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length]
    const l = Math.min(a[0], b[0]),
      r = Math.max(a[0], b[0]),
      t = Math.min(a[1], b[1]),
      u = Math.max(a[1], b[1])
    for (let j = i + 2; j < p.length; j++) {
      const c = p[j],
        d = p[(j + 1) % p.length]
      if (
        (c[0] < l && d[0] < l) ||
        (c[0] > r && d[0] > r) ||
        (c[1] < t && d[1] < t) ||
        (c[1] > u && d[1] > u)
      )
        continue
      if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return true
    }
  }
  return false
}

function nearestSample(samples: Point[], point: Point) {
  let index = 0
  for (let i = 1; i < samples.length; i++)
    if (distance(samples[i], point) < distance(samples[index], point)) index = i
  return index
}

function handleRadius(points: Point[], index: number, pixel: number) {
  const prev = points[(index + points.length - 1) % points.length],
    next = points[(index + 1) % points.length]
  const gap = Math.min(distance(points[index], prev), distance(points[index], next))
  return clamp(gap * 0.31, 2.25 * pixel, 4.25 * pixel)
}

export function ShapeEditor({ config, part, onPart, onChange, onDragSound }: Props) {
  const model = geometry(config)
  const active: Contour | null = part ? model[part] : null
  const help = useId()
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const lastTap = useRef<{ part: Part; point: Point; time: number } | null>(null)
  const lastPointTap = useRef<{ part: Part; index: number; time: number } | null>(null)
  const pendingFocus = useRef<number | null>(null)
  const [selected, select] = useState(-1)
  const [pixel, setPixel] = useState(1)
  useEffect(() => {
    const node = svg.current!
    const resize = () => setPixel(1 / (node.getScreenCTM()?.a || 1))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    drag.current = null
    if (pendingFocus.current === null) select(-1)
  }, [part])
  useLayoutEffect(() => {
    const index = pendingFocus.current
    if (index === null) return
    pendingFocus.current = null
    svg.current
      ?.querySelector<SVGCircleElement>('[data-point="' + index + '"]')
      ?.focus({ preventScroll: true })
  })

  const at = (event: PointerEvent): Point => {
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      svg.current!.getScreenCTM()!.inverse(),
    )
    return [x, y]
  }
  function focusPoint(index: number) {
    pendingFocus.current = index
    select(index)
    if (selected === index && active) {
      svg.current
        ?.querySelector<SVGCircleElement>('[data-point="' + index + '"]')
        ?.focus({ preventScroll: true })
      pendingFocus.current = null
    }
  }
  function commit(points: Point[], group?: string) {
    const patch = part === 'head' ? { headPoints: points } : { bodyPoints: points }
    const next = geometry({ ...config, ...patch })
    const shape = next[part!]
    const p: Point[] = shape.points
    if (!next.face.size || shape.height < 30 || shape.width < 30 || crosses(shape.samples)) return false
    if (p.some((v, i) => distance(v, p[(i + 1) % p.length]) < 3)) return false
    onChange(patch, group)
    onDragSound()
    return true
  }
  function move(index: number, [x, y]: Point, group?: string) {
    if (!active?.points[index]) return
    const next = active.anchors.slice()
    const py = clamp(y, 40, 406)
    const v = active.local([x, py])[1]
    const center = part === 'head' ? model.neck.x : 300 + config.headX * (1 - v / 198)
    next[index] = active.local([clamp(x, center - 215, center + 215), py])
    commit(next, group)
  }
  function remove(index: number) {
    if (!active || active.points.length <= 4) return
    if (commit(active.anchors.filter((_, i) => i !== index)))
      focusPoint(Math.min(index, active.points.length - 2))
  }
  function insert(sample: number) {
    if (!active || active.points.length >= 48) return
    const next = active.anchors.slice()
    const index = Math.floor((sample * next.length) / active.samples.length) + 1
    next.splice(index, 0, active.local(active.samples[sample]))
    if (commit(next)) focusPoint(index)
  }
  function choose(event: PointerEvent<SVGPathElement>, target: Part) {
    if (!event.isPrimary || event.button !== 0) return
    lastPointTap.current = null
    svg.current
      ?.querySelector<SVGPathElement>('[data-shape="' + target + '"]')
      ?.focus({ preventScroll: true })
    // The second press may hit the newly mounted outline instead of the fill.
    // Track both presses here so mouse, pen and touch use the same rule.
    const point = at(event),
      previous = lastTap.current
    lastTap.current = { part: target, point, time: event.timeStamp }
    if (target !== part) {
      onPart(target)
      return
    }
    if (!active) return
    select(-1)
    if (
      previous?.part !== target ||
      event.timeStamp - previous.time > 440 ||
      distance(previous.point, point) > 7 * pixel
    )
      return
    lastTap.current = null
    const nearest = nearestSample(active.samples, point)
    if (distance(active.samples[nearest], point) < 14 * pixel) insert(nearest)
  }
  function beginDrag(event: PointerEvent<SVGCircleElement>) {
    if (!active || !event.isPrimary || event.button !== 0) return
    event.preventDefault()
    lastTap.current = null
    const point = at(event)
    // Pick the nearest center even if hit areas overlap on a small screen.
    const index = nearestSample(active.points, point),
      [x, y] = active.points[index]
    if (event.pointerType !== 'mouse' && part) {
      const previous = lastPointTap.current
      if (previous?.part === part && previous.index === index && event.timeStamp - previous.time < 425) {
        lastPointTap.current = null
        remove(index)
        return
      }
      lastPointTap.current = { part, index, time: event.timeStamp }
    }
    drag.current = {
      pointer: event.pointerId,
      index,
      dx: x - point[0],
      dy: y - point[1],
      group: 'anchor-' + event.timeStamp,
    }
    svg.current!.setPointerCapture(event.pointerId)
    focusPoint(index)
  }
  function dragPoint(event: PointerEvent) {
    const d = drag.current
    if (!d || event.pointerId !== d.pointer) return
    lastPointTap.current = null
    const [x, y] = at(event)
    move(d.index, [x + d.dx, y + d.dy], d.group)
  }
  function pointKey(event: KeyboardEvent, index: number) {
    if (!active || event.altKey || event.ctrlKey || event.metaKey) return
    const key = event.key,
      n = active.points.length
    const [x, y] = active.points[index],
      mult = event.shiftKey ? 5 : 1
    if (delta[key]) move(index, [x + delta[key][0] * mult, y + delta[key][1] * mult])
    else if (key === '[' || key === ']') focusPoint((index + (key === ']' ? 1 : -1) + n) % n)
    else if (key === 'Insert' || key === '+' || key === '=')
      insert(Math.floor(((index + 0.5) * active.samples.length) / n))
    else if (key === 'Delete' || key === 'Backspace') remove(index)
    else if (key === 'Enter' || key === ' ') select(index)
    else return
    event.preventDefault()
  }
  return (
    <svg
      className="mimo-editor"
      data-editing={part}
      ref={svg}
      viewBox="0 0 600 440"
      preserveAspectRatio="xMidYMid meet"
      role="group"
      aria-label="Edit Mimo’s silhouette"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onPart(null)
      }}
      onPointerMove={dragPoint}
      onLostPointerCapture={(e) => {
        if (drag.current?.pointer === e.pointerId) drag.current = null
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && part) {
          e.preventDefault()
          svg.current
            ?.querySelector<SVGPathElement>('[data-shape="' + part + '"]')
            ?.focus({ preventScroll: true })
          onPart(null)
        }
      }}
    >
      <desc id={help}>
        Use the arrow keys to move a point. Hold Shift for larger steps. Press plus to add a point, Delete to
        remove one, or Escape to finish.
      </desc>
      {(['body', 'head'] as Part[]).map((target) => (
        <path
          key={target}
          d={model[target].d}
          data-shape={target}
          tabIndex={0}
          role="button"
          aria-pressed={part === target}
          aria-label={'Edit ' + target}
          onPointerDown={(e) => choose(e, target)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onPart(target)
              focusPoint(0)
            }
          }}
        />
      ))}
      {active && (
        <g>
          <path d={model[part!].d} className="mimo-hit" onPointerDown={(e) => choose(e, part!)} />
          <path d={model[part!].d} className="mimo-outline" />
          {active.points.map(([x, y], i) => (
            <g key={i}>
              <circle
                cx={x}
                cy={y}
                r={Math.min(12 * pixel, handleRadius(active.points, i, pixel) * 2.3)}
                data-point={i}
                role="button"
                aria-label={part + ' point ' + (i + 1) + ' of ' + active.points.length}
                aria-pressed={selected === i}
                aria-describedby={help}
                tabIndex={0}
                onFocus={() => select(i)}
                onPointerDown={beginDrag}
                onKeyDown={(e) => pointKey(e, i)}
              />
              <circle cx={x} cy={y} r={handleRadius(active.points, i, pixel)} className="mimo-handle" />
            </g>
          ))}
        </g>
      )}
    </svg>
  )
}
