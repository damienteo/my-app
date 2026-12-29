import './globals.css'

import React from 'react'
import type { Metadata, Viewport } from 'next'
import { Geist, Geist_Mono, Space_Grotesk } from 'next/font/google'
import { NextIntlClientProvider, hasLocale } from 'next-intl'
import { getMessages, getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { SpeedInsights } from '@vercel/speed-insights/next'

import { pickMessages } from '../../i18n/ScopedIntlProvider'
import { routing } from '../../i18n/routing'
import { SITE_URL, ogLocale, otherLocale } from '../../lib/seo'

import AnalyticsGate from './components/common/AnalyticsGate'
import NavBar from './components/layout/Navbar'

const geist = Geist({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist',
})

const geistMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  // Used by charts, not body text. Skip the preload so pages without a
  // chart do not download it during first paint.
  preload: false,
  variable: '--font-geist-mono',
})

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-grotesk',
})

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0A0A0B',
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }
  const t = await getTranslations({ locale, namespace: 'Metadata' })

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: t('defaultTitle'),
      template: t('titleTemplate'),
    },
    openGraph: {
      siteName: t('siteName'),
      type: 'website',
      locale: ogLocale(locale),
      alternateLocale: [ogLocale(otherLocale(locale))],
    },
    twitter: {
      card: 'summary_large_image',
    },
    alternates: {
      types: {
        'application/rss+xml': '/rss.xml',
      },
    },
    other: {
      'darkreader-lock': '',
    },
  }
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  // Noto Sans JP is a multi-megabyte family of unicode-range files.
  // Load its CSS only for the Japanese locale. English pages keep Geist
  // and Space Grotesk; the "日本語" label falls back to a system CJK font.
  const notoVariable =
    locale === 'jp'
      ? (await import('./fonts/noto-sans-jp')).notoSansJp.variable
      : ''

  // The URL locale is "jp", which is not a BCP 47 language tag. Hyphenation
  // and justification follow the html lang: English is "en", Japanese is "ja".
  const htmlLang = locale === 'jp' ? 'ja' : locale
  const isProd = process.env.VERCEL_ENV === 'production'
  const gaId = isProd ? process.env.NEXT_PUBLIC_GA_TRACKING_ID : undefined
  const cfBeaconToken = isProd
    ? process.env.NEXT_PUBLIC_CF_BEACON_TOKEN
    : undefined
  const allMessages = (await getMessages()) as Record<string, unknown>

  return (
    <html
      lang={htmlLang}
      className={`${geist.variable} ${geistMono.variable} ${spaceGrotesk.variable} ${notoVariable}`}
    >
      <body className="overflow-x-clip font-sans antialiased">
        <NextIntlClientProvider
          locale={locale}
          messages={pickMessages(allMessages, ['NavLinks'])}
        >
          {/* Navbar */}
          <NavBar />
          {/* Main Content */}
          <main className="mx-auto min-h-screen max-w-screen-lg px-4 pt-14 pb-8">
            {children}
          </main>
        </NextIntlClientProvider>

        {gaId || cfBeaconToken ? (
          <AnalyticsGate gaId={gaId} cfBeaconToken={cfBeaconToken} />
        ) : null}
        <SpeedInsights />
      </body>
    </html>
  )
}
