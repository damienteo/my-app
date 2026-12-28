import { sendGAEvent } from '@next/third-parties/google'

const EXCLUDED_PATH_RE =
  /^\/(?:(?:en|jp)\/)?(?:blog\/(?:editor|login)|transcribe)(?:\/|$)/i

const SUPABASE_AUTH_COOKIE_RE = /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/

export const ANALYTICS_IGNORE_STORAGE_KEY = 'ignore_analytics'

/**
 * Returns true for private/author routes that should never be tracked in GA4.
 */
export function isAnalyticsExcludedPath(
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false
  return EXCLUDED_PATH_RE.test(pathname)
}

/**
 * Returns true when the browser holds a Supabase author session cookie
 * (`sb-<ref>-auth-token` or chunked `sb-<ref>-auth-token.0`).
 */
export function hasSupabaseSessionCookie(
  cookie: string | null | undefined
): boolean {
  if (!cookie) return false
  return SUPABASE_AUTH_COOKIE_RE.test(cookie)
}

/**
 * Returns true when analytics should be suppressed for the site owner:
 * either signed in to the Supabase author session, or opted out via
 * `localStorage.setItem('ignore_analytics', '1')`.
 */
export function isOwnerAnalyticsOptedOut(options?: {
  cookie?: string | null
  ignoreFlag?: string | null
}): boolean {
  const cookie =
    options !== undefined
      ? options.cookie
      : typeof document !== 'undefined'
        ? document.cookie
        : null

  if (hasSupabaseSessionCookie(cookie)) {
    return true
  }

  let ignoreFlag: string | null | undefined
  if (options !== undefined) {
    ignoreFlag = options.ignoreFlag
  } else if (typeof window !== 'undefined') {
    try {
      ignoreFlag = window.localStorage.getItem(ANALYTICS_IGNORE_STORAGE_KEY)
    } catch {
      ignoreFlag = null
    }
  }

  return ignoreFlag === '1' || ignoreFlag === 'true'
}

export type GAEventParams = Record<string, string | number | boolean>

/**
 * Sends a clean GA4 custom event via `@next/third-parties/google`.
 * No-ops safely during SSR, on excluded private routes, when the owner is
 * signed in / opted out, or whenever GA4 was not loaded (e.g. localhost and
 * Vercel preview deployments).
 */
export function trackEvent(name: string, params?: GAEventParams): void {
  if (typeof window === 'undefined') return
  if (isAnalyticsExcludedPath(window.location.pathname)) return
  if (isOwnerAnalyticsOptedOut()) return
  const w = window as Window & { dataLayer?: unknown[] }
  if (!Array.isArray(w.dataLayer)) return

  sendGAEvent('event', name, params ?? {})
}
