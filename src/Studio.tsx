import { memo, useEffect, useState, useRef, useCallback, useMemo } from 'react'
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CodeXml,
  Download,
  Maximize2,
  MousePointer2,
  Pause,
  Play,
  Redo2,
  RotateCcw,
  Sparkles,
  Undo2,
  X,
} from 'lucide-react'
import { Character } from './Character'
import { PortraitRail, Autograph } from './Portraits'
import { PresetPicker } from './PresetPicker'
import { Controls } from './Controls'
import { ShapeEditor } from './ShapeEditor'
import { EXPRESSIONS } from './engine/render'
import { PALETTES, DEFAULTS, preset } from './engine/geometry'
import type { Config, Part, AppActions } from './types'
import { label, scrollToTop } from './state'
import { copyExpression, downloadPNG } from './export'
import './studio.css'

type Props = AppActions & { undo: () => void; redo: () => void; canUndo: boolean; canRedo: boolean }
const assistant = [
  'idle',
  'listening',
  'thinking',
  'speaking',
  'success',
  'error',
  'processing',
  'curious',
  'sleepy',
]

function MoodMenu({ name, select }: { name: string; select: (m: string) => void }) {
  return (
    <label className="mood-menu">
      <span className="status" />
      {label(name)}
      <ChevronDown size={15} />
      <select aria-label="Current expression" value={name} onChange={(e) => select(e.target.value)}>
        {EXPRESSIONS.map((m) => (
          <option key={m} value={m}>
            {label(m)}
          </option>
        ))}
      </select>
    </label>
  )
}

function Theatre({
  config,
  close,
  choose,
  cycle,
}: {
  config: Config
  close: () => void
  choose: (name: string) => void
  cycle: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [auto, setAuto] = useState(cycle && !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [paused, setPaused] = useState(false)
  const [name, setName] = useState(auto && config.expression === 'idle' ? 'happy' : config.expression)
  const manual = (m: string) => {
    setAuto(false)
    setName(m)
    choose(m)
  }
  const step = (n: number) =>
    manual(EXPRESSIONS[(EXPRESSIONS.indexOf(name) + n + EXPRESSIONS.length) % EXPRESSIONS.length])
  const next = useCallback(
    (n: number) =>
      setName(EXPRESSIONS[(EXPRESSIONS.indexOf(name) + n + EXPRESSIONS.length) % EXPRESSIONS.length]),
    [name],
  )
  useEffect(() => {
    const dialog = ref.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialog.showModal()
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  useEffect(() => {
    if (auto && !paused) {
      const id = window.setTimeout(() => next(1), 3400)
      return () => clearTimeout(id)
    }
  }, [next, auto, paused])
  return (
    <dialog
      ref={ref}
      className="theatre"
      data-bring-to-life={cycle || undefined}
      aria-label="Mimo preview"
      onCancel={close}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).tagName === 'SELECT') return
        if (e.key === 'ArrowRight') step(1)
        if (e.key === 'ArrowLeft') step(-1)
      }}
    >
      <div className="theatre-top">
        <MoodMenu name={name} select={manual} />
        <button className="icon-btn" aria-label="Close preview" onClick={close}>
          <X />
        </button>
      </div>
      <div className="theatre-canvas">
        <Character
          config={{ ...config, expression: name }}
          paused={paused}
          follow
          label={'Mimo feeling ' + name}
        />
      </div>
      <div className="theatre-controls">
        <button className="icon-btn" aria-label="Previous expression" onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <button
          className="btn primary"
          aria-label={(paused ? 'Resume animation' : 'Pause animation') + ' · ' + label(name)}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play /> : <Pause />}
          {label(name)}
        </button>
        <button className="icon-btn" aria-label="Next expression" onClick={() => step(1)}>
          <ChevronRight />
        </button>
      </div>
      <label className="auto-cycle">
        <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
        Cycle expressions
      </label>
    </dialog>
  )
}

