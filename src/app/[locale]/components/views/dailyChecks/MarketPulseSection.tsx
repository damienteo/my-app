'use client'

import React, { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { focusRing, surfaceCard } from '../../common/classes'
import Sparkline from './Sparkline'
import {
  PRICE_PERIODS,
  applyLatestPrice,
  chartDomain,
  formatChartDate,
  formatMoney,
  formatSignedMoney,
  formatSignedPercent,
  isRateLimitError,
  priceSeries,
  type ChartPoint,
  type PricePeriod,
  type PriceSeriesId,
} from './priceSeries'

const PriceLineChart = dynamic(() => import('./PriceLineChart'), {
  ssr: false,
  loading: () => <div className="h-[300px]" />,
})

type SeriesData = {
  current: {
    price: number
    change: number
    changePercent: number
  }
  historical: ChartPoint[]
  source?: string
  timestamp?: string
}

type AssetState = {
  data: SeriesData | null
  loading: boolean
  error: string | null
}

type AssetStateMap = Record<PriceSeriesId, AssetState>

const INITIAL_STATE: AssetStateMap = {
  sp500: { data: null, loading: true, error: null },
  gold: { data: null, loading: true, error: null },
  bitcoin: { data: null, loading: true, error: null },
}

const MarketPulseSection = ({ refreshKey = 0 }: { refreshKey?: number }) => {
  const t = useTranslations('DailyChecksPage')
  const [period, setPeriod] = useState<PricePeriod>('1month')
  const [selectedId, setSelectedId] = useState<PriceSeriesId>('sp500')
  const [assets, setAssets] = useState<AssetStateMap>(INITIAL_STATE)
  const generationRef = useRef(0)
  const periodCacheRef = useRef<Map<PricePeriod, AssetStateMap>>(new Map())
  const latestPriceRef = useRef<
    Partial<Record<PriceSeriesId, { price: number; timestamp: number }>>
  >({})
  const lastRefreshKeyRef = useRef(refreshKey)

  useEffect(() => {
    if (lastRefreshKeyRef.current !== refreshKey) {
      lastRefreshKeyRef.current = refreshKey
      periodCacheRef.current.clear()
      latestPriceRef.current = {}
    }

    const syncMapWithLatest = (map: AssetStateMap): AssetStateMap => ({
      sp500: map.sp500.data
        ? {
            ...map.sp500,
            data: applyLatestPrice(
              map.sp500.data,
              latestPriceRef.current.sp500
            ),
          }
        : map.sp500,
      gold: map.gold.data
        ? {
            ...map.gold,
            data: applyLatestPrice(map.gold.data, latestPriceRef.current.gold),
          }
        : map.gold,
      bitcoin: map.bitcoin.data
        ? {
            ...map.bitcoin,
            data: applyLatestPrice(
              map.bitcoin.data,
              latestPriceRef.current.bitcoin
            ),
          }
        : map.bitcoin,
    })

    const cached = periodCacheRef.current.get(period)
    if (cached) {
      setAssets(syncMapWithLatest(cached))
      return
    }

    const abortController = new AbortController()
    const generation = ++generationRef.current

    setAssets((prev) => ({
      sp500: { ...prev.sp500, loading: true, error: null },
      gold: { ...prev.gold, loading: true, error: null },
      bitcoin: { ...prev.bitcoin, loading: true, error: null },
    }))

    priceSeries.forEach((series) => {
      const fetchOne = async () => {
        try {
          const res = await fetch(series.url(period), {
            signal: abortController.signal,
          })
          if (!res.ok) {
            throw new Error(series.fetchError)
          }
          const body = (await res.json()) as SeriesData
          if (
            !abortController.signal.aborted &&
            generation === generationRef.current
          ) {
            const bodyTs = body.timestamp
              ? Date.parse(body.timestamp)
              : Date.now()
            const existingLatest = latestPriceRef.current[series.id]
            if (!existingLatest || bodyTs >= existingLatest.timestamp) {
              latestPriceRef.current[series.id] = {
                price: body.current.price,
                timestamp: Number.isFinite(bodyTs) ? bodyTs : Date.now(),
              }
            }

            setAssets((prev) => {
              const synced = syncMapWithLatest({
                ...prev,
                [series.id]: { data: body, loading: false, error: null },
              })
              if (
                synced.sp500.data &&
                !synced.sp500.loading &&
                synced.gold.data &&
                !synced.gold.loading &&
                synced.bitcoin.data &&
                !synced.bitcoin.loading
              ) {
                periodCacheRef.current.set(period, synced)
              }
              return synced
            })
          }
        } catch (err) {
          if (
            err instanceof Error &&
            err.name !== 'AbortError' &&
            !abortController.signal.aborted &&
            generation === generationRef.current
          ) {
            setAssets((prev) => ({
              ...prev,
              [series.id]: {
                ...prev[series.id],
                loading: false,
                error: err.message,
              },
            }))
          }
        }
      }

      void fetchOne()
    })

    return () => {
      abortController.abort()
    }
  }, [period, refreshKey])

  const selectedConfig =
    priceSeries.find((s) => s.id === selectedId) ?? priceSeries[0]
  const selectedAsset = assets[selectedConfig.id]

  return (
    <section className="space-y-4">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-ink">
            {t('marketPulse.title')}
          </h2>
          <p className="text-xs text-muted">{t('marketPulse.subtitle')}</p>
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
                className={`min-h-11 min-w-11 rounded-md px-3 py-1.5 font-medium transition sm:min-h-8 sm:min-w-0 ${focusRing} ${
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
      </div>

      {/* 3-Up Asset Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {priceSeries.map((series) => {
          const state = assets[series.id]
          const isSelected = selectedConfig.id === series.id
          const data = state.data
          const positive = (data?.current.change ?? 0) >= 0

          return (
            <button
              key={series.id}
              type="button"
              onClick={() => setSelectedId(series.id)}
              aria-pressed={isSelected}
              className={`${surfaceCard} p-4 text-left transition ${focusRing} ${
                isSelected ? 'ring-2 ring-accent' : 'hover:ring-gray-500/60'
              }`}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-2 w-2 rounded-full"
                    style={{ backgroundColor: series.accentColor }}
                  />
                  <span className="rounded-md bg-raised px-2 py-0.5 font-mono text-xs font-semibold text-ink">
                    {series.symbol}
                  </span>
                  <span className="text-sm font-semibold text-ink">
                    {t(`${series.id}.title`)}
                  </span>
                </div>
                {data ? (
                  <span
                    className={`rounded-full bg-raised px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      positive ? 'text-up' : 'text-down'
                    }`}
                  >
                    {formatSignedPercent(data.current.changePercent)}
                  </span>
                ) : null}
              </div>

              {state.loading && !data ? (
                <div className="flex animate-pulse items-end justify-between gap-3 py-1 motion-reduce:animate-none">
                  <div className="space-y-2">
                    <div className="h-6 w-24 rounded bg-raised" />
                    <div className="h-3 w-16 rounded bg-raised" />
                  </div>
                  <div className="h-9 w-24 rounded bg-raised" />
                </div>
              ) : state.error && !data ? (
                <p className="py-3 text-xs text-down">
                  {isRateLimitError(state.error)
                    ? t('price.rateLimitError')
                    : t(`${series.id}.error`)}
                </p>
              ) : data ? (
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="font-mono text-xl font-bold text-ink tabular-nums">
                      {formatMoney(data.current.price, series.withDollar)}
                    </p>
                    <p
                      className={`mt-0.5 font-mono text-xs tabular-nums ${
                        positive ? 'text-up' : 'text-down'
                      }`}
                    >
                      {formatSignedMoney(
                        data.current.change,
                        series.withDollar
                      )}
                    </p>
                  </div>
                  <div className="w-24 shrink-0">
                    <Sparkline
                      data={data.historical}
                      stroke={
                        positive ? 'var(--color-up)' : 'var(--color-down)'
                      }
                    />
                  </div>
                </div>
              ) : null}
            </button>
          )
        })}
      </div>

      {/* Focused Deep-Dive Chart */}
      <div className={`${surfaceCard} relative p-5`}>
        {selectedAsset.loading && selectedAsset.data ? (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-canvas/50 backdrop-blur-[1px]">
            <div className="flex items-center gap-2.5 rounded-lg bg-surface px-4 py-2.5 ring-1 ring-raised">
              <div className="h-4 w-4 animate-spin rounded-full border-2 border-accent border-t-transparent" />
              <span className="text-xs text-muted">
                {t(`${selectedConfig.id}.loading`)}
              </span>
            </div>
          </div>
        ) : null}

        {selectedAsset.loading && !selectedAsset.data ? (
          <div className="animate-pulse space-y-4 motion-reduce:animate-none">
            <div className="flex items-center justify-between">
              <div className="h-5 w-40 rounded bg-raised" />
              <div className="h-7 w-32 rounded bg-raised" />
            </div>
            <div className="h-[300px] rounded-xl bg-raised/50" />
          </div>
        ) : selectedAsset.error && !selectedAsset.data ? (
          <div className="flex h-[200px] flex-col items-center justify-center text-center">
            {isRateLimitError(selectedAsset.error) ? (
              <>
                <p className="mb-1 text-sm font-medium text-yellow-400">
                  {t('price.rateLimitError')}
                </p>
                <p className="text-xs text-muted">
                  {t('price.rateLimitMessage')}
                </p>
              </>
            ) : (
              <p className="text-sm text-down">
                {selectedAsset.error || t(`${selectedConfig.id}.error`)}
              </p>
            )}
          </div>
        ) : selectedAsset.data ? (
          <>
            <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: selectedConfig.accentColor }}
                />
                <span className="rounded-md bg-raised px-2.5 py-1 font-mono text-xs font-semibold text-ink">
                  {selectedConfig.symbol}
                </span>
                <div>
                  <h3 className="text-base font-semibold text-ink">
                    {t(`${selectedConfig.id}.title`)}
                  </h3>
                  {selectedAsset.data.source ? (
                    <p className="text-xs text-muted">
                      {t('price.dataSource')}: {selectedAsset.data.source}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-2xl font-bold text-ink tabular-nums">
                  {formatMoney(
                    selectedAsset.data.current.price,
                    selectedConfig.withDollar
                  )}
                </span>
                <span
                  className={`font-mono text-sm font-semibold tabular-nums ${
                    selectedAsset.data.current.change >= 0
                      ? 'text-up'
                      : 'text-down'
                  }`}
                >
                  {formatSignedMoney(
                    selectedAsset.data.current.change,
                    selectedConfig.withDollar
                  )}{' '}
                  (
                  {formatSignedPercent(
                    selectedAsset.data.current.changePercent
                  )}
                  )
                </span>
              </div>
            </div>

            {selectedAsset.data.historical.length > 0 ? (
              <PriceLineChart
                data={selectedAsset.data.historical}
                formatDate={formatChartDate}
                formatValue={(value) =>
                  formatMoney(value, selectedConfig.withDollar)
                }
                domain={chartDomain(selectedAsset.data.historical)}
                stroke={selectedConfig.accentColor}
              />
            ) : (
              <p className="py-12 text-center text-sm text-muted">
                {t('price.noHistoricalData')}
              </p>
            )}
          </>
        ) : null}
      </div>
    </section>
  )
}

export default React.memo(MarketPulseSection)
