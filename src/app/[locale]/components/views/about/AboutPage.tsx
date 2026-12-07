import React from 'react'
import { useTranslations } from 'next-intl'

import { Link } from '@/src/i18n/navigation'
import PageContainer from '../../layout/PageContainer'
import CatMascot from '../../common/CatMascot'
import { focusRing, surfaceCard } from '../../common/classes'

const STACK = [
  { label: 'React.js', href: 'https://reactjs.org/' },
  { label: 'Next.js', href: 'https://nextjs.org/' },
  { label: 'Tailwind CSS', href: 'https://tailwindcss.com/' },
  { label: 'Javascript' },
  { label: 'Typescript', href: 'https://www.typescriptlang.org/' },
  { label: 'HTML' },
  { label: 'CSS' },
  { label: 'Jest', href: 'https://jestjs.io/' },
  {
    label: 'Material UI',
    href: 'https://material-ui.com/',
    previously: true,
  },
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
            <div className="mt-5">
              <SocialLink
                href="https://github.com/damienteo"
                label={t('github')}
                icon={<GitHubIcon />}
              />
            </div>
          </div>
          <CatMascot size="lg" className="self-center sm:self-center" />
        </div>
      </section>

      <section aria-labelledby="about-explore">
        <h2
          id="about-explore"
          className="text-xl font-semibold text-ink sm:text-2xl"
        >
          {t('exploreTitle')}
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          <PageCard
            href="/portfolio"
            title={t('cards.portfolio.title')}
            description={t('cards.portfolio.description')}
            view={t('view')}
          />
          <PageCard
            href="/daily-checks"
            title={t('cards.dailyChecks.title')}
            description={t('cards.dailyChecks.description')}
            view={t('view')}
          />
          <PageCard
            href="/cpf-forecast"
            title={t('cards.cpf.title')}
            description={t('cards.cpf.description')}
            view={t('view')}
          />
        </div>
      </section>

      <section
        aria-labelledby="about-stack"
        className={`${surfaceCard} p-6 sm:p-8`}
      >
        <h2
          id="about-stack"
          className="text-xl font-semibold text-ink sm:text-2xl"
        >
          {t('stackTitle')}
        </h2>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink md:text-lg">
          {t('stackBody')}
        </p>
        <ul className="mt-5 flex flex-wrap gap-2">
          {STACK.map((item) => (
            <li key={item.label}>
              <Chip
                label={item.label}
                href={'href' in item ? item.href : undefined}
                note={'previously' in item ? t('previously') : undefined}
              />
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="about-learning"
        className={`${surfaceCard} p-6 sm:p-8`}
      >
        <h2
          id="about-learning"
          className="text-xl font-semibold text-ink sm:text-2xl"
        >
          {t('learningTitle')}
        </h2>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-ink md:text-lg">
          {t.rich('learningBody', {
            solidity: (chunks) => (
              <TextLink href="https://docs.soliditylang.org/">
                {chunks}
              </TextLink>
            ),
            repo: (chunks) => (
              <TextLink href="https://github.com/damienteo/learning-smart-contracts">
                {chunks}
              </TextLink>
            ),
          })}
        </p>
      </section>
    </PageContainer>
  )
}

function PageCardIcon({
  href,
}: {
  href: '/portfolio' | '/daily-checks' | '/cpf-forecast'
}) {
  if (href === '/portfolio') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 text-accent-text"
        aria-hidden="true"
      >
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M3 10h18" />
      </svg>
    )
  }
  if (href === '/daily-checks') {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-4 w-4 text-accent-text"
        aria-hidden="true"
      >
        <path d="M3 12h4l3-7 4 14 3-7h4" />
      </svg>
    )
  }
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 text-accent-text"
      aria-hidden="true"
    >
      <path d="M3 3v18h18" />
      <path d="m7 15 4-4 4 3 5-6" />
    </svg>
  )
}

function PageCard({
  href,
  title,
  description,
  view,
}: {
  href: '/portfolio' | '/daily-checks' | '/cpf-forecast'
  title: string
  description: string
  view: string
}) {
  return (
    <Link
      href={href}
      className={`group flex h-full flex-col ${surfaceCard} p-5 transition hover:bg-raised hover:ring-accent ${focusRing}`}
    >
      <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-raised ring-1 ring-gray-600/40">
        <PageCardIcon href={href} />
      </div>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      <p className="mt-2 flex-1 text-base leading-relaxed text-ink">
        {description}
      </p>
      <span className="mt-4 text-sm font-medium text-accent-text group-hover:text-ink">
        {view}
        <span aria-hidden="true"> →</span>
      </span>
    </Link>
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
      className={`inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-base font-medium text-ink transition hover:bg-blue-500 ${focusRing}`}
    >
      {icon}
      {label}
    </a>
  )
}

function Chip({
  label,
  href,
  note,
}: {
  label: string
  href?: string
  note?: string
}) {
  if (!href) {
    return (
      <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface/80 px-3 py-2 text-sm text-muted ring-1 ring-raised sm:min-h-0 sm:py-1.5">
        {label}
        {note ? <span className="text-xs text-gray-300">{note}</span> : null}
      </span>
    )
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full bg-raised px-3 py-2 text-sm text-ink ring-1 ring-raised transition hover:ring-accent sm:min-h-0 sm:py-1.5 ${focusRing}`}
    >
      {label}
      {note ? <span className="text-xs text-gray-300">{note}</span> : null}
      <span aria-hidden="true" className="text-xs text-muted">
        ↗
      </span>
    </a>
  )
}

function TextLink({
  href,
  children,
}: {
  href: string
  children: React.ReactNode
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`text-accent-text underline-offset-2 hover:underline ${focusRing}`}
    >
      {children}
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

export default AboutPage