const ExpressionCard = memo(function ExpressionCard({
  name,
  config,
  apply,
  copy,
}: {
  name: string
  config: Config
  apply: (name: string) => void
  copy: (name: string) => Promise<boolean>
}) {
  const [hover, setHover] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (copied) {
      const id = setTimeout(() => setCopied(false), 1800)
      return () => clearTimeout(id)
    }
  }, [copied])
  const custom = useMemo(() => ({ ...config, expression: name }), [config, name])
  return (
    <div
      className={'expression-card panel' + (config.expression === name ? ' selected' : '')}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
    >
      <button
        className="apply-expression"
        aria-label={'Apply ' + name}
        aria-pressed={name === config.expression}
        onClick={() => apply(name)}
      >
        <span className="tile-preview">
          <Character config={custom} preview zoom={1.04} active={hover} />
        </span>
        <span>{label(name)}</span>
      </button>
      <button
        className="copy-expression"
        aria-label={(copied ? 'Copied ' : 'Copy code for ') + name}
        title="Copy standalone HTML"
        onClick={async () => setCopied(await copy(name))}
      >
        {copied ? <Check /> : <CodeXml />}
        <span>{copied ? 'Copied' : 'Copy code'}</span>
      </button>
    </div>
  )
})

function Gallery({
  config,
  choose,
  play,
  notify,
}: Pick<Props, 'config' | 'play' | 'notify'> & { choose: (name: string) => void }) {
  const [filter, setFilter] = useState('All')
  const names =
    filter === 'All'
      ? EXPRESSIONS
      : filter === 'Assistant'
        ? assistant
        : EXPRESSIONS.filter((m) => !assistant.includes(m))
  const copy = useCallback(
    async (name: string) => {
      try {
        await copyExpression({ ...config, expression: name })
        notify(label(name) + ' HTML copied')
        play('export')
        return true
      } catch {
        notify('Clipboard blocked. Download HTML from Export character.')
        return false
      }
    },
    [config, notify, play],
  )
  const apply = useCallback(
    (name: string) => {
      choose(name)
      if (location.hash === '#expressions') location.hash = 'studio'
      else scrollToTop()
    },
    [choose],
  )
  return (
    <section className="gallery" id="expressions" aria-labelledby="gallery-title">
      <div className="gallery-top">
        <h2 id="gallery-title">
          Expressions <span>{names.length}</span>
        </h2>
        <div className="segmented" role="group" aria-label="Filter expressions">
          {['All', 'Emotions', 'Assistant'].map((n) => (
            <button key={n} aria-pressed={n === filter} onClick={() => setFilter(n)}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="tiles">
        {names.map((name) => (
          <ExpressionCard key={name} {...{ name, config, apply, copy }} />
        ))}
      </div>
      <button
        className="btn back-top"
        onClick={() => {
          location.hash = 'studio'
          scrollToTop()
        }}
      >
        <ArrowUp />
        Back to Studio
      </button>
    </section>
  )
}

export function Studio(props: Props) {
  const { config, change, canUndo, canRedo, undo, redo, notify, play } = props
  const [part, edit] = useState<Part | null>(null)
  const [theatre, show] = useState<'preview' | 'cycle' | null>(null)
  const [saving, save] = useState(false)
  const choose = useCallback(
    (name: string) => {
      edit(null)
      change({ expression: name })
      play('expression', name)
    },
    [change, play],
  )
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (document.querySelector('dialog[open]') || (e.target as Element).matches('input,select,textarea'))
        return
      if (e.key === 'Escape') edit(null)
      if ((e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault()
        if (e.shiftKey || e.key.toLowerCase() === 'y') redo()
        else undo()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [redo, undo])
  const lastPreset = useRef('')
  function surprise(name?: string) {
    const choices = PALETTES.filter((p) => p !== config.palette && p !== lastPreset.current)
    const selected = name ?? choices[Math.floor(Math.random() * choices.length)]
    lastPreset.current = selected
    const { dog, cat, dogColor, catColor, frost, flow, glow, gradientSpeed, speed, breathing } = config
    edit(null)
    change({
      ...preset(selected),
      dog,
      cat,
      dogColor,
      catColor,
      frost,
      flow,
      glow,
      gradientSpeed,
      speed,
      breathing,
    })
    play('surprise')
    notify('Meet ' + label(selected))
  }
  function resetShapes() {
    const head = {
      head: 'round',
      headPoints: null,
      headX: 0,
      headY: 0,
      headSize: 1,
      eyeSpacing: 1,
      eyeSize: 1,
    }
    const body = { body: 'soft', bodyPoints: null, bodyHeight: 1, bodyWidth: 1 }
    change(part === 'head' ? head : part === 'body' ? body : { ...head, ...body })
    play('shape')
    notify(part ? label(part) + ' reset' : 'Shapes reset')
  }
  async function png() {
    save(true)
    try {
      await downloadPNG(config)
      play('export')
      notify('Transparent PNG exported')
    } catch {
      notify('PNG export failed. Please try again.')
    } finally {
      save(false)
    }
  }
  return (
    <main className="wrap studio">
      <h1 className="sr-only">Mimo Studio</h1>
      <div className="workspace">
        <section className="artboard" aria-label="Character canvas">
          <div className="stage" data-editing={!!part || undefined}>
            <Character
              config={config}
              label={'Mimo with a ' + config.expression + ' expression'}
              editor
              editing={!!part}
              follow
              paused={!!theatre}
            />
            <ShapeEditor
              config={config}
              part={part}
              onPart={(p) => {
                edit(p)
                if (p) play('shape')
              }}
              onChange={change}
              onDragSound={() => play('drag')}
            />
            {!part && <Autograph config={config} />}
            <div className="stage-tools">
              {part ? (
                <span className="edit-label">Editing {part}</span>
              ) : (
                <MoodMenu name={config.expression} select={choose} />
              )}
              <div className="tools">
                <button
                  className="icon-btn"
                  aria-label="Undo"
                  disabled={!canUndo}
                  data-tip="Undo · ⌘ Z"
                  onClick={undo}
                >
                  <Undo2 />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Redo"
                  disabled={!canRedo}
                  data-tip="Redo · ⇧ ⌘ Z"
                  onClick={redo}
                >
                  <Redo2 />
                </button>
                <i />
                <button
                  className="icon-btn"
                  aria-label="Expand preview"
                  data-tip="Expand preview"
                  onClick={() => show('preview')}
                >
                  <Maximize2 />
                </button>
              </div>
            </div>
            <div className="hint">
              {part ? (
                <>
                  <span className="long-tip">Drag points · Double-click to add · Delete to remove</span>
                  <span className="short-tip">Drag points · Double-tap to add or remove</span>
                </>
              ) : (
                <>
                  <MousePointer2 size={15} />
                  <span>
                    <span className="mouse-intent">Click</span>
                    <span className="touch-intent">Tap</span> the{' '}
                    <button onClick={() => edit('head')}>head</button> or{' '}
                    <button onClick={() => edit('body')}>body</button> to reshape
                  </span>
                </>
              )}
            </div>
          </div>
          {!part && <PortraitRail config={config} choose={surprise} />}
          <div className="actions">
            <button
              className="btn quiet reset-shapes"
              onClick={resetShapes}
              data-tip={'Reset ' + (part || 'shapes')}
              aria-label={'Reset ' + (part || 'shapes')}
            >
              <RotateCcw />
              <span>Reset {part || 'shapes'}</span>
            </button>
            <button
              className="btn quiet export-png"
              data-tip="Export PNG"
              aria-label="Export PNG"
              disabled={saving}
              onClick={png}
            >
              <Download />
              <span>{saving ? 'Saving…' : 'Export PNG'}</span>
            </button>
            <i className="spacer" />
            <PresetPicker onChoose={surprise} />
            <button
              className="btn primary life"
              onClick={() => {
                if (part) edit(null)
                else show('cycle')
                play('life')
              }}
            >
              {part ? (
                <>
                  <Check />
                  Done
                </>
              ) : (
                <>
                  <Sparkles />
                  Bring to life
                </>
              )}
            </button>
          </div>
        </section>
        <Controls
          config={config}
          play={play}
          change={(patch, group) => {
            if ('head' in patch || 'body' in patch) edit(null)
            change(patch, group)
          }}
          reset={() => {
            edit(null)
            change({ ...DEFAULTS })
            play('reset')
            notify('Character reset')
          }}
        />
      </div>
      <Gallery config={config} play={play} notify={notify} choose={choose} />
      {theatre && (
        <Theatre config={config} close={() => show(null)} cycle={theatre === 'cycle'} choose={choose} />
      )}
    </main>
  )
}
