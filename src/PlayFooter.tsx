import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUpRight, Github } from 'lucide-react'
import { Character } from './Character'
import { preset } from './engine/geometry'
import { ink, SourceLink } from './identity'
import { label } from './state'
import type { Play } from './types'
import './play-footer.css'

export function Credit() {
  return (
    <span className="inspired">
      Inspired by{' '}
      <a href="https://github.com/joshkim456/visi" rel="noreferrer" target="_blank">
        <Github size={16} />
        Josh Kim’s Visi
        <ArrowUpRight size={14} />
      </a>
    </span>
  )
}

const keys = [
  { key: 'm', name: 'candy', rest: 'happy', reaction: 'love' },
  { key: 'i', name: 'mint', rest: 'idle', reaction: 'excited' },
  { key: 'm', name: 'aurora', rest: 'curious', reaction: 'dizzy' },
  { key: 'o', name: 'ember', rest: 'bored', reaction: 'surprised' },
  { key: '.', name: 'plum', rest: 'sleepy', reaction: 'wink' },
]

function Letter({ letter }: { letter: string }) {
  if (letter === 'm')
    return (
      <svg viewBox="0 0 302 207" aria-hidden="true" preserveAspectRatio="none">
        <path
          fill="currentColor"
          d="M0 207V5H64V34C74 12 96 0 122 0C151 0 171 12 180 36C192 12 216 0 243 0C281 0 302 27 302 73V207H236V93C236 71 226 60 209 60C193 60 184 72 184 93V207H118V93C118 71 109 60 92 60C76 60 66 72 66 93V207Z"
        />
      </svg>
    )
  if (letter === 'i') return <span className="letter-i" />
  if (letter === 'o')
    return (
      <span className="letter-o">
        <b />
        <b />
      </span>
    )
  return <span className="letter-dot" />
}
function PlayKey({ item, index, play }: { item: (typeof keys)[number]; index: number; play: Play }) {
  const [over, hover] = useState(false)
  const [beats, hit] = useState(0)
  const id = useRef(0)
  useEffect(() => () => clearTimeout(id.current), [])
  const active = over || beats > 0
  const name = item.name
  return (
    <button
      className={'word-key key-' + index + (active ? ' awake' : '')}
      style={ink(name)}
      data-hop={beats ? 1 + (beats % 2) : 0}
      aria-label={'Play with ' + label(name)}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') hover(true)
      }}
      onPointerLeave={() => hover(false)}
      onFocus={(e) => {
        if (e.currentTarget.matches(':focus-visible')) hover(true)
      }}
      onBlur={() => hover(false)}
      onClick={() => {
        clearTimeout(id.current)
        hit((n) => n + 1)
        play('expression', item.reaction)
        id.current = window.setTimeout(() => hit(0), 1400)
      }}
    >
      <span className="peek-window" aria-hidden="true">
        <span className="peeker">
          <Character
            headOnly
            config={{ ...preset(name), expression: active ? item.reaction : item.rest }}
            follow
            startTime={0.85 * index}
          />
        </span>
      </span>
      <span className="glyph" aria-hidden="true">
        <Letter letter={item.key} />
      </span>
    </button>
  )
}

export function PlayFooter({ play }: { play: Play }) {
  const holder = useRef<HTMLDivElement>(null)
  function gaze(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'touch' || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.81
    const y = (e.clientY - rect.top) / rect.height - 0.72
    holder.current?.style.setProperty('--eye-x', Math.tanh(x * 7) * 1.15 + 'cqw')
    holder.current?.style.setProperty('--eye-y', Math.tanh(y * 4) * 1.05 + 'cqw')
  }
  return (
    <footer className="play-footer wrap">
      <div
        className="farewell"
        aria-label="Play the Mimo wordmark"
        role="group"
        ref={holder}
        onPointerMove={gaze}
        onPointerLeave={() => {
          holder.current?.style.removeProperty('--eye-x')
          holder.current?.style.removeProperty('--eye-y')
        }}
      >
        <span className="footer-note">
          Tap the letters
          <svg
            viewBox="0 0 110 49"
            aria-hidden="true"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2.1"
            fill="none"
          >
            <path d="M106 2C78 34 34 10 5 43M7 28 4 44 21 43" />
          </svg>
        </span>
        {keys.map((item, index) => (
          <PlayKey item={item} key={item.name} index={index} play={play} />
        ))}
      </div>
      <div className="colophon">
        <Credit />
        <nav aria-label="Footer">
          <a href="#studio">Studio</a>
          <a href="#expressions">Expressions</a>
          <a href="#demo">AI demo</a>
          <a href="#docs">Docs</a>
        </nav>
        <SourceLink text="View on GitHub" />
      </div>
    </footer>
  )
}
