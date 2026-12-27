import React from 'react'
import { useTranslations } from 'next-intl'

import { Link } from '@/src/i18n/navigation'
import PageContainer from '../../layout/PageContainer'
import CatMascot from '../../common/CatMascot'
import CopyEmailButton from './CopyEmailButton'
import { focusRing, surfaceCard } from '../../common/classes'

const HIGHLIGHTS = [
  {
    key: 'travel',
    href: '/travel',
    prefetch: false,
  },
  {
    key: 'mashiko',
    href: '/portfolio',
  },
  {
    key: 'typingGame',
    href: '/typing-game',
  },
] as const

const STACK = [
  { label: 'Next.js', href: 'https://nextjs.org/' },
  { label: 'TypeScript', href: 'https://www.typescriptlang.org/' },
  { label: 'Tailwind CSS', href: 'https://tailwindcss.com/' },
  { label: 'Supabase', href: 'https://supabase.com/' },
  { label: 'Cloudflare R2', href: 'https://developers.cloudflare.com/r2/' },
  { label: 'Jest', href: 'https://jestjs.io/' },
] as const

const AboutPage = () => {
  const t = useTranslations('AboutPage')

  return (
    <PageContainer className="space-y-8 text-left">
      <section
        className={`${surfaceCard} relative overflow-hidden bg-[radial-gradient(ellipse_at_top_left,rgba(23,97,255,0.12),transparent_60%)] p-6 sm:p-8`}
      >
        <div className="flex flex-col-reverse items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
              {t('name')}
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink md:text-lg">
              {t('tagline')}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <SocialLink
                href="https://github.com/damienteo"
                label={t('github')}
                icon={<GitHubIcon />}
              />
              <CopyEmailButton
                label={t('email')}
                copiedLabel={t('emailCopied')}
              />
              <a
                href="/rss.xml"
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full bg-raised px-4 py-2 text-sm font-medium text-ink ring-1 ring-raised transition hover:ring-accent sm:min-h-0 ${focusRing}`}
              >
                <RssIcon />
                {t('rss')}
              </a>
            </div>
          </div>
          <CatMascot size="lg" className="self-center sm:self-center" />
        </div>
      </section>

      <section aria-labelledby="about-highlights" className="space-y-4">
        <h2
          id="about-highlights"
          className="text-xl font-semibold text-ink sm:text-2xl"
        >
          {t('highlightsTitle')}
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {HIGHLIGHTS.map((item) => (
            <Link
              key={item.key}
              href={item.href}
              prefetch={'prefetch' in item ? item.prefetch : undefined}
              className={`group flex flex-col justify-between ${surfaceCard} p-5 transition hover:bg-raised/60 hover:ring-accent ${focusRing}`}
            >
              <div>
                <span className="inline-block rounded-md bg-raised px-2 py-0.5 text-[11px] font-medium text-accent-text">
                  {t(`highlights.${item.key}.badge`)}
                </span>
                <h3 className="mt-3 text-lg font-semibold text-ink group-hover:text-accent-text">
                  {t(`highlights.${item.key}.title`)}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">
                  {t(`highlights.${item.key}.description`)}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-accent-text">
                {t('explore')} →
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="about-todos"
        className={`${surfaceCard} p-6 sm:p-8`}
      >
        <h2
          id="about-todos"
          className="text-xl font-semibold text-ink sm:text-2xl"
        >
          {t('todosTitle')}
        </h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-ink marker:text-accent-text md:text-lg">
          <li>{t('todos.jlptN1')}</li>
          <li>{t('todos.mtFuji')}</li>
        </ul>
      </section>

      <section
        aria-labelledby="about-stack"
        className={`${surfaceCard} p-5 sm:p-6`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="about-stack"
              className="text-sm font-semibold tracking-wide text-ink"
            >
              {t('stackTitle')}
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted sm:text-sm">
              {t('stackBody')}
            </p>
          </div>
        </div>
        <ul className="mt-3.5 flex flex-wrap gap-1.5">
          {STACK.map((item) => (
            <li key={item.label}>
              <Chip label={item.label} href={item.href} />
            </li>
          ))}
        </ul>
      </section>
    </PageContainer>
  )
}

function SocialLink({
  href,
  label,
  icon,
}: {
  href: string
  label: string
  icon: React.ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-ink transition hover:bg-blue-500 sm:min-h-0 ${focusRing}`}
    >
      {icon}
      {label}
    </a>
  )
}

function Chip({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-9 items-center gap-1 rounded-full bg-raised px-3 py-1.5 text-xs text-muted ring-1 ring-raised transition hover:text-ink hover:ring-accent sm:min-h-0 sm:px-2.5 sm:py-1 ${focusRing}`}
    >
      {label}
      <span aria-hidden="true" className="text-[10px]">
        ↗
      </span>
    </a>
  )
}

function GitHubIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4 fill-current"
    >
      <path d="M12 .5C5.37.5 0 5.87 0 12.5c0 5.3 3.44 9.8 8.21 11.38.6.11.82-.26.82-.58 0-.28-.01-1.04-.02-2.04-3.34.73-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49.99.11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.34-5.47-5.95 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6.01 0c2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.62-2.81 5.64-5.49 5.94.43.37.81 1.1.81 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.22.69.83.57A12.01 12.01 0 0 0 24 12.5C24 5.87 18.63.5 12 .5z" />
    </svg>
  )
}

function RssIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-3.5 w-3.5 fill-current"
    >
      <circle cx="6.18" cy="17.82" r="2.18" />
      <path d="M4 4.44v2.83c7.03 0 12.73 5.7 12.73 12.73h2.83c0-8.59-6.97-15.56-15.56-15.56zm0 5.66v2.83c3.9 0 7.07 3.17 7.07 7.07h2.83c0-5.47-4.43-9.9-9.9-9.9z" />
    </svg>
  )
}

export default AboutPage
