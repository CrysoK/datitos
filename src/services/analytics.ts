export type AnalyticsParams = Record<string, string | number | boolean | undefined>

export const getDisplayMode = (): 'standalone' | 'browser' => {
  if (typeof window === 'undefined') return 'browser'
  const matchesStandalone =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches
  const iosStandalone =
    typeof navigator !== 'undefined' &&
    'standalone' in navigator &&
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return matchesStandalone || iosStandalone ? 'standalone' : 'browser'
}

export const initAnalytics = (gaId: string | undefined = import.meta.env.VITE_GA_ID): void => {
  if (!gaId || typeof window === 'undefined' || typeof document === 'undefined') return

  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${gaId}`
  document.head.appendChild(script)

  const dataLayer = (window.dataLayer = window.dataLayer || [])
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    dataLayer.push(arguments)
  }
  window.gtag('js', new Date())
  window.gtag('config', gaId, { send_page_view: false })
}

export const trackPageView = (path: string): void => {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return

  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: typeof document !== 'undefined' ? document.title : '',
    display_mode: getDisplayMode()
  })
}

export const trackEvent = (name: string, params?: AnalyticsParams): void => {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return

  if (!params) {
    window.gtag('event', name)
    return
  }

  const cleanParams: Record<string, string | number | boolean> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      cleanParams[key] = value
    }
  }

  if (Object.keys(cleanParams).length > 0) {
    window.gtag('event', name, cleanParams)
  } else {
    window.gtag('event', name)
  }
}
