import { useState, type JSX, type CSSProperties } from 'react'
import { ArrowRight, Shuffle, ChevronDown } from 'lucide-react'
import { Character } from './Character'
import { Portrait } from './Portraits'
import { preset } from './engine/geometry'
import { label } from './state'
import { ink } from './identity'
import type { AppActions } from './types'
import './landing.css'
import { AssistantPreview } from './AssistantPreview'
import { ExpressionWall } from './ExpressionWall'

// Three wide silhouettes and four narrow ones. Shuffle within each group so
// that there is always room for broad shoulders, even on a small phone.
const first = ['plum', 'sunset', 'mint', 'candy', 'ocean', 'ember', 'aurora']
const moods: Record<string, string[]> = {
  plum: ['bored', 'sleepy', 'suspicious', 'confused', 'surprised'],
  sunset: ['love', 'happy', 'wink', 'shy', 'laughing'],
  mint: ['idle', 'curious', 'happy', 'proud', 'wink'],
  candy: ['happy', 'love', 'excited', 'laughing', 'celebrating'],
  ocean: ['surprised', 'dizzy', 'curious', 'thinking', 'happy'],
  ember: ['angry', 'confused', 'bored', 'scared', 'love'],
  aurora: ['curious', 'wink', 'funny', 'love', 'excited'],
}
const scales: Record<string, number> = {
  plum: 24.5,
  sunset: 29.5,
  mint: 27,
  candy: 33,
  ocean: 30.7,
  ember: 23,
  aurora: 30,
}
// Each hit target includes its silhouette and half the gap on either side.
const widths: Record<string, number> = {
  plum: 18.5,
  sunset: 11,
  mint: 16.7,
  candy: 13,
  ocean: 10.3,
  ember: 18.7,
  aurora: 11.8,
}
const angles = [-5, 5, -6, 3, -5, 4, -6]
function swap(cast: string[]) {
  const next = cast.slice()
  for (const slots of [
    [0, 2, 5],
    [1, 3, 4, 6],
  ]) {
    const offset = 1 + Math.floor(Math.random() * (slots.length - 1))
    slots.forEach((slot, i) => {
      next[slot] = cast[slots[(i + offset) % slots.length]]
    })
  }
  return next
}

const marks: Record<string, JSX.Element> = {
  plum: <path d="M12 38l9-3-5 11 10-3 M26 23l13-4-8 16 15-5 M41 8l16-5-9 17 14-4" />,
  sunset: <path d="M18 43C-9 24 11 12 17 26c9-13 20 0 1 17ZM41 22C27 1 44 2 44 10c12-6 12 8-3 12Z" />,
  mint: (
    <path d="M32 43c-1-11-5-15-14-17 10-3 13-6 14-20 3 13 6 18 15 19-9 3-12 7-15 18ZM54 47v-9m-5 5h10M10 13V5M6 9h8" />
  ),
  candy: <path d="M14 38 2 24m24 8L22 7m14 22 5-14" />,
  ocean: <path d="M17 13C20-1 45 1 41 17c-3 9-15 7-14 17M27 43v1" />,
  ember: <path d="m11 28 5-19 5 13 9-18m3 30 14-16-2 13 12-5" />,
  aurora: <path d="M17 39c3-7 4-11 4-17M30 43l14-19M42 48l17-6" />,
}
const reactionMarks: Record<string, string> = {
  confused: 'ocean',
  surprised: 'candy',
  love: 'sunset',
  scared: 'ember',
  sleepy: 'plum',
  celebrating: 'mint',
}
function Scribble({ name, mood }: { name: string; mood: string }) {
  return (
    <svg
      className={'marks mark-' + name}
      viewBox="0 0 66 52"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'ocean' ? 4 : 2.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {marks[reactionMarks[mood] ?? name]}
    </svg>
  )
}

function Opening({ config, change, play }: AppActions) {
  const [over, hover] = useState('')
  const [cast, arrange] = useState(first)
  const [round, shuffle] = useState(0)
  const [focus, setFocus] = useState('')
  function usePreset(n: string) {
    const { cat, dog, catColor, dogColor } = config
    change({ ...preset(n), cat, dog, catColor, dogColor })
    play('life')
    location.hash = 'studio'
  }
  return (
    <div className="opening">
      <section className="hero">
        <h1 aria-label="Every response deserves a reaction.">
          <span className="hero-line hero-first">
            <span className="hero-copy">Every response</span>
            <span className="headline-runner headline-dog" aria-hidden="true">
              <Portrait name="ocean" pet="dog" mood="happy" />
            </span>
          </span>
          <em className="hero-line hero-second">
            <span className="hero-copy">deserves a reaction.</span>
            <span className="headline-runner headline-cat" aria-hidden="true">
              <Portrait name="plum" pet="cat" mood="curious" />
            </span>
          </em>
        </h1>
        <p>Create animated characters for your apps, websites and AI assistants.</p>
        <div className="hero-buttons">
          <a className="btn primary start" href="#studio" onClick={() => play('life')}>
            Open Studio <ArrowRight />
          </a>
          <button
            className="btn shuffle"
            onClick={() => {
              arrange(swap)
              shuffle((r) => r + 1)
              play('surprise')
            }}
          >
            <Shuffle key={round} />
            Shuffle cast
          </button>
        </div>
      </section>
      <section aria-label="Meet the Mimos" className="cast">
        <div className="family" data-round={round % 2}>
          {cast.map((name, i) => {
            const active = (over || focus) === name
            const pose = moods[name][active ? 4 : round % 4]
            const style = {
              ...ink(name),
              '--offset': cast.slice(0, i).reduce((sum, n) => sum + widths[n], 0) + '%',
              '--length': widths[name] + '%',
              '--size': scales[name],
              '--angle': angles[i] + 'deg',
              '--delay': Math.abs(3 - i) * 48 + 'ms',
            } as CSSProperties
            return (
              <button
                key={name}
                className={'family-member pos-' + i + ' actor-' + name + (active ? ' reacting' : '')}
                style={style}
                aria-label={'Edit ' + label(name) + ' in Studio'}
                onPointerEnter={(e) => {
                  if (e.pointerType !== 'touch') hover(name)
                }}
                onPointerLeave={() => hover('')}
                onFocus={(e) => {
                  if (e.currentTarget.matches(':focus-visible')) setFocus(name)
                }}
                onBlur={() => setFocus('')}
                onClick={() => usePreset(name)}
              >
                <span className="stand">
                  <span className="member-canvas">
                    <span className="aura" />
                    <Character
                      config={{ ...preset(name), expression: pose }}
                      startTime={first.indexOf(name) * 0.64}
                      follow
                    />
                    <Scribble name={name} mood={pose} />
                  </span>
                </span>
                <span className="member-name">
                  {label(name)}
                  <svg viewBox="0 0 100 12" fill="none" aria-hidden="true">
                    <path
                      d="M2 10 Q38 0 98 4"
                      stroke="currentColor"
                      strokeWidth="2.8"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </button>
            )
          })}
        </div>
      </section>
      <a className="wall-jump" href="#mood-wall" aria-label="Explore the expression wall">
        <ChevronDown />
      </a>
    </div>
  )
}

export function Landing(props: AppActions) {
  return (
    <main className="landing">
      <Opening {...props} />
      <ExpressionWall play={props.play} />
      <AssistantPreview play={props.play} notify={props.notify} />
    </main>
  )
}
