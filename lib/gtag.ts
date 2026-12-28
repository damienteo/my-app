import { sendGAEvent } from '@next/third-parties/google'

const EXCLUDED_PATH_RE =
  /^\/(?:(?:en|jp)\/)?(?:blog\/(?:editor|login)|transcribe)(?:\/|$)/i

/**
 * Returns true for private/author routes that should never be tracked in GA4.
 */
export function isAnalyticsExcludedPath(
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false
  return EXCLUDED_PATH_RE.test(pathname)
}

export type GAEventParams = Record<string, string | number | boolean>

/**
 * Sends a clean GA4 custom event via `@next/third-parties/google`.
 * No-ops safely during SSR, on excluded private routes, or whenever GA4
 * was not loaded (e.g. localhost and Vercel preview deployments).
 */
export function trackEvent(name: string, params?: GAEventParams): void {
  if (typeof window === 'undefined') return
  if (isAnalyticsExcludedPath(window.location.pathname)) return
  const w = window as Window & { dataLayer?: unknown[] }
  if (!Array.isArray(w.dataLayer)) return

  sendGAEvent('event', name, params ?? {})
}
