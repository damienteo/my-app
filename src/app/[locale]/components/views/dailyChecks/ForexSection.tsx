'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { useTranslations } from 'next-intl'
import { focusRing, surfaceCard } from '../../common/classes'
import Sparkline from './Sparkline'
import { chartDomain, formatChartDate, type ChartPoint } from './priceSeries'

const PriceLineChart = dynamic(() => import('./PriceLineChart'), {
  ssr: false,
  loading: () => <div className="h-[300px]" />,
})

const FOREX_PERIODS = ['1week', '1month', '3months'] as const
type Period = (typeof FOREX_PERIODS)[number]
type PairKey = 'usdToSgd' | 'sgdToJpy' | 'usdToJpy'

interface ForexData {
  current: Record<PairKey, number>
  historical: Record<PairKey, ChartPoint[]>
}

const PAIRS: Array<{ key: PairKey; digits: number; stroke: string }> = [
  { key: 'usdToSgd', digits: 4, stroke: 'var(--color-accent)' },
  { key: 'sgdToJpy', digits: 2, stroke: '#38bdf8' },
  { key: 'usdToJpy', digits: 2, stroke: '#a78bfa' },
]

const FOREX_TIMEOUT_MS = 12_000
const FX_TARGETS_STORAGE_KEY = 'daily-checks:fx-targets'

type FxTargets = Partial<Record<PairKey, number>>

function computeSeriesDelta(points: readonly ChartPoint[]): number | null {
  if (points.length < 2) return null
  const first = points[0].value
  const last = points[points.length - 1].value
  if (first === 0) return null
  return ((last - first) / first) * 100
}

function ForexSkeleton() {
  return (
    <section
      className={`${surfaceCard} animate-pulse space-y-5 p-5 motion-reduce:animate-none`}
      aria-busy="true"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="space-y-1.5">
          <div className="h-5 w-32 rounded bg-raised" />
          <div className="h-3 w-48 rounded bg-raised" />
        </div>
        <div className="h-11 w-44 rounded-lg bg-raised sm:h-8" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-xl bg-raised/60" />
        ))}
      </div>
      <div className="space-y-3">
        <div className="h-4 w-36 rounded bg-raised" />
        <div className="h-[300px] rounded-xl bg-raised/50" />
      </div>
      <div className="border-t border-raised pt-3">
        <div className="h-3 w-56 rounded bg-raised" />
      </div>
    </section>
  )
}

