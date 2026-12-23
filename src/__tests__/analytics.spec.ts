import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { initAnalytics, trackPageView, trackEvent } from '../services/analytics'

const stubMatchMedia = (standalone: boolean) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: standalone && query.includes('standalone'),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn()
  }))
}

describe('analytics', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
    document.title = 'Datitos'
    delete window.dataLayer
    delete window.gtag
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    document.head.innerHTML = ''
    delete window.dataLayer
    delete window.gtag
  })

  describe('initAnalytics', () => {
    it('no inyecta script ni define gtag cuando gaId es undefined', () => {
      vi.stubEnv('VITE_GA_ID', '')
      initAnalytics(undefined)
      expect(document.head.querySelector('script')).toBeNull()
      expect(window.gtag).toBeUndefined()
      expect(window.dataLayer).toBeUndefined()
    })

    it('no inyecta script ni define gtag cuando gaId es vacío', () => {
      initAnalytics('')
      expect(document.head.querySelector('script')).toBeNull()
      expect(window.gtag).toBeUndefined()
      expect(window.dataLayer).toBeUndefined()
    })

    it('inyecta gtag.js y desactiva el page_view automático', () => {
      initAnalytics('G-TEST123')

      const script = document.head.querySelector('script')
      expect(script).not.toBeNull()
      expect(script?.async).toBe(true)
      expect(script?.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-TEST123')
      expect(typeof window.gtag).toBe('function')
      expect(window.dataLayer).toHaveLength(2)

      const firstEntry = window.dataLayer![0]
      expect(Array.from(firstEntry)[0]).toBe('js')
      expect(Array.from(firstEntry)[1]).toBeInstanceOf(Date)
      expect(Object.prototype.toString.call(firstEntry)).toBe('[object Arguments]')

      const secondEntry = window.dataLayer![1]
      expect(Array.from(secondEntry)).toEqual(['config', 'G-TEST123', { send_page_view: false }])
      expect(Object.prototype.toString.call(secondEntry)).toBe('[object Arguments]')
    })
  })

  describe('trackPageView', () => {
    it('no hace nada si window.gtag no existe', () => {
      expect(() => trackPageView('/test')).not.toThrow()
    })

    it('envía page_view con display_mode browser por defecto', () => {
      stubMatchMedia(false)
      const gtag = vi.fn()
      window.gtag = gtag

      trackPageView('/test')

      expect(gtag).toHaveBeenCalledTimes(1)
      expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/test',
        page_location: window.location.href,
        page_title: 'Datitos',
        display_mode: 'browser'
      })
    })

    it('envía page_view con display_mode standalone en PWA instalada', () => {
      stubMatchMedia(true)
      const gtag = vi.fn()
      window.gtag = gtag

      trackPageView('/test')

      expect(gtag).toHaveBeenCalledWith('event', 'page_view', {
        page_path: '/test',
        page_location: window.location.href,
        page_title: 'Datitos',
        display_mode: 'standalone'
      })
    })
  })

  describe('trackEvent', () => {
    it('no hace nada si window.gtag no existe', () => {
      expect(() => trackEvent('test_event', { foo: 'bar' })).not.toThrow()
    })

    it('elimina parámetros undefined y mantiene los definidos', () => {
      const gtag = vi.fn()
      window.gtag = gtag

      trackEvent('filter_changed', {
        filter_type: 'country',
        value: 'AR',
        company: undefined
      })

      expect(gtag).toHaveBeenCalledWith('event', 'filter_changed', {
        filter_type: 'country',
        value: 'AR'
      })
    })

    it('omite el tercer argumento cuando no quedan parámetros definidos', () => {
      const gtag = vi.fn()
      window.gtag = gtag

      trackEvent('custom_pack_deleted', { country: undefined })
      trackEvent('pwa_installed')

      expect(gtag).toHaveBeenNthCalledWith(1, 'event', 'custom_pack_deleted')
      expect(gtag.mock.calls[0]).toHaveLength(2)
      expect(gtag).toHaveBeenNthCalledWith(2, 'event', 'pwa_installed')
      expect(gtag.mock.calls[1]).toHaveLength(2)
    })
  })
})
