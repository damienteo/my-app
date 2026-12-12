'use client'

import React, { useEffect, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { focusRing, surfaceCard } from '../../common/classes'
import type { RainAlertSummary } from '@/utils/weather/rainAlert'
import WeatherIcon from './WeatherIcon'

interface ForecastSide {
  temp: number | null
  tempMin: number | null
  tempMax: number | null
  description: string
  icon: string
}

interface WeatherData {
  current: {
    temp: number
    feelsLike: number
    humidity: number
    description: string
    icon: string
    windSpeed: number
    pressure: number
    visibility: number
  }
  rainAlert?: RainAlertSummary
  forecast: Array<{
    date: string
    day: ForecastSide
    night: ForecastSide
    tempMin: number | null
    tempMax: number | null
  }>
}

type ForecastMode = 'day' | 'night'

function WeatherSkeleton() {
  return (
    <section
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
      aria-busy="true"
    >
      <div
        className={`${surfaceCard} animate-pulse p-5 motion-reduce:animate-none lg:col-span-5`}
      >
        <div className="h-3 w-28 rounded bg-raised" />
        <div className="mt-4 h-10 w-24 rounded bg-raised" />
        <div className="mt-2 h-3 w-32 rounded bg-raised" />
        <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-raised pt-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-raised/70" />
          ))}
        </div>
      </div>
      <div
        className={`${surfaceCard} animate-pulse p-5 motion-reduce:animate-none lg:col-span-7`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="h-4 w-32 rounded bg-raised" />
          <div className="h-7 w-24 rounded-lg bg-raised" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-xl bg-raised/60" />
          ))}
        </div>
      </div>
    </section>
  )
}