const ForexSection = ({ refreshKey = 0 }: { refreshKey?: number }) => {
  const t = useTranslations('DailyChecksPage.forex')
  const pageT = useTranslations('DailyChecksPage')
  const shortPeriods = useTranslations('DailyChecksPage.shortPeriods')
  const price = useTranslations('DailyChecksPage.price')
  const [period, setPeriod] = useState<Period>('1month')
  const [selectedPair, setSelectedPair] = useState<PairKey>('usdToSgd')
  const [forex, setForex] = useState<ForexData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [localRetry, setLocalRetry] = useState(0)
  const [targets, setTargets] = useState<FxTargets>({})
  const [editingPair, setEditingPair] = useState<PairKey | null>(null)
  const [targetInput, setTargetInput] = useState('')
  const periodCacheRef = useRef<Map<Period, ForexData>>(new Map())
  const lastTriggerRef = useRef({ refreshKey, localRetry })

  useEffect(() => {
    const frameId = requestAnimationFrame(() => {
      try {
        const raw = localStorage.getItem(FX_TARGETS_STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as FxTargets
          if (parsed && typeof parsed === 'object') {
            setTargets(parsed)
          }
        }
      } catch {
        // Ignore corrupt localStorage data
      }
    })
    return () => cancelAnimationFrame(frameId)
  }, [])

  const saveTargets = (next: FxTargets) => {
    setTargets(next)
    try {
      localStorage.setItem(FX_TARGETS_STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Ignore storage quota errors
    }
  }

  const handleOpenTargetEditor = (key: PairKey, digits: number) => {
    const existing = targets[key]
    setTargetInput(
      typeof existing === 'number'
        ? existing.toFixed(digits)
        : (forex?.current[key].toFixed(digits) ?? '')
    )
    setEditingPair(key)
  }

  const handleSaveTarget = (key: PairKey) => {
    const parsed = Number.parseFloat(targetInput)
    if (!Number.isFinite(parsed) || parsed <= 0) {
      const next = { ...targets }
      delete next[key]
      saveTargets(next)
    } else {
      saveTargets({ ...targets, [key]: parsed })
    }
    setEditingPair(null)
  }

  const handleClearTarget = (key: PairKey) => {
    const next = { ...targets }
    delete next[key]
    saveTargets(next)
    setEditingPair(null)
  }

  useEffect(() => {
    if (
      lastTriggerRef.current.refreshKey !== refreshKey ||
      lastTriggerRef.current.localRetry !== localRetry
    ) {
      lastTriggerRef.current = { refreshKey, localRetry }
      periodCacheRef.current.clear()
    }

    const cached = periodCacheRef.current.get(period)
    if (cached) {
      setForex(cached)
      setError(null)
      setLoading(false)
      return
    }

    let isMounted = true
    let timedOut = false
    const abortController = new AbortController()
    const timeoutId = setTimeout(() => {
      timedOut = true
      abortController.abort()
    }, FOREX_TIMEOUT_MS)

    const fetchForex = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch(`/api/forex?period=${period}`, {
          signal: abortController.signal,
        })
        if (!res.ok) {
          throw new Error('Failed to fetch forex data')
        }
        const data = (await res.json()) as ForexData
        if (isMounted) {
          periodCacheRef.current.set(period, data)
          setForex(data)
        }
      } catch (err) {
        if (!isMounted) return
        if (timedOut) {
          setError(t('timeout'))
        } else if (err instanceof Error && err.name !== 'AbortError') {
          setError(err.message)
        }
      } finally {
        clearTimeout(timeoutId)
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    void fetchForex()

    return () => {
      isMounted = false
      clearTimeout(timeoutId)
      abortController.abort()
    }
  }, [period, refreshKey, localRetry, t])

  const activeConfig = PAIRS.find((p) => p.key === selectedPair) ?? PAIRS[0]
  const activeHistory = useMemo(
    () => (forex ? forex.historical[activeConfig.key] : []),
    [forex, activeConfig.key]
  )
  const activeDomain = useMemo(
    () => chartDomain(activeHistory),
    [activeHistory]
  )
  const formatActiveValue = useCallback(
    (value: number) => value.toFixed(activeConfig.digits),
    [activeConfig.digits]
  )

  if (loading && !forex) {
    return <ForexSkeleton />
  }

  if (error && !forex) {
    return (
      <section className={`${surfaceCard} flex flex-col items-start gap-3 p-6`}>
        <div>
          <h2 className="text-lg font-semibold text-ink">{t('title')}</h2>
          <p className="mt-1 text-sm text-down">{error || t('error')}</p>
        </div>
        <button
          type="button"
          onClick={() => setLocalRetry((n) => n + 1)}
          className={`rounded-lg bg-raised px-3.5 py-1.5 text-xs font-medium text-ink ring-1 ring-gray-600 transition hover:ring-accent ${focusRing}`}
        >
          {pageT('retry')}
        </button>
      </section>
    )
  }

  if (!forex) return null

  return (
    <section className={`${surfaceCard} relative space-y-5 p-5`}>
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-semibold text-ink">{t('title')}</h2>
          <p className="text-xs text-muted">{t('subtitle')}</p>
        </div>

        <div className="inline-flex w-fit rounded-lg bg-canvas p-0.5 text-xs ring-1 ring-raised">
          {FOREX_PERIODS.map((item) => {
            const active = period === item
            return (
              <button
                key={item}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriod(item)}
                className={`min-h-11 min-w-11 rounded-md px-3 py-1 transition sm:min-h-8 sm:min-w-0 ${focusRing} ${
                  active
                    ? 'bg-raised font-medium text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {shortPeriods(item)}
              </button>
            )
          })}
        </div>
      </div>

      {/* Selectable Rate Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {PAIRS.map(({ key, digits }) => {
          const isSelected = selectedPair === key
          const history = forex.historical[key]
          const delta = computeSeriesDelta(history)
          const positive = (delta ?? 0) >= 0
          const currentRate = forex.current[key]
          const targetRate = targets[key]
          const targetHit =
            typeof targetRate === 'number' &&
            targetRate > 0 &&
            currentRate >= targetRate
          const isEditingTarget = editingPair === key

          return (
            <div
              key={key}
              className={`rounded-xl bg-raised/60 ring-1 transition ${
                targetHit
                  ? 'ring-2 ring-emerald-400/80'
                  : isSelected
                    ? 'ring-2 ring-accent'
                    : 'ring-raised hover:ring-gray-500/60'
              }`}
            >
              <button
                type="button"
                onClick={() => setSelectedPair(key)}
                aria-pressed={isSelected}
                className={`w-full rounded-t-xl p-4 pb-3 text-left ${focusRing}`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-muted">
                    {t(`rates.${key}`)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {targetHit ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-up ring-1 ring-emerald-500/30">
                        {t('targetHit')}
                      </span>
                    ) : null}
                    {delta !== null ? (
                      <span
                        className={`font-mono font-semibold tabular-nums ${
                          positive ? 'text-up' : 'text-down'
                        }`}
                      >
                        {positive ? '+' : ''}
                        {delta.toFixed(2)}%
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="flex items-end justify-between gap-3">
                  <span className="font-mono text-2xl font-bold text-ink tabular-nums">
                    {currentRate.toFixed(digits)}
                  </span>
                  <div className="w-20 shrink-0">
                    <Sparkline
                      data={history}
                      stroke={
                        positive ? 'var(--color-up)' : 'var(--color-down)'
                      }
                      width={80}
                      height={26}
                      className="h-7 w-full"
                    />
                  </div>
                </div>
              </button>

              <div className="flex items-center justify-between gap-2 border-t border-raised/80 px-4 py-2 text-xs">
                {isEditingTarget ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      handleSaveTarget(key)
                    }}
                    className="flex w-full items-center gap-1.5"
                  >
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={targetInput}
                      onChange={(e) => setTargetInput(e.target.value)}
                      placeholder={t('targetPlaceholder')}
                      aria-label={t('targetInputLabel', {
                        pair: t(`rates.${key}`),
                      })}
                      className={`min-w-0 flex-1 rounded-md bg-canvas px-2 py-1 font-mono text-xs text-ink ring-1 ring-raised ${focusRing}`}
                    />
                    <button
                      type="submit"
                      aria-label={t('saveTarget')}
                      className={`rounded-md bg-accent px-2 py-1 text-xs font-medium text-white ${focusRing}`}
                    >
                      ✓
                    </button>
                    <button
                      type="button"
                      aria-label={t('clearTarget')}
                      onClick={() => handleClearTarget(key)}
                      className={`rounded-md bg-raised px-2 py-1 text-xs text-muted hover:text-ink ${focusRing}`}
                    >
                      ×
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenTargetEditor(key, digits)}
                      className={`inline-flex min-h-10 items-center py-1 text-left font-mono text-xs transition hover:text-ink sm:min-h-0 sm:py-0 sm:text-[11px] ${
                        targetHit ? 'font-medium text-up' : 'text-muted'
                      } ${focusRing}`}
                    >
                      {typeof targetRate === 'number'
                        ? t('targetValue', {
                            value: targetRate.toFixed(digits),
                          })
                        : t('setTarget')}
                    </button>
                    {typeof targetRate === 'number' ? (
                      <button
                        type="button"
                        aria-label={t('clearTarget')}
                        onClick={() => handleClearTarget(key)}
                        className={`rounded px-1 text-[11px] text-muted hover:text-ink ${focusRing}`}
                      >
                        ×
                      </button>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>

      {/* Focused Forex Chart */}
      <div>
        <div className="mb-3 flex items-center justify-between text-xs text-muted">
          <span className="text-sm font-semibold text-ink">
            {t(`rates.${activeConfig.key}`)}
          </span>
          {loading ? <span>{t('loading')}</span> : null}
        </div>

        {activeHistory.length > 0 ? (
          <PriceLineChart
            data={activeHistory}
            formatDate={formatChartDate}
            formatValue={formatActiveValue}
            domain={activeDomain}
            stroke={activeConfig.stroke}
          />
        ) : (
          <p className="py-8 text-center text-sm text-muted">
            {price('noHistoricalData')}
          </p>
        )}
      </div>

      {forex.historical.usdToSgd.length > 0 ? (
        <p className="border-t border-raised pt-3 text-xs text-muted">
          {t('dataAvailability', {
            count: forex.historical.usdToSgd.length,
            startDate: formatChartDate(forex.historical.usdToSgd[0].date),
            endDate: formatChartDate(
              forex.historical.usdToSgd[forex.historical.usdToSgd.length - 1]
                .date
            ),
          })}
        </p>
      ) : null}
    </section>
  )
}

export default React.memo(ForexSection)
