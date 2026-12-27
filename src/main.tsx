import { useState, useEffect, useCallback, useLayoutEffect, useRef, lazy, Suspense } from 'react'
import { GlimmProvider, useGlimm } from 'glimm/react'
import { createRoot } from 'react-dom/client'
import { Sun, Moon, ArrowUpRight, Check, Menu, X } from 'lucide-react'
import { ink, Logo, SourceLink } from './identity'
import { createSound } from './engine/sound'
import { useCharacter, usePreference } from './state'
import { initAnalytics, trackPageView } from './analytics'
import './style.css'
import { Studio } from './Studio'
import { PlayFooter, Credit } from './PlayFooter'
import { Landing } from './Landing'
import { Demo, Docs } from './Developers'
const ExportDialog = lazy(() => import('./ExportDialog').then((m) => ({ default: m.ExportDialog })))

function getPage() {
  const page = location.hash.slice(1)
  if (page.startsWith('docs-')) return 'docs'
  return ['studio', 'expressions', 'demo', 'docs'].includes(page) ? page : 'home'
}
const pages = [
  ['studio', 'Studio'],
  ['expressions', 'Expressions'],
  ['demo', 'AI demo'],
  ['docs', 'Docs'],
] as const

function App() {
  const { sweep } = useGlimm()
  const character = useCharacter()
  const [page, setPage] = useState(getPage)
  const requestedPage = useRef(page)
  const [theme, setTheme] = usePreference('theme.v2', 'dark')
  const [sound, setSound] = usePreference('sound', 'on')
  const [exporting, setExport] = useState(false)
  const [mobile, menu] = useState(false)
  const [toast, setToast] = useState('')
  const timer = useRef(0)
  const [audio] = useState(createSound)
  const play = useCallback(
    (kind: string, value?: string | number) => {
      if (sound === 'on') audio.play(kind, value)
    },
    [sound, audio],
  )
  const notify = useCallback((message: string) => {
    setToast(message)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 2200)
  }, [])
  const openExport = useCallback(() => setExport(true), [])
  useEffect(
    () => () => {
      audio.destroy()
      clearTimeout(timer.current)
    },
    [audio],
  )
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  useEffect(() => {
    const navigate = () => {
      menu(false)
      const next = getPage()
      if (next !== requestedPage.current) {
        requestedPage.current = next
        sweep(() => setPage(getPage()))
      } else {
        trackPageView()
      }
      setExport(false)
    }
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') menu(false)
    }
    window.addEventListener('hashchange', navigate)
    window.addEventListener('keydown', close)
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('keydown', close)
    }
  }, [sweep])
  useLayoutEffect(() => {
    document.title =
      page === 'home'
        ? 'Mimo — Every response deserves a reaction.'
        : (pages.find(([key]) => key === page)?.[1] ?? 'Studio') + ' · Mimo'
    if (page === 'home' && ['#mood-wall', '#try-mimo'].includes(location.hash))
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ block: 'center' })
    else if (page === 'docs' && location.hash.startsWith('#docs-'))
      document.getElementById(location.hash.slice(1))?.scrollIntoView()
    else if (page === 'expressions') document.getElementById('expressions')?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [page])
  useEffect(() => {
    initAnalytics()
    trackPageView()
  }, [page])
  const props = { ...character, play, notify, openExport }
  return (
    <div className="app" style={ink(character.config.palette)} data-page={page}>
      <header className="top" id={page === 'home' ? 'home' : undefined}>
        <div className="wrap nav-content">
          <Logo />
          <nav aria-label="Main navigation" className={mobile ? 'open' : ''}>
            <a className="mobile-home" href="#home" onClick={() => menu(false)}>
              Home
            </a>
            {pages.map(([slug, name]) => (
              <a
                key={slug}
                href={'#' + slug}
                aria-current={slug === page ? 'page' : undefined}
                onClick={() => {
                  menu(false)
                  if (slug === page) {
                    if (page === 'expressions') document.getElementById('expressions')?.scrollIntoView()
                    else window.scrollTo(0, 0)
                  }
                }}
              >
                {name}
              </a>
            ))}
          </nav>
          <div className="header-actions">
            <button
              className="sound"
              aria-pressed={sound === 'on'}
              aria-label={'Sound ' + sound}
              onClick={() => {
                const enabled = sound !== 'on'
                setSound(enabled ? 'on' : 'off')
                if (enabled) audio.play('color')
                else audio.destroy()
              }}
            >
              <span className="wave" aria-hidden="true">
                <b />
                <b />
                <b />
                <b />
                <b />
              </span>
              <span className="sound-label">Sound {sound}</span>
            </button>
            <i />
            <button
              className="icon-btn"
              aria-label={theme === 'light' ? 'Dark mode' : 'Light mode'}
              data-tip={theme === 'light' ? 'Dark mode' : 'Light mode'}
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            >
              {theme === 'light' ? <Moon /> : <Sun />}
            </button>
            <SourceLink iconOnly />
            {page !== 'home' && (
              <button
                className="btn primary header-export"
                aria-label="Export character"
                onClick={openExport}
              >
                Export <ArrowUpRight />
              </button>
            )}
            <button
              className="icon-btn hamburger"
              aria-label="Toggle navigation"
              aria-expanded={mobile}
              onClick={() => menu(!mobile)}
            >
              {mobile ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      {mobile && <button className="nav-barrier" aria-label="Close menu" onClick={() => menu(false)} />}
      {page === 'demo' ? (
        <Demo {...props} />
      ) : page === 'docs' ? (
        <Docs {...props} />
      ) : page === 'home' ? (
        <Landing {...props} />
      ) : (
        <Studio {...props} />
      )}
      {page === 'home' ? (
        <PlayFooter play={play} />
      ) : (
        <footer className="wrap foot">
          <Logo />
          <div>
            <a href="#home">Home</a>
            <a href="#studio">Studio</a>
            <a href="#docs">Documentation</a>
          </div>
          <Credit />
        </footer>
      )}
      <div role="status" aria-live="polite" className={'toast' + (toast && !exporting ? ' shown' : '')}>
        <Check size={16} />
        {toast}
      </div>
      {exporting && (
        <Suspense fallback={<div className="toast shown">Preparing export…</div>}>
          <ExportDialog
            config={character.config}
            onClose={() => setExport(false)}
            onSuccess={(msg) => {
              notify(msg)
              play('export')
            }}
          />
        </Suspense>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(
  <GlimmProvider palette="spectrum" direction="ttb" sweepMs={820} outroMs={160}
    waveAmount={1.2} swellAmount={0.85} peakAlpha={1} brightness={1.2}>
    <App />
  </GlimmProvider>,
)
