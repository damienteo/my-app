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

const DailyChecksClient = () => {
  const t = useTranslations('DailyChecksPage')
  const [period, setPeriod] = useState<PricePeriod>('1month')

  return (
    <PageContainer>
      <div className="space-y-6">
        <header className="flex flex-col justify-between gap-4 border-b border-raised pb-4 sm:flex-row sm:items-end">
          <div>
            <div className="mb-1 flex items-center gap-2 text-xs font-medium tracking-wider text-muted uppercase">
              <span className="inline-block h-2 w-2 rounded-full bg-up" />
              <span>{t('briefing')}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-ink">
              {t('title')}
            </h1>
          </div>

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
        </header>

        <WeatherSection />
        <MarketPulseSection period={period} />
        <ForexSection />
      </div>
    </PageContainer>
  )
}

export default DailyChecksClient
