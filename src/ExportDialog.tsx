import { useRef, useEffect, useState, useMemo, type ReactNode } from 'react'
import {
  ArrowDownToLine,
  Check,
  ChevronDown,
  CodeXml,
  Copy,
  FileImage,
  FileVideo,
  Film,
  LoaderCircle,
  X,
} from 'lucide-react'
import { label } from './state'
import Prism from 'prismjs'
import 'prismjs/components/prism-json'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-jsx'
import 'prismjs/components/prism-tsx'
import { createMimo, EXPRESSIONS } from './engine/index'
import { buildSource, codeFormats, copyText, downloadPNG, saveFile, type CodeFormat } from './export'
import { supportsWebm } from './webm'
import type { Config } from './types'
import './export.css'

type Props = { config: Config; onClose: () => void; onSuccess: (message: string) => void }

const assets = {
  png: {
    name: 'PNG image',
    icon: FileImage,
    detail: '3000 × 2200 px',
    hint: 'A high-resolution still of this expression. Use a transparent background to keep the soft edges on any surface.',
  },
  gif: {
    name: 'Animated GIF',
    icon: Film,
    detail: '600 × 440 px · 3 seconds',
    hint: 'A silent loop with a solid background in your current theme. GIF uses a limited palette, so you may see bands of color.',
  },
  svg: {
    name: 'Animated SVG',
    icon: FileImage,
    detail: '600 × 440 px · 3 seconds',
    hint: 'A silent loop with embedded PNG frames to preserve the material. Use in browsers that support SVG animation. The file can be several megabytes.',
  },
  webm: {
    name: 'WebM video',
    icon: FileVideo,
    detail: '600 × 440 px · 3 seconds',
    hint: 'A silent VP8 clip at 24 fps. Transparent video needs a player that supports WebM alpha. Some players show a black background.',
  },
}

type AssetFormat = keyof typeof assets
type Format = AssetFormat | CodeFormat
const isCode = (format: Format): format is CodeFormat => format in codeFormats

function Toggle({
  checked,
  disabled,
  onChange,
  children,
}: {
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
  children: ReactNode
}) {
  return (
    <label className="mx-toggle">
      {children}
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  )
}

function Code({ format, source }: { format: CodeFormat; source: string }) {
  const [help, setHelp] = useState(false)
  const { filename, example, hint, language } = codeFormats[format]
  const preview = useMemo(() => {
    const lang = help
      ? format === 'component'
        ? 'markup'
        : format === 'react' || format === 'framer'
          ? 'tsx'
          : 'javascript'
      : language
    // Skip tokenizing the long minified runtime line. The download and
    // clipboard always use the unabridged source.
    const text = help
      ? example
      : source.replace(
          /^([ \t]*)(?:"use strict";)?var Mimo=.*$/m,
          '$1/* Runtime folded here. Included in the full file. */',
        )
    return Prism.highlight(text, Prism.languages[lang], lang)
  }, [example, format, help, language, source])

  return (
    <>
      <div className="mx-code">
        <div className="mx-tabs" role="group" aria-label="Code view">
          <button aria-pressed={!help} onClick={() => setHelp(false)}>
            <CodeXml size={15} />
            {filename}
          </button>
          <button aria-pressed={help} onClick={() => setHelp(true)}>
            How to use
          </button>
        </div>
        <pre key={String(help)} tabIndex={0} aria-label={help ? 'Integration example' : 'Source preview'}>
          <code dangerouslySetInnerHTML={{ __html: preview }} />
        </pre>
      </div>
      <p className="mx-hint">{hint}</p>
    </>
  )
}

function Preview({ config, sound, background }: { config: Config; sound: boolean; background: string }) {
  const host = useRef<HTMLDivElement>(null)
  const instance = useRef<ReturnType<typeof createMimo> | null>(null)
  useEffect(() => {
    const mimo = createMimo({ ...config, background, sound }).mount(host.current)
    instance.current = mimo
    return () => {
      mimo.destroy()
      instance.current = null
    }
  }, [])
  useEffect(() => {
    instance.current?.update({ ...config, sound, background })
  }, [config, sound, background])
  return <div className="mx-preview" style={background === 'transparent' ? {} : { background }} ref={host} />
}

