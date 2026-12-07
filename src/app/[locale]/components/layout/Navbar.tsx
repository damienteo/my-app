'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useRouter, usePathname } from '@/src/i18n/navigation'
import { useLocale } from 'next-intl'

import { navLinks } from '@/src/config/navLinks'
import CatMascot from '../common/CatMascot'
import { focusRing } from '../common/classes'

const LocaleToggle: React.FunctionComponent<{
  locale: string
  toggleLocale: () => void
}> = ({ locale, toggleLocale }) => {
  return (
    <div className="flex items-center gap-3 text-sm md:gap-2">
      <button
        type="button"
        onClick={() => {
          if (locale !== 'en') toggleLocale()
        }}
        aria-pressed={locale === 'en'}
        className={`inline-flex min-h-11 items-center rounded-sm px-2.5 md:min-h-0 md:px-0.5 ${focusRing} ${
          locale === 'en'
            ? 'text-accent underline decoration-2 underline-offset-4'
            : 'text-muted hover:text-ink'
        }`}
      >
        ENG
      </button>
      <button
        type="button"
        onClick={() => {
          if (locale !== 'jp') toggleLocale()
        }}
        aria-pressed={locale === 'jp'}
        className={`inline-flex min-h-11 items-center rounded-sm px-2.5 md:min-h-0 md:px-0.5 ${focusRing} ${
          locale === 'jp'
            ? 'text-accent underline decoration-2 underline-offset-4'
            : 'text-muted hover:text-ink'
        }`}
      >
        日本語
      </button>
    </div>
  )
}

const NavBar: React.FunctionComponent = () => {
  const t = useTranslations('NavLinks')
  const router = useRouter()
  const pathname = usePathname()
  const locale = useLocale()
  const [isMenuOpen, setMenuOpen] = useState(false)

  const toggleLocale = () => {
    const newLocale = locale === 'en' ? 'jp' : 'en'
    router.replace(pathname, { locale: newLocale })
  }

  const isActive = (url: string) => {
    if (url === 'about') {
      return pathname === '/' || pathname === '/about'
    }
    return pathname === `/${url}`
  }

  const links = navLinks.map(({ url, text }) => {
    const active = isActive(url)
    return (
      <Link
        key={url}
        href={`/${locale}/${url}`}
        prefetch={url === 'transcribe' ? false : undefined}
        aria-current={active ? 'page' : undefined}
        onClick={() => setMenuOpen(false)}
        className={`flex min-h-11 items-center rounded-sm py-1 text-sm md:inline-flex md:min-h-0 ${focusRing} ${
          active
            ? 'text-accent underline decoration-2 underline-offset-4'
            : 'text-muted hover:text-ink'
        }`}
      >
        {t(text)}
      </Link>
    )
  })

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-raised bg-canvas/85 backdrop-blur-md">
      <nav className="mx-auto flex h-14 max-w-screen-lg items-center gap-3 px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span className="font-display min-w-0 truncate text-base text-ink">
            {t('title')}
          </span>
          <CatMascot size="sm" className="md:hidden lg:inline-flex" />
        </div>

        <div className="hidden items-center gap-5 md:flex">
          {links}
          <LocaleToggle locale={locale} toggleLocale={toggleLocale} />
        </div>

        <button
          type="button"
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-2 text-sm text-ink md:hidden ${focusRing}`}
          aria-label={isMenuOpen ? t('closeMenu') : t('menu')}
          aria-expanded={isMenuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {t('menu')}
        </button>
      </nav>

      {isMenuOpen && (
        <div className="border-t border-raised bg-canvas px-4 py-2 md:hidden">
          <div className="flex flex-col gap-1">{links}</div>
          <div className="mt-2 border-t border-raised pt-2">
            <LocaleToggle locale={locale} toggleLocale={toggleLocale} />
          </div>
        </div>
      )}
    </header>
  )
}

export default NavBar
