import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from 'react'
import { ArrowUpRight, Pause, Play as Resume } from 'lucide-react'
import { geometry, PALETTES, preset } from './engine/geometry'
import { EXPRESSIONS, blendPose, eyes, pose } from './engine/motion'
import { material, tint } from './engine/material'
import { ink } from './identity'
import { label } from './state'
import type { Play } from './types'
import './wall.css'

function sizeFor(width: number) {
  if (width < 540) return { columns: 6, rows: 11, gap: 6 }
  if (width < 760) return { columns: 8, rows: 9, gap: 6 }
  if (width < 1024) return { columns: 10, rows: 9, gap: 6 }
  if (width < 1280) return { columns: 12, rows: 9, gap: 6 }
  if (width < 1660) return { columns: 16, rows: 9, gap: 8 }
  return { columns: 18, rows: 9, gap: 8 }
}
type Layout = ReturnType<typeof sizeFor>
function distribute({ columns, rows, gap }: Layout) {
  const tiles: { col: number; row: number; kind: string; mood: string; seed: number }[] = []
  const grid = new Map<number, string>()
  let seed = 492
  const random = () => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++) {
      if (Math.abs(row - (rows - 1) / 2) <= 1 && Math.abs(col - (columns - 1) / 2) < gap / 2) continue
      const i = tiles.length
      const slot = row * columns + col
      const choices = PALETTES.filter(
        (k) => ![1, 2, columns, columns - 1, columns + 1].some((n) => grid.get(slot - n) === k),
      )
      const kind = choices[Math.floor(random() * choices.length)]
      grid.set(slot, kind)
      tiles.push({
        col,
        row,
        kind,
        mood: EXPRESSIONS[(i * 11 + 10) % EXPRESSIONS.length],
        seed: ((i + 1) * 1.618) % 1,
      })
    }
  return tiles
}
type Tile = ReturnType<typeof distribute>[number]

// Only the eyes, gaze and poses need to be redrawn. Cache a high resolution
// material and contour once for each of the seven heads.
function makeHead(name: string) {
  const config = preset(name)
  const { head, face, body } = geometry(config)
  const image = document.createElement('canvas')
  image.width = image.height = 256
  const ctx = image.getContext('2d')!
  const width = Math.max(body.width, head.width)
  const span = Math.max(head.width, head.height) * 1.06
  const scale = image.width / span
  ctx.setTransform(scale, 0, 0, scale, 128 - scale * head.cx, 128 - scale * head.cy)
  tint(
    ctx,
    head.path,
    { left: 300 - width / 2, top: head.top, width, height: body.bottom - head.top },
    material(config, 0.4, null, null),
    0,
    head,
  )
  return { image, span, head, face: { ...face, size: face.size * (name === 'ocean' ? 1.08 : 1.32) } }
}
type Head = ReturnType<typeof makeHead>
type Wave = { from: Tile; start: number }
const clamp = (v: number) => Math.max(0, Math.min(1, v))
const smooth = (n: number) => n * n * (3 - 2 * n)

