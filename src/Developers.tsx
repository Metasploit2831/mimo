import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ArrowUp, Check, CodeXml, Copy, Download, RotateCcw } from 'lucide-react'
import { useAssistant, states, stateLabels } from './useAssistant'
import { assistantStates } from './engine/index'
import { EXPRESSIONS } from './engine/render'
import { Portrait } from './Portraits'
import type { AppActions } from './types'
import { buildSource, copyText, saveFile } from './export'
import './developers.css'

const instructions = `import { createMimo } from "./mimo.js"

const mimo = createMimo()
mimo.mount(document.getElementById("assistant"))`

function Example({
  code,
  title = 'JavaScript',
  notify,
  play,
}: Pick<AppActions, 'notify' | 'play'> & { code: string; title?: string }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 1600)
    return () => clearTimeout(id)
  }, [copied])
  return (
    <div className="example">
      <div>
        {title}
        <button
          aria-label={'Copy ' + title}
          onClick={async () => {
            try {
              await copyText(code)
              play('export')
              setCopied(true)
            } catch {
              notify('Select the code and copy it manually.')
            }
          }}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre tabIndex={0}>
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function Demo({ config, play, notify, openExport }: AppActions) {
  const { name, state, text, setText, chat, setChat, busy, host, choose, send } = useAssistant(config, play)
  const messages = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (messages.current) messages.current.scrollTop = messages.current.scrollHeight
  }, [chat, busy, state])
  return (
    <main className="wrap developer-page">
      <div className="page-title">
        <div>
          <h1>
            Meet your <em className="editorial">assistant.</em>
          </h1>
          <p>Send a message or choose a state to see {name} react.</p>
        </div>
        <a href="#docs" className="btn">
          <CodeXml />
          Integration guide
        </a>
      </div>
      <div className="demo-grid">
        <section className="panel demo-canvas">
          <div className="live-state">
            <span className="status" />
            {stateLabels[state]}
          </div>
          <div className="demo-host" ref={host} />
          <div className="state-controls" aria-label="Assistant state" role="group">
            {states.map((s) => (
              <button className="btn" aria-pressed={state === s} key={s} onClick={() => choose(s)}>
                {stateLabels[s]}
              </button>
            ))}
          </div>
        </section>
        <section className="panel chat">
          <div className="chat-head">
            <h2>
              <Portrait name={config.palette} mood={assistantStates[state]} /> Chat with {name}
            </h2>
            <button
              className="icon-btn"
              aria-label="Reset chat"
              title="Reset chat"
              onClick={() => {
                choose('waiting')
                setText('')
                setChat(chat.slice(0, 1))
              }}
            >
              <RotateCcw />
            </button>
          </div>
          <p>Simulated responses · Runs locally</p>
          <div
            className="messages"
            ref={messages}
            role="log"
            aria-label="Simulated conversation"
            aria-busy={busy}
          >
            {chat.map((m, i) => (
              <div key={i} className={m.user ? 'bubble mine' : 'bubble'}>
                {m.text}
              </div>
            ))}
            {busy && state !== 'generating' && <span className="typing">{stateLabels[state]}…</span>}
          </div>
          {chat.length === 1 && (
            <button className="prompt-suggestion" onClick={() => setText('Tell me about your friends')}>
              Tell me about your friends <ArrowRight size={14} />
            </button>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send()
            }}
          >
            <input
              type="text"
              aria-label="Message Mimo"
              placeholder={'Message ' + name + '…'}
              maxLength={500}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button className="btn primary" aria-label="Send message" disabled={!text.trim() || busy}>
              <ArrowUp />
            </button>
          </form>
        </section>
      </div>
      <div className="demo-code">
        <div>
          <h2>Connect your assistant</h2>
          <p>
            Use the JavaScript module in your app. Call <code>setState</code> whenever your assistant changes
            state.
          </p>
          <button className="btn" onClick={openExport}>
            <CodeXml />
            Export
          </button>
        </div>
        <Example
          code={instructions + '\n\nmimo.setState("' + state + '")'}
          title="Live integration"
          {...{ notify, play }}
        />
      </div>
    </main>
  )
}

