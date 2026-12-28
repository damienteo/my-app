import {
  hasSupabaseSessionCookie,
  isAnalyticsExcludedPath,
  isOwnerAnalyticsOptedOut,
} from '../../lib/gtag'

describe('isAnalyticsExcludedPath', () => {
  it('excludes private author and transcribe routes in both locales', () => {
    expect(isAnalyticsExcludedPath('/en/blog/editor')).toBe(true)
    expect(isAnalyticsExcludedPath('/jp/blog/editor')).toBe(true)
    expect(isAnalyticsExcludedPath('/en/blog/login')).toBe(true)
    expect(isAnalyticsExcludedPath('/jp/blog/login')).toBe(true)
    expect(isAnalyticsExcludedPath('/en/transcribe')).toBe(true)
    expect(isAnalyticsExcludedPath('/jp/transcribe/login')).toBe(true)
    expect(isAnalyticsExcludedPath('/blog/editor')).toBe(true)
  })

  it('allows public routes to be tracked', () => {
    expect(isAnalyticsExcludedPath('/en')).toBe(false)
    expect(isAnalyticsExcludedPath('/jp')).toBe(false)
    expect(isAnalyticsExcludedPath('/en/blog')).toBe(false)
    expect(isAnalyticsExcludedPath('/en/blog/first-post')).toBe(false)
    expect(isAnalyticsExcludedPath('/jp/blog/why-blogging')).toBe(false)
    expect(isAnalyticsExcludedPath('/en/travel')).toBe(false)
    expect(isAnalyticsExcludedPath('/en/cpf-forecast')).toBe(false)
    expect(isAnalyticsExcludedPath(null)).toBe(false)
  })
})

describe('owner analytics opt-out', () => {
  it('detects single and chunked Supabase auth cookies', () => {
    expect(hasSupabaseSessionCookie('sb-tvxvpgpx-auth-token=abc')).toBe(true)
    expect(
      hasSupabaseSessionCookie('foo=bar; sb-tvxvpgpx-auth-token.0=chunk')
    ).toBe(true)
    expect(hasSupabaseSessionCookie('theme=dark; _ga=GA1.2.123')).toBe(false)
    expect(hasSupabaseSessionCookie('')).toBe(false)
  })

  it('suppresses analytics when signed in or ignore_analytics is set', () => {
    expect(
      isOwnerAnalyticsOptedOut({
        cookie: 'sb-tvxvpgpx-auth-token=abc',
        ignoreFlag: null,
      })
    ).toBe(true)
    expect(
      isOwnerAnalyticsOptedOut({
        cookie: '',
        ignoreFlag: '1',
      })
    ).toBe(true)
    expect(
      isOwnerAnalyticsOptedOut({
        cookie: '',
        ignoreFlag: 'true',
      })
    ).toBe(true)
    expect(
      isOwnerAnalyticsOptedOut({
        cookie: 'theme=dark',
        ignoreFlag: null,
      })
    ).toBe(false)
  })
})
