import { useEffect, useRef, useState } from 'react'
import { ChevronDown, Dice5, X } from 'lucide-react'
import { PALETTES, preset } from './engine/geometry'
import { Character } from './Character'
import { label } from './state'

export function PresetPicker({ onChoose }: { onChoose: (name?: string) => void }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  function close() {
    setOpen(false)
    toggle.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
    function dismiss(event: Event) {
      if (!container.current?.contains(event.target as Node)) setOpen(false)
    }
    list.current?.querySelector('button')?.focus({ preventScroll: true })
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
    }
  }, [open])
  return (
    <div
      className="preset-control"
      ref={container}
      onKeyDown={(e) => {
        if (open && e.key === 'Escape') {
          e.stopPropagation()
          close()
        }
      }}
    >
      <button
        className="btn surprise"
        onClick={() => {
          setOpen(false)
          onChoose()
        }}
      >
        <Dice5 />
        Surprise me
      </button>
      <button
        ref={toggle}
        className="btn presets-toggle"
        aria-label="Choose a signature character"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        data-tip="Signature characters"
      >
        <ChevronDown />
      </button>
      {open && (
        <section className="panel preset-options" aria-label="Signature characters">
          <div className="preset-header">
            <h2>Signature characters</h2>
            <button aria-label="Close presets" className="icon-btn" onClick={close}>
              <X />
            </button>
          </div>
          <div className="preset-grid" ref={list}>
            {PALETTES.map((p) => (
              <button
                key={p}
                onClick={() => {
                  onChoose(p)
                  close()
                }}
              >
                <span>
                  <Character preview config={preset(p)} />
                </span>
                {label(p)}
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
