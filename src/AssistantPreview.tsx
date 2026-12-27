import { useMemo, useRef, useState } from 'react'
import { ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Copy, Download } from 'lucide-react'
import { PALETTES, preset } from './engine/geometry'
import { useAssistant, stateLabels } from './useAssistant'
import { label } from './state'
import { ink } from './identity'
import type { AppActions, Config } from './types'
import { buildSource, copyText, saveFile } from './export'
import './assistant-preview.css'

type PreviewProps = Pick<AppActions, 'play' | 'notify'>
export function AssistantPreview(props: PreviewProps) {
  const [index, setIndex] = useState(PALETTES.indexOf('aurora'))
  const config = useMemo(() => preset(PALETTES[index]), [index])
  return (
    <section
      className="home-assistant wrap"
      id="try-mimo"
      aria-labelledby="assistant-title"
      style={ink(config.palette)}
    >
      <Conversation
        {...props}
        config={config}
        switchBy={(step) => {
          setIndex((i) => (i + step + PALETTES.length) % PALETTES.length)
          props.play('color')
        }}
      />
    </section>
  )
}
function Conversation({
  config,
  play,
  notify,
  switchBy,
}: PreviewProps & { config: Config; switchBy: (by: number) => void }) {
  const { state, reaction, name, chat, text, setText, host, send, busy } = useAssistant(config, play, true)
  const last = chat.at(-1)!
  const sample = useRef<HTMLElement>(null)
  return (
    <>
      <div className="assistant-intro">
        <h2 id="assistant-title">
          Give your AI
          <br />
          <em className="editorial">a personality.</em>
        </h2>
        <p>
          Connect your assistant to Mimo with a few lines of JavaScript. Send a message to see how each state
          changes {name}’s expression.
        </p>
      </div>
      <div className="assistant-stage">
        <div className="assistant-actor">
          <div ref={host} className="assistant-live" />
          <button
            aria-label="Previous assistant"
            className="icon-btn change-actor"
            onClick={() => switchBy(-1)}
            disabled={busy}
          >
            <ChevronLeft />
          </button>
          <button
            aria-label="Next assistant"
            className="icon-btn change-actor"
            onClick={() => switchBy(1)}
            disabled={busy}
          >
            <ChevronRight />
          </button>
          <div className="actor-tag" key={name} aria-hidden="true">
            {name}
            <svg
              viewBox="0 0 66 38"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            >
              <path d="M61 2Q52 36 6 26M14 18 5 26 13 35" />
            </svg>
          </div>
        </div>
        <div className="preview-dialogue" role="status" aria-busy={busy}>
          {last.user ? <span>{stateLabels[state]}…</span> : last.text}
        </div>
        <div className="suggestions">
          {['Tell me a joke', 'How do you feel?'].map((prompt) => (
            <button className="btn" key={prompt} disabled={busy} onClick={() => send(prompt)}>
              {prompt}
            </button>
          ))}
        </div>
        <form
          className="send-preview"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <input
            aria-label="Message the assistant"
            value={text}
            onChange={(e) => setText(e.currentTarget.value)}
            placeholder={'Message ' + name + '…'}
            maxLength={320}
          />
          <button className="icon-btn" disabled={busy || !text.trim()} aria-label="Send message">
            <ArrowUp />
          </button>
        </form>
        <small>Local demo · Scripted replies</small>
      </div>
      <div className="assistant-integration">
        <div className="state-code">
          <div className="code-actions">
            <span>
              <i />
              {reaction ? label(reaction) : stateLabels[state]}
            </span>
            <button
              className="icon-btn"
              aria-label="Copy integration code"
              title="Copy integration code"
              onClick={async () => {
                try {
                  await copyText(sample.current!.textContent!)
                  notify('Integration code copied')
                  play('export')
                } catch {
                  notify('Select the code to copy it manually.')
                }
              }}
            >
              <Copy />
            </button>
          </div>
          <pre>
            <code ref={sample}>
              <b>import</b>
              {' { createMimo } '}
              <b>from</b> <i>"./mimo.js"</i>
              {'\n\n'}
              <b>const</b>
              {' mimo = createMimo()\nmimo.mount(\n  document.getElementById('}
              <i>"assistant"</i>
              {')\n)\n'}
              <span key={reaction ?? state}>
                {reaction ? 'mimo.setExpression("' + reaction + '")' : 'mimo.setState("' + state + '")'}
              </span>
            </code>
          </pre>
        </div>
        <div className="integration-links">
          <a className="btn primary" href="#docs">
            Integration guide <ArrowUpRight />
          </a>
          <button
            className="btn quiet"
            onClick={() => {
              saveFile('mimo.js', buildSource('js', { ...config, expression: 'idle' }))
              notify('Downloaded mimo.js for ' + name)
              play('export')
            }}
          >
            <Download /> Get mimo.js
          </button>
        </div>
      </div>
    </>
  )
}
