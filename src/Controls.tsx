import { useRef, type CSSProperties, type ReactNode } from 'react'
import { AudioLines, Ban, ChevronDown, MoveDiagonal2, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { HEADS, BODIES, DEFAULTS, PALETTES } from './engine/geometry'
import { Portrait } from './Portraits'
import { label } from './state'
import type { Config, Change, Play } from './types'

const tones: Record<string, string> = {
  mint: 'radial-gradient(ellipse at 70% 12%, #baf282, #45d6a0 44%, #07838a 95%)',
  candy: 'radial-gradient(ellipse at 18% 20%,#ef35dc,#ff718c 39%,#ffc127 66%,#c9f328 92%)',
  ember: 'radial-gradient(ellipse at 26% 15%,#9f143b,#ff3717 52%,#ffb127 97%)',
  ocean: 'radial-gradient(ellipse at 78% 25%,#47e3ff,#139aef 46%,#5146d6 92%)',
  sunset: 'radial-gradient(ellipse at 18% 10%,#843bdc,#f3428d 43%,#ff8427 72%,#ffce32 98%)',
  aurora: 'radial-gradient(ellipse at 12% 13%,#9743e6,#389cfa 41%,#28e2d3 65%,#b9f63d 90%)',
  plum: 'radial-gradient(ellipse at 68% 104%,#feb4ca,#ab5acb 45%,#462486 95%)',
}
export function Swatch({ name }: { name: string }) {
  return <i className="swatch" style={{ background: tones[name] }} />
}
export function Palettes({ value, select }: { value: string; select: (v: string) => void }) {
  return (
    <div className="palette-list" role="group" aria-label="Color atmosphere">
      {PALETTES.map((name) => (
        <button
          key={name}
          className="palette"
          aria-label={label(name)}
          aria-pressed={value === name}
          onClick={() => select(name)}
          data-tip={label(name)}
        >
          <Swatch name={name} />
        </button>
      ))}
    </div>
  )
}

const shapes: Record<string, string> = {
  round: 'M12 2a9.7 10 0 1 0 0 20 9.7 10 0 1 0 0-20',
  capsule: 'M5 9a7 7 0 1 1 14 0v6a7 7 0 1 1-14 0Z',
  drop: 'M12 1C8 1 3.3 11 3.3 14.5c0 11 17.4 11 17.4 0C20.7 11 16 1 12 1Z',
  squircle: 'M12 2Q2 2 2 12Q2 22 12 22Q22 22 22 12Q22 2 12 2Z',
  tilted: 'M2 10C4 0 24 5 22 16C20 25 0 20 2 10Z',
  spiked: 'M2 11Q2 5 4 2L8 5L12 1L16 5L20 2Q22 5 22 11C22 19 19 22 12 22S2 19 2 11Z',
  arch: 'M12 2C18 2 22 14 22 18Q22 21 18 21H6Q2 21 2 18C2 14 6 2 12 2Z',
  soft: 'M2 22C2 10 3 3 12 3S22 10 22 22Z',
  wide: 'M.5 22V10Q.5 6 6 6L12 5L18 6Q23.5 6 23.5 10V22Z',
  slim: 'M5 22Q6 2 12 2Q18 2 19 22Z',
}
export function Shape({ name }: { name: string }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d={shapes[name]} />
    </svg>
  )
}
function FriendIcon({ name, config }: { name: string; config: Config }) {
  if (name === 'none') return <Ban size={22} />
  const color = (value: string) => (value === 'match' ? config.palette : value)
  return (
    <span className="companions">
      {name !== 'cat' && <Portrait name={color(config.dogColor)} pet="dog" />}
      {name !== 'dog' && <Portrait name={color(config.catColor)} pet="cat" />}
    </span>
  )
}
export function PetPicker({ config, change, play }: Pick<Props, 'config' | 'change' | 'play'>) {
  const { dog, cat } = config
  const current = dog ? (cat ? 'both' : 'dog') : cat ? 'cat' : 'none'
  return (
    <>
      <div className="choices pets" role="group" aria-label="Companions">
        {['none', 'dog', 'cat', 'both'].map((name) => (
          <button
            key={name}
            aria-pressed={current === name}
            onClick={() => {
              change({ dog: name === 'both' || name === 'dog', cat: name === 'both' || name === 'cat' })
              play('pet')
            }}
          >
            <FriendIcon name={name} config={config} />
            {label(name)}
          </button>
        ))}
      </div>
      {(dog || cat) && (
        <div className="pet-colors">
          {(['dog', 'cat'] as const)
            .filter((p) => config[p])
            .map((p) => {
              const key = p === 'dog' ? 'dogColor' : 'catColor'
              return (
                <label className="pet-color" key={p}>
                  {label(p)} color
                  <span className="color-select">
                    <Swatch name={config[key] === 'match' ? config.palette : config[key]} />
                    <select
                      aria-label={label(p) + ' color'}
                      value={config[key]}
                      onChange={(e) => {
                        change({ [key]: e.target.value })
                        play('color')
                      }}
                    >
                      <option value="match">Match Mimo</option>
                      {PALETTES.map((pal) => (
                        <option key={pal} value={pal}>
                          {label(pal)}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={15} />
                  </span>
                </label>
              )
            })}
        </div>
      )}
    </>
  )
}

function Heading({ children, detail }: { children: ReactNode; detail?: string }) {
  return (
    <h3>
      {children}
      {detail && <span>{label(detail)}</span>}
    </h3>
  )
}
const material = [
  ['frost', 'Frost', 0, 1],
  ['glow', 'Glow', 0, 1],
  ['flow', 'Color flow', 0, 1],
  ['gradientSpeed', 'Gradient speed', 0, 2, '×'],
] as const
const sizes = [
  ['headSize', 'Head size', 0.65, 1.35],
  ['headX', 'Head horizontal', -35, 35, 'px'],
  ['headY', 'Head vertical', -25, 25, 'px'],
  ['bodyWidth', 'Body width', 0.65, 1.35],
  ['bodyHeight', 'Body height', 0.65, 1.35],
  ['eyeSize', 'Eye size', 0.5, 1.6],
  ['eyeSpacing', 'Eye spacing', 0.65, 1.35],
] as const
const motion = [
  ['speed', 'Animation speed', 0.1, 2, '×'],
  ['breathing', 'Breathing', 0, 2],
] as const
type SliderDef = (typeof material)[number] | (typeof sizes)[number] | (typeof motion)[number]
export function Sliders({
  items,
  config,
  change,
  play,
}: Pick<Props, 'config' | 'change' | 'play'> & { items: readonly SliderDef[] }) {
  const group = useRef('')
  return (
    <div className="sliders">
      {items.map(([key, title, min, max, unit]) => {
        const v = config[key]
        const display =
          unit === 'px' ? v + ' px' : unit === '×' ? v.toFixed(2) + '×' : Math.round(v * 100) + '%'
        return (
          <label key={key}>
            {title}
            <output>{display}</output>
            <input
              type="range"
              aria-label={title}
              min={min}
              max={max}
              step={unit === 'px' ? 1 : 0.01}
              value={v}
              aria-valuetext={display}
              style={{ '--value': ((v - min) * 100) / (max - min) + '%' } as CSSProperties}
              onPointerDown={() => {
                group.current = key + performance.now()
              }}
              onPointerUp={() => {
                group.current = ''
              }}
              onBlur={() => {
                group.current = ''
              }}
              onChange={(e) => {
                const n = +e.currentTarget.value
                change({ [key]: n }, group.current)
                play('slide', (n - min) / (max - min))
              }}
            />
          </label>
        )
      })}
    </div>
  )
}

type Props = { config: Config; change: Change; play: Play; reset: () => void }
export function Controls({ config, change, play, reset }: Props) {
  const { head, headPoints, body, bodyPoints, palette } = config
  const controls = { config, change, play }
  return (
    <aside aria-label="Customize character" className="settings panel">
      <h2 className="sr-only">Customize character</h2>
      <section>
        <Heading detail={headPoints ? 'custom' : head}>Head shape</Heading>
        <div className="choices heads" role="group" aria-label="Head shape">
          {HEADS.map((h) => (
            <button
              key={h}
              aria-label={label(h)}
              data-tip={label(h)}
              aria-pressed={!headPoints && head === h}
              onClick={() => {
                change({ head: h, headPoints: null })
                play('shape')
              }}
            >
              <Shape name={h} />
            </button>
          ))}
        </div>
      </section>
      <section>
        <Heading detail={bodyPoints ? 'custom' : undefined}>Body shape</Heading>
        <div className="choices bodies" role="group" aria-label="Body shape">
          {BODIES.map((b) => (
            <button
              key={b}
              aria-pressed={!bodyPoints && body === b}
              onClick={() => {
                change({ body: b, bodyPoints: null })
                play('shape')
              }}
            >
              <Shape name={b} />
              {label(b)}
            </button>
          ))}
        </div>
      </section>
      <section>
        <Heading detail={palette}>Color palette</Heading>
        <Palettes
          value={palette}
          select={(name) => {
            change({ palette: name })
            play('color')
          }}
        />
      </section>
      <section>
        <Heading>Companions</Heading>
        <PetPicker {...controls} />
      </section>
      {(
        [
          ['Material', SlidersHorizontal, material],
          ['Proportions', MoveDiagonal2, sizes],
          ['Motion', AudioLines, motion],
        ] as const
      ).map(([title, Icon, items]) => (
        <details
          key={title}
          onToggle={(e) => {
            const el = e.currentTarget
            if (el.open) {
              const sidebar = el.parentElement!
              sidebar.scrollTo({
                top: sidebar.scrollTop + el.getBoundingClientRect().top - sidebar.getBoundingClientRect().top,
                behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
              })
            }
          }}
        >
          <summary>
            <Icon size={17} />
            {title}
            <ChevronDown size={16} />
          </summary>
          <Sliders {...controls} items={items} />
          <button
            className="reset-link"
            onClick={() => {
              change(Object.fromEntries(items.map(([k]) => [k, DEFAULTS[k]])))
              play('reset')
            }}
          >
            <RotateCcw size={14} />
            Reset {title.toLowerCase()}
          </button>
        </details>
      ))}
      <div className="reset-section">
        <button className="btn" onClick={reset}>
          <RotateCcw />
          Reset character
        </button>
      </div>
    </aside>
  )
}
