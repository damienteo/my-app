'use client'

import React, { useEffect, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import { resolveTravelMediaUrls } from '../../../lib/travel/cloudinary'
import type {
  TravelMediaItem,
  TravelPinDisplay,
} from '../../../lib/travel/types'

interface TripDrawerProps {
  pin: TravelPinDisplay | null
  items: TravelMediaItem[]
  isLoading: boolean
  cloudinaryCloudName: string | null
  onClose: () => void
  onOpenStory: (items: TravelMediaItem[], startIndex: number) => void
}

const PAGE_SIZE = 24

function formatDateRange(
  startIso: string,
  endIso: string,
  locale: string
): string {
  const intlLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const start = new Date(startIso)
  const end = new Date(endIso)
  if (Number.isNaN(start.getTime())) return ''

  const fmt = new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })

  if (
    Number.isNaN(end.getTime()) ||
    start.toISOString().slice(0, 10) === end.toISOString().slice(0, 10)
  ) {
    return fmt.format(start)
  }

  return `${fmt.format(start)} – ${fmt.format(end)}`
}

function formatShortDate(iso: string, locale: string): string {
  const intlLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(d)
}

const TripDrawer: React.FunctionComponent<TripDrawerProps> = ({
  pin,
  items,
  isLoading,
  cloudinaryCloudName,
  onClose,
  onOpenStory,
}) => {
  const t = useTranslations('TravelPage')
  const locale = useLocale()
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE)

  useEffect(() => {
    if (!pin) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [pin, onClose])

  if (!pin) return null

  const relatedHref = pin.relatedPostSlug
    ? pin.relatedPostSlug.startsWith('animals:')
      ? `/${locale}/animals`
      : `/${locale}/blog/${pin.relatedPostSlug}`
    : null
  const isAnimalsLink = Boolean(pin.relatedPostSlug?.startsWith('animals:'))
  const visibleItems = items.slice(0, visibleCount)
  const remaining = Math.max(0, items.length - visibleItems.length)

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/60 backdrop-blur-[2px] sm:items-stretch sm:justify-end"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="trip-drawer-title"
        className="flex h-[85dvh] w-full flex-col rounded-t-2xl border-t border-raised bg-surface text-ink shadow-2xl sm:h-full sm:max-w-md sm:rounded-none sm:border-l sm:border-t-0"
      >
        {/* Mobile sheet handle */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-raised sm:hidden"
        />

        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-raised px-5 py-4">
          <div className="min-w-0">
            <p className="font-mono text-xs uppercase tracking-wider text-blue-400">
              {pin.country}
            </p>
            <h2
              id="trip-drawer-title"
              className="truncate text-xl font-bold text-ink"
            >
              {pin.city}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {formatDateRange(pin.startDate, pin.endDate, locale)} ·{' '}
              {t('storyCount', { count: pin.storyCount })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('closeDrawer')}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-raised bg-canvas text-muted transition hover:border-accent hover:text-ink ${focusRing}`}
          >
            ✕
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {pin.notes && (
            <p className="mb-4 text-sm leading-relaxed text-muted">
              {pin.notes}
            </p>
          )}

          {relatedHref && (
            <div className="mb-4">
              <Link
                href={relatedHref}
                className={`inline-flex items-center gap-1.5 rounded-full border border-blue-500/40 bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-300 transition hover:border-blue-400 hover:bg-blue-500/20 ${focusRing}`}
              >
                <span>
                  {isAnimalsLink ? t('relatedAnimals') : t('relatedBlog')}
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          )}

          {/* 9:16 Vertical Story Grid */}
          {isLoading ? (
            <div
              aria-label={t('loadingStories')}
              className="grid grid-cols-2 gap-3"
            >
              {Array.from({ length: Math.min(6, pin.storyCount) }).map(
                (_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[9/16] w-full animate-pulse rounded-xl border border-raised bg-canvas/80"
                  />
                )
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                {visibleItems.map((item, index) => {
                  const { mediaUrl, posterUrl } = resolveTravelMediaUrls(
                    item,
                    cloudinaryCloudName
                  )
                  const [gradFrom, gradTo] = item.mockGradient ?? [
                    '#0f172a',
                    '#1d4ed8',
                  ]

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onOpenStory(items, index)}
                      className={`group relative aspect-[9/16] w-full overflow-hidden rounded-xl border border-raised bg-canvas text-left transition hover:border-accent ${focusRing}`}
                    >
                      {item.mediaType === 'video' ? (
                        posterUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={posterUrl}
                            alt={item.landmark}
                            loading="lazy"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div
                            className="h-full w-full"
                            style={{
                              background: `linear-gradient(155deg, ${gradFrom}, ${gradTo})`,
                            }}
                          />
                        )
                      ) : mediaUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={mediaUrl}
                          alt={item.landmark}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div
                          className="relative flex h-full w-full flex-col items-center justify-center p-3 text-center"
                          style={{
                            background: `linear-gradient(155deg, ${gradFrom}, ${gradTo})`,
                          }}
                        >
                          <span
                            aria-hidden="true"
                            className="mb-2 inline-block h-2.5 w-2.5 rotate-45 border border-white/70 bg-[#1761FF]"
                          />
                          <span className="font-mono text-[10px] uppercase tracking-widest text-white/75">
                            {t('samplePreview')}
                          </span>
                        </div>
                      )}

                      {item.mediaType === 'video' && (
                        <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white backdrop-blur-sm">
                          ▶ {t('videoBadge')}
                        </span>
                      )}

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-2.5 pt-8">
                        <p className="truncate text-xs font-semibold text-white">
                          {item.landmark}
                        </p>
                        <p className="mt-0.5 text-[10px] text-gray-300">
                          {formatShortDate(item.capturedAt, locale)}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {item.tags.slice(0, 2).map((tag) => (
                            <span
                              key={tag}
                              className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] text-white/90"
                            >
                              {t(`tags.${tag}`)}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  )
                })}
              </div>

              {remaining > 0 && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className={`rounded-full border border-raised bg-canvas px-4 py-2 text-xs font-medium text-ink transition hover:border-accent ${focusRing}`}
                  >
                    {t('showMoreStories', { count: remaining })}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </div>
  )
}

export default TripDrawer
