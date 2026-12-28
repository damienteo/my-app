import { isAnalyticsExcludedPath } from '../../lib/gtag'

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