function paintTile(
  ctx: CanvasRenderingContext2D,
  tile: Tile,
  head: Head,
  size: number,
  clock: number,
  wave: Wave | null,
  hot: boolean,
  pointer: { x: number; y: number },
  still: boolean,
) {
  const { col, row, seed, mood } = tile
  const t = clock + seed * 7
  const now = still ? 0 : t
  const base = pose(mood, now, 1, null, tile.kind === 'mint')
  const age = wave ? clock - wave.start - Math.hypot(col - wave.from.col, row - wave.from.row) * 0.092 : -1
  const mix = still ? Number(wave !== null) : smooth(clamp(age / 0.2) * clamp((1.6 - age) / 0.42))
  const state = mix && wave ? blendPose(base, pose(wave.from.mood, now), mix) : base
  const jump = still ? 0 : Math.sin(Math.PI * clamp(age / 0.54))
  const x = col + 0.5,
    y = row + 0.5
  const dx = pointer.x - x,
    dy = pointer.y - y
  const reach = Math.max(1, Math.hypot(dx, dy))
  const zoom = hot ? 1.17 : 1
  const float = still ? 0 : Math.sin(2.1 * t) * 0.03
  const extent = size * (0.61 + seed * 0.105) * zoom * (1 + jump * 0.14) * state.scale
  ctx.save()
  ctx.translate(x * size, (y - float - jump * 0.072) * size - state.lift * 0.05)
  ctx.rotate((seed - 0.5) * 0.33 + state.angle + (hot ? 0.12 : 0))
  ctx.scale(extent / head.span, extent / head.span)
  ctx.drawImage(head.image, -head.span / 2, -head.span / 2, head.span, head.span)
  ctx.translate(-head.head.cx, -head.head.cy)
  ctx.clip(head.head.path)
  const look = still || pointer.x < 0 ? { x: 0, y: 0 } : { x: dx / reach, y: dy / reach }
  eyes(ctx, head.face, state, look, 0.55, now)
  ctx.restore()
}

