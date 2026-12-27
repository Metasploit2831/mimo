const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID?.trim()

type Gtag = (...args: unknown[]) => void

function gtag(): Gtag | undefined {
  return (window as Window & { gtag?: Gtag }).gtag
}

export function initAnalytics() {
  if (!measurementId || document.querySelector('[data-mimo-analytics]')) return

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
  script.dataset.mimoAnalytics = 'true'
  document.head.appendChild(script)

  const w = window as Window & { dataLayer?: unknown[]; gtag?: Gtag }
  w.dataLayer = w.dataLayer ?? []
  w.gtag = (...args: unknown[]) => w.dataLayer?.push(args)
  w.gtag('js', new Date())
  w.gtag('config', measurementId, { send_page_view: false })
}

export function trackPageView(path = `${location.pathname}${location.hash}`) {
  if (!measurementId) return
  gtag()?.('event', 'page_view', {
    page_path: path,
    page_location: location.href,
    page_title: document.title,
  })
}

export function trackEvent(name: string, params?: Record<string, unknown>) {
  if (!measurementId) return
  gtag()?.('event', name, params)
}
