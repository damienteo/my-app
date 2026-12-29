'use client'

import React, { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter, usePathname } from '@/src/i18n/navigation'

import {
  isNavGroup,
  navEntries,
  personalNavLinks,
  primaryNavLinks,
  toolsNavLinks,
  type NavLinkItem,
} from '@/src/config/navLinks'
import { getSupabaseConfig } from '@/src/lib/supabase/config'
import CatMascot from '../common/CatMascot'
import { focusRing } from '../common/classes'

function hasSupabaseAuthCookie(): boolean {
  if (typeof document === 'undefined') return false
  return /(?:^|;\s*)sb-[^=]+=/.test(document.cookie)
}

const LocaleToggle: React.FunctionComponent<{
  locale: string
  toggleLocale: () => void
}> = ({ locale, toggleLocale }) => {
  return (
    <div className="flex items-center gap-3 text-sm lg:gap-2">
      <button
        type="button"
        onClick={() => {
          if (locale !== 'en') toggleLocale()
        }}
        aria-pressed={locale === 'en'}
        className={`inline-flex min-h-11 items-center rounded-sm px-2.5 lg:min-h-0 lg:px-0.5 ${focusRing} ${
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
        className={`inline-flex min-h-11 items-center rounded-sm px-2.5 lg:min-h-0 lg:px-0.5 ${focusRing} ${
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

const ChevronDownIcon: React.FunctionComponent<{ open: boolean }> = ({
  open,
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.75}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={`h-3.5 w-3.5 transition-transform duration-150 ${
      open ? 'rotate-180' : ''
    }`}
  >
    <path d="M4 6l4 4 4-4" />
  </svg>
)

const NavBar: React.FunctionComponent = () => {
  const t = useTranslations('NavLinks')
  const router = useRouter()
  const pathname = usePathname()
  const locale = useLocale()
  const [isMenuOpen, setMenuOpen] = useState(false)
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const desktopNavRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!getSupabaseConfig() || !hasSupabaseAuthCookie()) return

    let active = true
    let unsubscribe: (() => void) | null = null

    void import('@/src/lib/supabase/client').then(
      ({ createSupabaseBrowserClient }) => {
        if (!active) return
        const supabase = createSupabaseBrowserClient()

        void supabase.auth.getSession().then(({ data }) => {
          if (active) {
            setIsSignedIn(Boolean(data.session))
          }
        })

        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((_event, session) => {
          if (active) {
            setIsSignedIn(Boolean(session))
          }
        })
        unsubscribe = () => subscription.unsubscribe()
      }
    )

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [])

  const handleSignOut = async () => {
    if (isSigningOut || !getSupabaseConfig()) return
    setIsSigningOut(true)
    setOpenGroup(null)
    setMenuOpen(false)

    try {
      const { createSupabaseBrowserClient } =
        await import('@/src/lib/supabase/client')
      const supabase = createSupabaseBrowserClient()
      await supabase.auth.signOut()
      setIsSignedIn(false)

      if (pathname.startsWith('/blog/editor')) {
        router.push('/blog')
      } else if (
        pathname.startsWith('/transcribe') ||
        pathname.startsWith('/translate')
      ) {
        router.push('/about')
      }
      router.refresh()
    } finally {
      setIsSigningOut(false)
    }
  }

  useEffect(() => {
    if (!openGroup) return

    const handlePointerDown = (event: MouseEvent) => {
      if (
        desktopNavRef.current &&
        !desktopNavRef.current.contains(event.target as Node)
      ) {
        setOpenGroup(null)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenGroup(null)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [openGroup])

  useEffect(() => {
    if (!isMenuOpen) return

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false)
      }
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('touchstart', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('touchstart', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [isMenuOpen])

  const toggleLocale = () => {
    const newLocale = locale === 'en' ? 'jp' : 'en'
    router.replace(pathname, { locale: newLocale })
  }

  const isActive = (url: string) => {
    if (url === 'about') {
      return pathname === '/' || pathname === '/about'
    }
    return pathname === `/${url}` || pathname.startsWith(`/${url}/`)
  }

  const renderLink = ({ url, text }: NavLinkItem, className?: string) => {
    const active = isActive(url)
    return (
      <Link
        key={url}
        href={`/${locale}/${url}`}
        prefetch={
          url === 'transcribe' ||
          url === 'translate' ||
          url === 'blog' ||
          url === 'travel'
            ? false
            : undefined
        }
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          setMenuOpen(false)
          setOpenGroup(null)
        }}
        className={
          className ??
          `flex min-h-11 items-center rounded-sm py-1 text-sm lg:inline-flex lg:min-h-0 ${focusRing} ${
            active
              ? 'text-accent underline decoration-2 underline-offset-4'
              : 'text-muted hover:text-ink'
          }`
        }
      >
        {t(text)}
      </Link>
    )
  }

  return (
    <header
      ref={headerRef}
      className="fixed inset-x-0 top-0 z-50 border-b border-raised bg-canvas/85 backdrop-blur-md"
    >
      <nav className="mx-auto flex h-14 max-w-screen-lg items-center gap-3 px-4">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <Link
            href={`/${locale}`}
            onClick={() => {
              setMenuOpen(false)
              setOpenGroup(null)
            }}
            className={`font-display min-w-0 truncate rounded-sm text-base text-ink transition-colors hover:text-accent ${focusRing}`}
          >
            {t('title')}
          </Link>
          <CatMascot size="sm" />
        </div>

        <div ref={desktopNavRef} className="hidden items-center gap-5 lg:flex">
          {navEntries.map((entry) => {
            if (!isNavGroup(entry)) {
              return renderLink(entry)
            }

            const groupActive = entry.items.some((item) => isActive(item.url))
            const isOpen = openGroup === entry.group

            return (
              <div key={entry.group} className="relative">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  onClick={() =>
                    setOpenGroup((current) =>
                      current === entry.group ? null : entry.group
                    )
                  }
                  className={`inline-flex cursor-pointer items-center gap-1 rounded-sm py-1 text-sm ${focusRing} ${
                    groupActive
                      ? 'text-accent underline decoration-2 underline-offset-4'
                      : isOpen
                        ? 'text-ink'
                        : 'text-muted hover:text-ink'
                  }`}
                >
                  <span>{t(entry.group)}</span>
                  <ChevronDownIcon open={isOpen} />
                </button>

                {isOpen && (
                  <div
                    role="menu"
                    aria-label={t(entry.group)}
                    className="absolute left-0 top-full mt-2 min-w-44 rounded-lg border border-raised bg-surface py-1.5 shadow-xl"
                  >
                    {entry.items.map((item) => {
                      const active = isActive(item.url)
                      return (
                        <Link
                          key={item.url}
                          role="menuitem"
                          href={`/${locale}/${item.url}`}
                          prefetch={
                            item.url === 'transcribe' ||
                            item.url === 'translate' ||
                            item.url === 'blog' ||
                            item.url === 'travel'
                              ? false
                              : undefined
                          }
                          aria-current={active ? 'page' : undefined}
                          onClick={() => setOpenGroup(null)}
                          className={`block px-3.5 py-2 text-sm transition-colors ${focusRing} ${
                            active
                              ? 'bg-raised/40 font-medium text-accent'
                              : 'text-muted hover:bg-raised/60 hover:text-ink'
                          }`}
                        >
                          {t(item.text)}
                        </Link>
                      )
                    })}
                    {entry.group === 'personal' && isSignedIn && (
                      <div className="mt-1.5 border-t border-raised pt-1.5">
                        <button
                          type="button"
                          role="menuitem"
                          disabled={isSigningOut}
                          onClick={() => {
                            void handleSignOut()
                          }}
                          className={`block w-full cursor-pointer px-3.5 py-2 text-left text-sm text-muted transition-colors hover:bg-raised/60 hover:text-down disabled:opacity-50 ${focusRing}`}
                        >
                          {t('signOut')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
          <LocaleToggle locale={locale} toggleLocale={toggleLocale} />
        </div>

        <button
          type="button"
          className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-sm px-2 text-sm text-ink lg:hidden ${focusRing}`}
          aria-label={isMenuOpen ? t('closeMenu') : t('menu')}
          aria-expanded={isMenuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {isMenuOpen ? t('closeMenu') : t('menu')}
        </button>
      </nav>

      {isMenuOpen && (
        <>
          <div
            aria-hidden="true"
            onClick={() => setMenuOpen(false)}
            className="fixed inset-x-0 bottom-0 top-14 bg-black/55 backdrop-blur-[2px] lg:hidden"
          />
          <div className="relative max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-t border-raised bg-canvas px-4 py-2 shadow-2xl lg:hidden">
            <div className="flex flex-col gap-0.5">
              {primaryNavLinks.map((item) => renderLink(item))}
            </div>

            <div className="mt-2 border-t border-raised pt-2.5">
              <p className="pb-1 text-xs font-medium tracking-wider text-muted/80 uppercase">
                {t('personal')}
              </p>
              <div className="ml-1 flex flex-col gap-0.5 border-l border-raised pl-3">
                {personalNavLinks.map((item) => renderLink(item))}
              </div>
            </div>

            <div className="mt-2 border-t border-raised pt-2.5">
              <p className="pb-1 text-xs font-medium tracking-wider text-muted/80 uppercase">
                {t('tools')}
              </p>
              <div className="ml-1 flex flex-col gap-0.5 border-l border-raised pl-3">
                {toolsNavLinks.map((item) => renderLink(item))}
              </div>
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-raised pt-2">
              <LocaleToggle locale={locale} toggleLocale={toggleLocale} />
              {isSignedIn && (
                <button
                  type="button"
                  disabled={isSigningOut}
                  onClick={() => {
                    void handleSignOut()
                  }}
                  className={`inline-flex min-h-11 cursor-pointer items-center rounded-sm px-2.5 text-sm text-muted hover:text-down disabled:opacity-50 ${focusRing}`}
                >
                  {t('signOut')}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </header>
  )
}

export default NavBar