const WeatherSection = ({ refreshKey = 0 }: { refreshKey?: number }) => {
  const t = useTranslations('DailyChecksPage.weather')
  const locale = useLocale()
  const dateLocale = locale === 'jp' ? 'ja-JP' : 'en-US'
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<ForecastMode>('day')

  useEffect(() => {
    let activeController: AbortController | null = null

    const fetchWeather = async () => {
      activeController?.abort()
      const controller = new AbortController()
      activeController = controller
      try {
        setLoading(true)
        setError(null)
        const res = await fetch('/api/weather', { signal: controller.signal })
        if (!res.ok) {
          throw new Error('Failed to fetch weather')
        }
        const data = (await res.json()) as WeatherData
        if (!controller.signal.aborted) {
          setWeather(data)
        }
      } catch (err) {
        if (controller.signal.aborted) return
        setError(err instanceof Error ? err.message : 'Unknown error')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void fetchWeather()
    const interval = setInterval(
      () => {
        if (typeof document !== 'undefined' && document.hidden) return
        void fetchWeather()
      },
      10 * 60 * 1000
    )
    return () => {
      activeController?.abort()
      clearInterval(interval)
    }
  }, [refreshKey])

  if (loading && !weather) {
    return <WeatherSkeleton />
  }

  if (error && !weather) {
    return (
      <section className={`${surfaceCard} p-6`}>
        <p className="text-sm text-down">{error || t('error')}</p>
      </section>
    )
  }

  if (!weather) return null

  const telemetry = [
    { label: t('humidity'), value: `${weather.current.humidity}%` },
    { label: t('windSpeed'), value: `${weather.current.windSpeed} m/s` },
    { label: t('pressure'), value: `${weather.current.pressure} hPa` },
    {
      label: t('visibility'),
      value: `${(weather.current.visibility / 1000).toFixed(1)} km`,
    },
  ]

  const allMins = weather.forecast
    .map((e) => (mode === 'day' ? e.day.tempMin : e.night.tempMin))
    .filter((v): v is number => v !== null)
  const allMaxs = weather.forecast
    .map((e) => (mode === 'day' ? e.day.tempMax : e.night.tempMax))
    .filter((v): v is number => v !== null)
  const weekMin = allMins.length ? Math.min(...allMins) : 0
  const weekMax = allMaxs.length ? Math.max(...allMaxs) : 30
  const weekSpan = weekMax - weekMin || 1

  return (
    <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Current Weather Hero */}
      <div
        className={`${surfaceCard} flex flex-col justify-between p-5 lg:col-span-5`}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wider text-muted uppercase">
              {t('title')}
            </p>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-mono text-4xl font-bold text-ink tabular-nums sm:text-5xl">
                {Math.round(weather.current.temp)}°C
              </span>
              <span className="text-sm text-muted">
                {t('feelsLike')} {Math.round(weather.current.feelsLike)}°C
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-gray-200 capitalize">
              {weather.current.description}
            </p>
            {weather.rainAlert ? (
              <p
                className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${
                  weather.rainAlert.umbrellaRecommended
                    ? 'bg-sky-500/15 text-sky-300 ring-sky-500/30'
                    : 'bg-raised/70 text-muted ring-raised'
                }`}
              >
                {weather.rainAlert.umbrellaRecommended
                  ? weather.rainAlert.firstLikelyTime
                    ? t('rainLikelyAt', {
                        time: weather.rainAlert.firstLikelyTime,
                        percent: weather.rainAlert.maxPopPercent,
                      })
                    : t('rainLikely', {
                        percent: weather.rainAlert.maxPopPercent,
                      })
                  : t('noRainExpected', {
                      percent: weather.rainAlert.maxPopPercent,
                    })}
              </p>
            ) : null}
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-raised ring-1 ring-gray-600/50">
            <WeatherIcon code={weather.current.icon} className="h-8 w-8" />
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-raised pt-4 text-xs">
          {telemetry.map((item) => (
            <div key={item.label} className="rounded-lg bg-raised/70 px-3 py-2">
              <p className="text-muted">{item.label}</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-ink tabular-nums">
                {item.value}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* 5-Day Forecast */}
      <div
        className={`${surfaceCard} flex flex-col justify-between p-5 lg:col-span-7`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">
              {t('forecast')}
            </h2>
            <p className="text-xs text-muted">{t('forecastSubtitle')}</p>
          </div>
          <div className="inline-flex rounded-lg bg-canvas p-0.5 text-xs ring-1 ring-raised">
            {(['day', 'night'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setMode(option)}
                className={`min-h-11 rounded-md px-3 py-1 transition sm:min-h-8 ${focusRing} ${
                  mode === option
                    ? 'bg-raised font-medium text-ink shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {t(option)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-1 sm:grid sm:grid-cols-5 sm:overflow-visible sm:pb-0">
          {weather.forecast.map((entry) => {
            const slot = mode === 'day' ? entry.day : entry.night
            const hasRange = slot.tempMin !== null && slot.tempMax !== null
            const leftPct = hasRange
              ? ((slot.tempMin! - weekMin) / weekSpan) * 100
              : 0
            const widthPct = hasRange
              ? Math.max(((slot.tempMax! - slot.tempMin!) / weekSpan) * 100, 14)
              : 0

            return (
              <div
                key={entry.date}
                className="flex min-w-[6.75rem] shrink-0 flex-col items-center gap-1.5 rounded-xl bg-raised/60 p-3 text-center ring-1 ring-raised sm:min-w-0"
              >
                <span className="text-xs font-medium text-muted">
                  {new Date(entry.date).toLocaleDateString(dateLocale, {
                    weekday: 'short',
                    day: 'numeric',
                  })}
                </span>
                {slot.temp !== null ? (
                  <>
                    <div className="my-0.5 flex h-9 w-9 items-center justify-center">
                      <WeatherIcon code={slot.icon} className="h-7 w-7" />
                    </div>
                    <span className="font-mono text-base font-bold text-ink tabular-nums">
                      {Math.round(slot.temp)}°C
                    </span>
                    {hasRange ? (
                      <div className="w-full space-y-1">
                        <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                          <div
                            className="absolute top-0 h-full rounded-full bg-gradient-to-r from-sky-400 to-amber-400"
                            style={{
                              left: `${leftPct.toFixed(0)}%`,
                              width: `${Math.min(widthPct, 100 - leftPct).toFixed(0)}%`,
                            }}
                          />
                        </div>
                        <p className="font-mono text-xs text-muted tabular-nums">
                          {Math.round(slot.tempMin!)}° /{' '}
                          {Math.round(slot.tempMax!)}°
                        </p>
                      </div>
                    ) : null}
                    <span className="line-clamp-2 max-w-full text-xs leading-tight text-muted capitalize">
                      {slot.description}
                    </span>
                  </>
                ) : (
                  <span className="py-6 text-xs text-muted italic">
                    {t('noData')}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

export default React.memo(WeatherSection)
