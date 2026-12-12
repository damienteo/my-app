'use client'

import React, { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import PageContainer from '../components/layout/PageContainer'
import { focusRing } from '../components/common/classes'
import WeatherSection from '../components/views/dailyChecks/WeatherSection'
import MarketPulseSection from '../components/views/dailyChecks/MarketPulseSection'
import ForexSection from '../components/views/dailyChecks/ForexSection'

function formatUpdatedTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const UpdatedBadge = ({ refreshKey }: { refreshKey: number }) => {
  const t = useTranslations('DailyChecksPage')
  const [lastUpdated, setLastUpdated] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (!cancelled) {
        setLastUpdated(formatUpdatedTime(new Date()))
      }
    })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  if (!lastUpdated) return null
  return (
    <>
      <span>•</span>
      <span className="font-mono normal-case">
        {t('updatedAt', { time: lastUpdated })}
      </span>
    </>
  )
}

const DailyChecksClient = () => {
  const t = useTranslations('DailyChecksPage')
  const [refreshKey, setRefreshKey] = useState(0)

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1)
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <header className="relative overflow-hidden rounded-2xl border border-raised bg-[radial-gradient(ellipse_at_top_left,rgba(23,97,255,0.14),transparent_60%)] px-5 py-5 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-medium tracking-wider text-muted uppercase">
                <span className="inline-block h-2 w-2 rounded-full bg-up" />
                <span>{t('briefing')}</span>
                <UpdatedBadge refreshKey={refreshKey} />
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-ink">
                {t('title')}
              </h1>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              className={`inline-flex min-h-11 w-fit shrink-0 items-center gap-1.5 rounded-lg bg-surface px-3.5 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent sm:min-h-9 ${focusRing}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-3.5 w-3.5"
                aria-hidden="true"
              >
                <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
                <path d="M21 3v5h-5" />
              </svg>
              {t('refresh')}
            </button>
          </div>
        </header>

        <WeatherSection refreshKey={refreshKey} />
        <ForexSection refreshKey={refreshKey} />
        <MarketPulseSection refreshKey={refreshKey} />
      </div>
    </PageContainer>
  )
}

export default DailyChecksClient
