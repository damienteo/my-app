'use client'

import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import PageContainer from '../components/layout/PageContainer'
import { focusRing } from '../components/common/classes'
import WeatherSection from '../components/views/dailyChecks/WeatherSection'
import MarketPulseSection from '../components/views/dailyChecks/MarketPulseSection'
import ForexSection from '../components/views/dailyChecks/ForexSection'
import {
  PRICE_PERIODS,
  type PricePeriod,
} from '../components/views/dailyChecks/priceSeries'

function formatUpdatedTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

const DailyChecksClient = () => {
  const t = useTranslations('DailyChecksPage')
  const [period, setPeriod] = useState<PricePeriod>('1month')
  const [refreshKey, setRefreshKey] = useState(0)
  const [lastUpdated, setLastUpdated] = useState(() =>
    formatUpdatedTime(new Date())
  )

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1)
    setLastUpdated(formatUpdatedTime(new Date()))
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <header className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_top_left,rgba(23,97,255,0.14),transparent_60%)] pb-4 pt-1">
          <div className="flex flex-col justify-between gap-4 border-b border-raised pb-4 sm:flex-row sm:items-end">
            <div>
              <div className="mb-1 flex items-center gap-2 text-xs font-medium tracking-wider text-muted uppercase">
                <span className="inline-block h-2 w-2 rounded-full bg-up" />
                <span>{t('briefing')}</span>
                <span>•</span>
                <span className="font-mono normal-case">
                  {t('updatedAt', { time: lastUpdated })}
                </span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight text-ink">
                {t('title')}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="inline-flex w-fit items-center rounded-lg bg-surface p-1 text-xs ring-1 ring-raised"
                role="group"
                aria-label={t('marketPulse.title')}
              >
                {PRICE_PERIODS.map((item) => {
                  const active = period === item
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setPeriod(item)}
                      aria-pressed={active}
                      className={`rounded-md px-3 py-1.5 font-medium transition ${focusRing} ${
                        active
                          ? 'bg-accent text-white shadow-sm'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {t(`shortPeriods.${item}`)}
                    </button>
                  )
                })}
              </div>

              <button
                type="button"
                onClick={handleRefresh}
                className={`inline-flex items-center gap-1.5 rounded-lg bg-surface px-3 py-2 text-xs font-medium text-ink ring-1 ring-raised transition hover:ring-accent ${focusRing}`}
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
          </div>
        </header>

        <WeatherSection refreshKey={refreshKey} />
        <MarketPulseSection period={period} refreshKey={refreshKey} />
        <ForexSection refreshKey={refreshKey} />
      </div>
    </PageContainer>
  )
}

export default DailyChecksClient
