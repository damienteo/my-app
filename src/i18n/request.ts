import { getRequestConfig } from 'next-intl/server'
import { hasLocale } from 'next-intl'
import { locale as localeParam } from 'next/root-params'
import { routing } from './routing'

export default getRequestConfig(async ({ locale }) => {
  // `next/root-params` reads the `[locale]` segment without calling
  // `headers()`, so pages can be statically rendered. `setRequestLocale`
  // is the older workaround and is deprecated in next-intl 4.
  // Validate even an explicitly passed locale so missing static files
  // (e.g. `/favicon.ico`, `/ads.txt`) never trigger `MODULE_NOT_FOUND`.
  const candidate = locale ?? (await localeParam())
  const resolvedLocale = hasLocale(routing.locales, candidate)
    ? candidate
    : routing.defaultLocale

  return {
    locale: resolvedLocale,
    messages: (await import(`../../messages/${resolvedLocale}.json`)).default,
  }
})