function useWall(tiles: Tile[], columns: number, paused: boolean, reduced: boolean) {
  const ref = useRef<HTMLCanvasElement>(null)
  const clock = useRef(0)
  const wave = useRef<Wave | null>(null)
  const active = useRef(-1)
  const pointer = useRef({ x: -1, y: -1 })
  const refresh = useRef(() => {})
  useLayoutEffect(() => {
    const canvas = ref.current!
    const context = canvas.getContext('2d')!
    const faces = new Map<string, Head>()
    let running = false,
      frame = 0,
      last = 0
    const still = paused || reduced
    function paint() {
      if (!running) return
      const step = canvas.width / columns
      context.clearRect(0, 0, canvas.width, canvas.height)
      tiles.forEach((tile, i) => {
        if (!faces.has(tile.kind)) faces.set(tile.kind, makeHead(tile.kind))
        paintTile(
          context,
          tile,
          faces.get(tile.kind)!,
          step,
          clock.current,
          wave.current,
          active.current === i,
          pointer.current,
          still,
        )
      })
    }
    function tick(now: number) {
      if (!running || still) return
      if (!last || now - last >= 31) {
        if (last) clock.current += Math.min(0.08, (now - last) / 1000)
        last = now
        if (wave.current && clock.current - wave.current.start > 4) wave.current = null
        paint()
      }
      frame = requestAnimationFrame(tick)
    }
    function size() {
      if (!running) return
      const ratio = Math.min(devicePixelRatio || 1, 2)
      canvas.width = Math.round(canvas.clientWidth * ratio)
      canvas.height = Math.round(canvas.clientHeight * ratio)
      paint()
    }
    let visible = false
    function sync() {
      running = visible && !document.hidden
      cancelAnimationFrame(frame)
      last = 0
      if (!running) return
      size()
      if (!still) frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(canvas)
    const resize = new ResizeObserver(size)
    resize.observe(canvas)
    document.addEventListener('visibilitychange', sync)
    refresh.current = paint
    return () => {
      observer.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(frame)
      refresh.current = () => {}
    }
  }, [columns, tiles, paused, reduced])
  return {
    ref,
    pointer,
    hover: (i: number) => {
      active.current = i
      refresh.current()
    },
    trigger: (from: Tile | null) => {
      wave.current = from ? { from, start: clock.current } : null
      refresh.current()
    },
  }
}

export function ExpressionWall({ play }: { play: Play }) {
  const [layout, resize] = useState(() => sizeFor(window.innerWidth))
  const [paused, pause] = useState(false)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [selection, select] = useState<Tile | null>(null)
  const [cursor, move] = useState(0)
  const { columns, rows, gap } = layout
  const tiles = useMemo(() => distribute(layout), [layout])
  const scene = useWall(tiles, columns, paused, reduced)
  const release = useRef(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const change = () => setReduced(motion.matches)
    const adapt = () => {
      const next = sizeFor(innerWidth)
      if (columns !== next.columns) {
        resize(next)
        move(0)
      }
    }
    motion.addEventListener('change', change)
    window.addEventListener('resize', adapt)
    return () => {
      window.removeEventListener('resize', adapt)
      motion.removeEventListener('change', change)
    }
  }, [columns])
  useEffect(() => () => clearTimeout(release.current), [])
  function activate(tile: Tile) {
    clearTimeout(release.current)
    select(tile)
    play('expression', tile.mood)
    scene.trigger(tile)
    release.current = window.setTimeout(() => {
      select(null)
      scene.trigger(null)
    }, 3550)
  }
  function navigate(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const { row, col } = tiles[i]
    let next = i
    const delta = e.key === 'ArrowUp' ? -1 : 1
    switch (e.key) {
      case 'ArrowRight':
        next = (i + 1) % tiles.length
        break
      case 'ArrowLeft':
        next = (i + tiles.length - 1) % tiles.length
        break
      case 'ArrowUp':
      case 'ArrowDown':
        for (let steps = 1; steps <= rows; steps++) {
          next = tiles.findIndex((t) => t.col === col && t.row === (rows + row + steps * delta) % rows)
          if (next >= 0) break
        }
        break
      default:
        return
    }
    e.preventDefault()
    box.current?.querySelectorAll<HTMLButtonElement>('.wall-face')[next]?.focus()
  }
  const style = {
    '--cols': columns,
    '--rows': rows,
    '--gap': gap,
    ...ink(selection?.kind ?? 'candy'),
  } as CSSProperties
  return (
    <section className="mood-wall" id="mood-wall" aria-labelledby="wall-title">
      <div
        className="wall-board"
        style={style}
        ref={box}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          scene.pointer.current = {
            x: ((e.clientX - rect.x) / rect.width) * columns,
            y: ((e.clientY - rect.y) / rect.height) * rows,
          }
        }}
        onPointerLeave={() => {
          scene.pointer.current = { x: -1, y: -1 }
          scene.hover(-1)
        }}
      >
        <canvas aria-hidden="true" ref={scene.ref} />
        <div className="wall-caption" aria-live="polite">
          <h2 id="wall-title">
            Catch a <em className="editorial">feeling.</em>
          </h2>
          <p>
            {selection ? (
              <span className="wall-response">
                {label(selection.kind)} shared <strong>{label(selection.mood)}</strong> with the wall.
              </span>
            ) : (
              'Pick a face and watch its mood spread.'
            )}
          </p>
          <div className="wall-links">
            <a href="#expressions" className="btn">
              All {EXPRESSIONS.length} expressions <ArrowUpRight />
            </a>
            {!reduced && (
              <button
                className="icon-btn"
                aria-label={paused ? 'Resume wall' : 'Pause wall'}
                onClick={() => {
                  pause(!paused)
                  scene.trigger(null)
                  select(null)
                }}
              >
                {paused ? <Resume /> : <Pause />}
              </button>
            )}
          </div>
        </div>
        <div
          className="wall-keys"
          role="group"
          aria-label="Expression wall. Use arrow keys to move between faces and Enter to send a wave."
        >
          {tiles.map((tile, i) => (
            <button
              key={i}
              className="wall-face"
              style={{ gridRow: tile.row + 1, gridColumn: tile.col + 1 }}
              data-mood={label(tile.mood)}
              data-edge={tile.col === 0 ? 'left' : tile.col === columns - 1 ? 'right' : undefined}
              aria-label={label(tile.kind) + ', ' + tile.mood}
              tabIndex={cursor === i ? 0 : -1}
              onKeyDown={(e) => navigate(e, i)}
              onFocus={() => {
                move(i)
                scene.hover(i)
              }}
              onBlur={() => scene.hover(-1)}
              onPointerEnter={(e) => {
                if (e.pointerType !== 'touch') scene.hover(i)
              }}
              onPointerLeave={() => scene.hover(-1)}
              onClick={() => activate(tile)}
            />
          ))}
        </div>
      </div>
    </section>
  )
}