const formats = {
  JavaScript: instructions + '\n\nmimo.setExpression("curious")\nmimo.setState("processing")',
  React: `import { MimoCharacter } from "./mimo"

export default function Assistant() {
  return <MimoCharacter expression="listening" />
}`,
  'Web Component': `<script src="./mimo-element.js"></script>
<mimo-character expression="listening"></mimo-character>`,
}
export function Docs({ config, play, notify, openExport }: AppActions) {
  const [format, setFormat] = useState<keyof typeof formats>('JavaScript')
  const key = format === 'JavaScript' ? 'js' : format === 'React' ? 'react' : 'component'
  const file = key === 'js' ? 'mimo.js' : key === 'react' ? 'mimo.tsx' : 'mimo-element.js'
  return (
    <main className="wrap developer-page docs">
      <div className="page-title">
        <div>
          <h1>
            Mimo <em className="editorial">SDK</em>
          </h1>
          <p>Embed the character you designed in Studio.</p>
        </div>
        <a href="#demo" className="btn">
          Try the AI demo <ArrowRight />
        </a>
      </div>
      <div className="docs-layout">
        <aside>
          <a href="#docs-start">Quick start</a>
          <a href="#docs-states">Assistant states</a>
          <a href="#docs-style">Appearance</a>
          <a href="#docs-motion">Playback</a>
          <a href="#docs-editor">Editing shapes</a>
        </aside>
        <article>
          <section id="docs-start">
            <h2>Quick start</h2>
            <div className="segmented">
              {(Object.keys(formats) as (keyof typeof formats)[]).map((name) => (
                <button key={name} aria-pressed={format === name} onClick={() => setFormat(name)}>
                  {name}
                </button>
              ))}
            </div>
            <p>
              Download <code>{file}</code> with your current settings. It includes all {EXPRESSIONS.length}{' '}
              expressions, companions and the rendering engine.{' '}
              {key === 'js' ? (
                <>
                  Save it next to your page, add <code>{'<div id="assistant"></div>'}</code> and use this code
                  in a module script after the element.
                </>
              ) : key === 'react' ? (
                'Place it beside your React component. The character cleans up automatically when the component unmounts.'
              ) : (
                'Load it once on the page. Change the expression attribute to animate the character.'
              )}
            </p>
            <button
              className="btn primary"
              onClick={() => {
                saveFile(file, buildSource(key, config))
                play('export')
              }}
            >
              <Download />
              Download {file}
            </button>
            <Example code={formats[format]} title={format} {...{ notify, play }} />
            <p>
              For Framer, JSON, a standalone HTML file or rendered media, choose{' '}
              <button className="inline-action" onClick={openExport}>
                Export
              </button>
              . The examples below use the JavaScript module.
            </p>
          </section>
          <section id="docs-states">
            <h2>Assistant states</h2>
            <p>
              Call <code>mimo.setState("processing")</code> when a request starts, then{' '}
              <code>mimo.setState("generating")</code> as tokens arrive. The SDK works with any model or
              provider.
            </p>
            <table>
              <thead>
                <tr>
                  <th>State</th>
                  <th>Expression</th>
                  <th>
                    <span className="sr-only">Copy state change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {states.map((s, index) => (
                  <tr key={s}>
                    <td>{s}</td>
                    <td>
                      <div className="state-example">
                        <Portrait
                          name={
                            ['mint', 'aurora', 'ocean', 'sunset', 'candy', 'ember', 'mint', 'plum'][index]
                          }
                          mood={assistantStates[s]}
                        />
                        {assistantStates[s]}
                      </div>
                    </td>
                    <td>
                      <button
                        className="icon-btn"
                        title={'Copy mimo.setState("' + s + '")'}
                        aria-label={'Copy code for ' + s}
                        onClick={async () => {
                          try {
                            await copyText('mimo.setState("' + s + '")')
                            notify('Copied ' + s + ' state')
                            play('export')
                          } catch {
                            notify('Clipboard unavailable')
                          }
                        }}
                      >
                        <Copy />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              For a specific reaction, call <code>mimo.setExpression("happy")</code>. See all{' '}
              {EXPRESSIONS.length} in the <a href="#expressions">expression gallery</a>.
            </p>
          </section>
          <section id="docs-style">
            <h2>Appearance</h2>
            <p>
              Pass options to <code>createMimo()</code> or change them later with <code>update()</code>.
              Material values run from 0 to 1. Set a companion’s color to <code>"match"</code> to follow the
              main palette.
            </p>
            <Example
              {...{ notify, play }}
              code={
                'mimo.setPalette("aurora")\nmimo.setCompanions(["dog", "cat"])\nmimo.setCompanionColor("cat", "plum")\nmimo.update({ frost: 0.15, glow: 0.65, flow: 0.35 })\nmimo.setSize(360, 264)'
              }
            />
          </section>
          <section id="docs-motion">
            <h2>Playback and cleanup</h2>
            <p>
              Mimo pauses outside the viewport and respects reduced motion. Sound is off by default. Enable it
              from a user action with <code>mimo.update({'{ sound: true }'})</code>.
            </p>
            <Example
              {...{ notify, play }}
              code={
                'mimo.setSpeed(0.85)\nmimo.pause()\nmimo.resume()\n\n// When removing the host element\nmimo.destroy()'
              }
            />
          </section>
          <section id="docs-editor">
            <h2>Editing shapes</h2>
            <p>
              In Studio, select the head or body. Drag a point, double-click the outline to add a point, or
              double-tap a point to remove it. With a keyboard, use Tab to select a point, the arrow keys to
              move, + to insert, Delete to remove, and Escape to finish. Undo with ⌘Z or Ctrl+Z.
            </p>
          </section>
        </article>
      </div>
    </main>
  )
}
