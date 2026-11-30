'use client'

import React, { useEffect, useState } from 'react'
import { useTranslations } from 'next-intl'
import { focusRing, surfaceCard } from '../../common/classes'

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
  forecast: Array<{
    date: string
    day: ForecastSide
    night: ForecastSide
    tempMin: number | null
    tempMax: number | null
  }>
}

type ForecastMode = 'day' | 'night'

const WeatherSection = () => {
  const t = useTranslations('DailyChecksPage.weather')
  const [weather, setWeather] = useState<WeatherData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<ForecastMode>('day')

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        setLoading(true)
        setError(null)
        const res = await fetch('/api/weather')
        if (!res.ok) {
          throw new Error('Failed to fetch weather')
        }
        const data = await res.json()
        setWeather(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error')
      } finally {
        setLoading(false)
      }
    }

    void fetchWeather()
    const interval = setInterval(
      () => {
        void fetchWeather()
      },
      10 * 60 * 1000
    )
    return () => clearInterval(interval)
  }, [])

  if (loading) {
    return (
      <section className={`${surfaceCard} p-6`}>
        <p className="text-sm text-muted">{t('loading')}</p>
      </section>
    )
  }

  if (error || !weather) {
    return (
      <section className={`${surfaceCard} p-6`}>
        <p className="text-sm text-down">{error || t('error')}</p>
      </section>
    )
  }

  const telemetry = [
    { label: t('humidity'), value: `${weather.current.humidity}%` },
    { label: t('windSpeed'), value: `${weather.current.windSpeed} m/s` },
    { label: t('pressure'), value: `${weather.current.pressure} hPa` },
    {
      label: t('visibility'),
      value: `${(weather.current.visibility / 1000).toFixed(1)} km`,
    },
  ]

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
          </div>
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-raised ring-1 ring-gray-600/50">
            <img
              src={`https://openweathermap.org/img/wn/${weather.current.icon}@2x.png`}
              alt={weather.current.description}
              className="h-12 w-12"
            />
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
                className={`rounded-md px-2.5 py-1 transition ${focusRing} ${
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

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {weather.forecast.map((entry) => {
            const slot = mode === 'day' ? entry.day : entry.night
            return (
              <div
                key={entry.date}
                className="flex flex-col items-center gap-1 rounded-xl bg-raised/60 p-3 text-center ring-1 ring-raised"
              >
                <span className="text-xs font-medium text-muted">
                  {new Date(entry.date).toLocaleDateString('en-US', {
                    weekday: 'short',
                    day: 'numeric',
                  })}
                </span>
                {slot.temp !== null ? (
                  <>
                    <img
                      src={`https://openweathermap.org/img/wn/${slot.icon}.png`}
                      alt={slot.description}
                      className="h-9 w-9"
                    />
                    <span className="font-mono text-base font-bold text-ink tabular-nums">
                      {Math.round(slot.temp)}°C
                    </span>
                    {slot.tempMin !== null && slot.tempMax !== null ? (
                      <span className="font-mono text-xs text-muted tabular-nums">
                        {Math.round(slot.tempMin)}° / {Math.round(slot.tempMax)}
                        °
                      </span>
                    ) : null}
                    <span className="mt-0.5 max-w-full truncate text-xs text-muted capitalize">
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

export default WeatherSection