export function ExportDialog({ config, onClose, onSuccess }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const operation = useRef<AbortController | null>(null)
  const [format, setFormat] = useState<Format>('react')
  const [expression, setExpression] = useState(config.expression)
  const [transparent, setTransparent] = useState(true)
  const [sound, setSound] = useState(false)
  const [video, setVideo] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const busy = progress !== null
  const preview = useMemo(() => ({ ...config, expression }), [config, expression])
  const theme = document.documentElement.dataset.theme === 'dark' ? '#000000' : '#ffffff'
  const background = transparent && format !== 'gif' ? 'transparent' : theme
  const source = useMemo(
    () => (isCode(format) ? buildSource(format, preview, { background, sound }) : ''),
    [format, preview, background, sound],
  )
  const fileSize = (new Blob([source]).size / 1024).toFixed(1) + ' KB'
  const asset = isCode(format) ? null : assets[format]

  useEffect(() => {
    const el = dialog.current!
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    el.showModal()
    supportsWebm().then(setVideo)
    return () => {
      operation.current?.abort()
      el.close()
      document.body.style.overflow = old
    }
  }, [])

  useEffect(() => {
    setStatus('')
    setError('')
  }, [format, preview, background, sound])
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), 2400)
    return () => clearTimeout(timer)
  }, [status])

  async function exportFile(copy: boolean) {
    const controller = new AbortController()
    operation.current = controller
    setError('')
    setStatus('')
    try {
      if (copy) await copyText(source)
      else if (isCode(format)) saveFile(codeFormats[format].filename, source)
      else if (format === 'png') {
        setProgress(0)
        await downloadPNG(preview, background)
      } else {
        setProgress(0)
        const { downloadMotion } = await import('./media')
        await downloadMotion(format, preview, background, controller.signal, setProgress)
      }
      if (controller.signal.aborted) return
      const message = copy ? 'Code copied' : 'Download started'
      setStatus(message)
      onSuccess(message)
    } catch (err) {
      if (!controller.signal.aborted)
        setError(err instanceof Error ? err.message : 'Export failed. Try another format.')
    } finally {
      if (operation.current === controller) setProgress(null)
    }
  }

  return (
    <dialog
      ref={dialog}
      className="mx-dialog"
      aria-labelledby="mx-title"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div>
        <div className="mx-heading">
          <h2 id="mx-title" aria-label="Export character">
            Export <span aria-hidden="true">{label(config.palette)}</span>
          </h2>
          <button className="icon-btn" aria-label="Close export" onClick={onClose}>
            <X size={19} />
          </button>
        </div>
        <div className="mx-grid">
          <div className="mx-options">
            <Preview config={preview} sound={!asset && sound} background={background} />
            <label className="mx-label">
              Starting expression
              <span className="mx-select">
                <select value={expression} disabled={busy} onChange={(e) => setExpression(e.target.value)}>
                  {EXPRESSIONS.map((name) => (
                    <option key={name} value={name}>
                      {name[0].toUpperCase() + name.slice(1)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={15} />
              </span>
            </label>
            {format !== 'gif' && (
              <Toggle checked={transparent} disabled={busy} onChange={setTransparent}>
                Transparent background
              </Toggle>
            )}
            {!asset && (
              <Toggle checked={sound} onChange={setSound}>
                Expression sounds
              </Toggle>
            )}
          </div>
          <div className="mx-output">
            <label className="mx-label">
              Export format
              <span className="mx-select">
                <select value={format} disabled={busy} onChange={(e) => setFormat(e.target.value as Format)}>
                  <optgroup label="Code">
                    {Object.entries(codeFormats).map(([id, item]) => (
                      <option key={id} value={id}>
                        {item.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Image">
                    <option value="png">{assets.png.name}</option>
                  </optgroup>
                  <optgroup label="Experimental motion">
                    {(['gif', 'svg', ...(video ? ['webm' as const] : [])] as const).map((id) => (
                      <option key={id} value={id}>
                        {assets[id].name}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <ChevronDown size={15} />
              </span>
            </label>
            {isCode(format) ? (
              <Code key={format} format={format} source={source} />
            ) : (
              asset && (
                <>
                  <div className="mx-file">
                    <asset.icon size={34} strokeWidth={1.4} />
                    <strong>
                      mimo-{expression}.{format}
                    </strong>
                    <span>{asset.detail}</span>
                    {format !== 'png' && <span>Experimental</span>}
                  </div>
                  <p className="mx-hint">{asset.hint}</p>
                </>
              )
            )}
          </div>
        </div>
        <div className="mx-actions">
          <div className="mx-status" role="status">
            {error ? (
              <span className="mx-error">{error}</span>
            ) : status ? (
              <>
                <Check size={16} />
                {status}
              </>
            ) : busy ? (
              <>
                <LoaderCircle size={16} />
                Rendering{progress ? ' ' + Math.round(progress * 100) + '%' : '…'}
              </>
            ) : source ? (
              fileSize
            ) : (
              ''
            )}
          </div>
          {source && (
            <button className="btn" onClick={() => exportFile(true)}>
              {status === 'Code copied' ? <Check /> : <Copy />}Copy code
            </button>
          )}
          {busy && format !== 'png' && (
            <button className="btn" onClick={() => operation.current?.abort()}>
              Cancel
            </button>
          )}
          <button className="btn primary" disabled={busy} onClick={() => exportFile(false)}>
            <ArrowDownToLine />
            Download {source ? 'source' : format.toUpperCase()}
          </button>
        </div>
      </div>
    </dialog>
  )
}
