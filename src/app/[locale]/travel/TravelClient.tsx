'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { trackEvent } from '@/lib/gtag'
import dynamic from 'next/dynamic'
import { preconnect } from 'react-dom'
import { useTranslations } from 'next-intl'

import { Paragraph } from '../components/common'
import { focusRing } from '../components/common/classes'
import PinIcon from './PinIcon'
import PageContainer from '../components/layout/PageContainer'
import {
  buildTravelSearchParams,
  filterCitySummaries,
  filterTravelMedia,
  parseTravelSearchParams,
} from '../../../lib/travel/filter'
import {
  TRAVEL_TAGS,
  type JapanRegion,
  type MapViewMode,
  type TravelCitySummary,
  type TravelMediaItem,
  type TravelPinDisplay,
  type TravelTag,
} from '../../../lib/travel/types'
const PixelWorldMap = dynamic(() => import('./PixelWorldMap'), {
  ssr: false,
  loading: () => (
    <div
      aria-hidden="true"
      className="relative overflow-hidden rounded-2xl border border-raised bg-[#070b14]"
    >
      <div className="aspect-[4/3] w-full animate-pulse bg-[#0b1222]/80 sm:aspect-[240/128]" />
      <div className="h-10 border-t border-raised bg-surface/95" />
    </div>
  ),
})
const TripDrawer = dynamic(() => import('./TripDrawer'), { ssr: false })
const StoryViewer = dynamic(() => import('./StoryViewer'), { ssr: false })

interface TravelClientProps {
  cities: TravelCitySummary[]
  years: number[]
  cloudinaryCloudName: string | null
}

const TravelClient: React.FunctionComponent<TravelClientProps> = ({
  cities,
  years,
  cloudinaryCloudName,
}) => {
  const t = useTranslations('TravelPage')
  const [activeFocus, setActiveFocus] = useState<MapViewMode>('asia')
  const [cameraPreset, setCameraPreset] = useState<{
    mode: MapViewMode
    seq: number
  }>({ mode: 'asia', seq: 0 })
  const [selectedTag, setSelectedTag] = useState<TravelTag | 'all'>('all')
  const [selectedYear, setSelectedYear] = useState<number | 'all'>('all')
  const [selectedPinKey, setSelectedPinKey] = useState<string | null>(null)
  const [stopQuery, setStopQuery] = useState<string>('')
  const [showAllStops, setShowAllStops] = useState<boolean>(false)
  const [cityItemsByKey, setCityItemsByKey] = useState<
    Record<string, TravelMediaItem[]>
  >({})
  const cityItemsRef = useRef<Record<string, TravelMediaItem[]>>({})
  const [loadingCityKey, setLoadingCityKey] = useState<string | null>(null)
  const inFlightRef = useRef<Set<string>>(new Set())
  const hasHydratedUrlRef = useRef(false)

  useEffect(() => {
    if (!cloudinaryCloudName) return
    const origin =
      cloudinaryCloudName.startsWith('https://') ||
      cloudinaryCloudName.startsWith('http://')
        ? new URL(cloudinaryCloudName).origin
        : 'https://res.cloudinary.com'
    preconnect(origin, { crossOrigin: '' })
  }, [cloudinaryCloudName])

  const [viewerState, setViewerState] = useState<{
    items: TravelMediaItem[]
    index: number
  } | null>(null)

  const flyToMode = (mode: MapViewMode) => {
    setActiveFocus(mode)
    setCameraPreset((prev) => ({ mode, seq: prev.seq + 1 }))
  }

  const pins = useMemo(
    () =>
      filterCitySummaries(cities, {
        tag: selectedTag,
        year: selectedYear,
      }),
    [cities, selectedTag, selectedYear]
  )

  const normalizedStopQuery = stopQuery.trim().toLowerCase()
  const matchingStopPins = useMemo(
    () =>
      normalizedStopQuery
        ? pins.filter(
            (pin) =>
              pin.city.toLowerCase().includes(normalizedStopQuery) ||
              pin.country.toLowerCase().includes(normalizedStopQuery)
          )
        : pins,
    [pins, normalizedStopQuery]
  )
  const COLLAPSED_STOPS_LIMIT = 14
  const visibleStopPins =
    showAllStops || normalizedStopQuery
      ? matchingStopPins
      : matchingStopPins.slice(0, COLLAPSED_STOPS_LIMIT)
  const hiddenStopsCount = Math.max(
    0,
    matchingStopPins.length - visibleStopPins.length
  )

  const totalStories = useMemo(
    () => pins.reduce((sum, pin) => sum + pin.storyCount, 0),
    [pins]
  )

  const visitedCountries = useMemo(
    () => new Set(pins.map((pin) => pin.countryCode)),
    [pins]
  )

  const visitedJapanRegions = useMemo(() => {
    const set = new Set<JapanRegion>()
    for (const pin of pins) {
      if (pin.countryCode === 'JP' && pin.region) {
        set.add(pin.region)
      }
    }
    return set
  }, [pins])

  const activePin: TravelPinDisplay | null = useMemo(
    () => pins.find((pin) => pin.key === selectedPinKey) ?? null,
    [pins, selectedPinKey]
  )

  const fetchCityItems = useCallback(
    (pin: TravelPinDisplay, showLoading: boolean) => {
      if (cityItemsRef.current[pin.key] || inFlightRef.current.has(pin.key)) {
        return
      }
      inFlightRef.current.add(pin.key)
      if (showLoading) {
        setLoadingCityKey(pin.key)
      }

      const params = new URLSearchParams({
        countryCode: pin.countryCode,
        city: pin.city,
      })

      fetch(`/api/travel/city?${params.toString()}`)
        .then((res) => (res.ok ? res.json() : { items: [] }))
        .then((data: { items?: TravelMediaItem[] }) => {
          const fetched = Array.isArray(data.items) ? data.items : []
          cityItemsRef.current[pin.key] = fetched
          setCityItemsByKey((prev) => ({ ...prev, [pin.key]: fetched }))
        })
        .catch(() => {
          cityItemsRef.current[pin.key] = []
          setCityItemsByKey((prev) => ({ ...prev, [pin.key]: [] }))
        })
        .finally(() => {
          inFlightRef.current.delete(pin.key)
          setLoadingCityKey((curr) => (curr === pin.key ? null : curr))
        })
    },
    []
  )

  const handleSelectPin = useCallback(
    (pin: TravelPinDisplay) => {
      trackEvent('travel_city_open', {
        city: pin.city,
        country: pin.country,
      })
      setSelectedPinKey(pin.key)
      fetchCityItems(pin, true)
    },
    [fetchCityItems]
  )

  const activePinItems = useMemo(() => {
    if (!activePin) return []
    const cached = cityItemsByKey[activePin.key] ?? []
    return filterTravelMedia(cached, {
      viewMode: 'world',
      tag: selectedTag,
      year: selectedYear,
    })
  }, [activePin, cityItemsByKey, selectedTag, selectedYear])

  // Hydrate filters, map view, and open city drawer from URL query params on mount
  // (e.g. `/en/travel?city=Minami-Alps&year=2026`).
  useEffect(() => {
    if (typeof window === 'undefined' || hasHydratedUrlRef.current) return
    const search = window.location.search
    let cancelled = false

    queueMicrotask(() => {
      if (cancelled) return
      const parsed = parseTravelSearchParams(search, cities, years)

      if (parsed.view) {
        setActiveFocus(parsed.view)
        setCameraPreset((prev) => ({ mode: parsed.view!, seq: prev.seq + 1 }))
      }
      if (parsed.year !== 'all') {
        setSelectedYear(parsed.year)
      }
      if (parsed.tag !== 'all') {
        setSelectedTag(parsed.tag)
      }
      if (parsed.pinKey) {
        const matchedPin = filterCitySummaries(cities, {
          year: parsed.year,
          tag: parsed.tag,
        }).find((pin) => pin.key === parsed.pinKey)

        if (matchedPin) {
          setSelectedPinKey(matchedPin.key)
          fetchCityItems(matchedPin, true)
        }
      }

      hasHydratedUrlRef.current = true
    })

    return () => {
      cancelled = true
    }
  }, [cities, years, fetchCityItems])

  // Keep the browser address bar in sync so any pin or filter state can be copied as a deep link.
  useEffect(() => {
    if (typeof window === 'undefined' || !hasHydratedUrlRef.current) return
    const nextSearch = buildTravelSearchParams({
      view: activeFocus,
      year: selectedYear,
      tag: selectedTag,
      city: activePin?.city ?? null,
    })
    if (window.location.search !== nextSearch) {
      const nextUrl = `${window.location.pathname}${nextSearch}${window.location.hash}`
      window.history.replaceState(null, '', nextUrl)
    }
  }, [activeFocus, selectedYear, selectedTag, activePin])

  return (
    <PageContainer title={t('header')}>
      <Paragraph className="max-w-2xl">{t('description')}</Paragraph>

      {/* Top Filter Bar */}
      <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-raised bg-surface/80 p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* World / Asia / Japan Camera Presets */}
          <div
            role="group"
            aria-label={t('mapModeLabel')}
            className="inline-flex rounded-xl border border-raised bg-canvas p-1"
          >
            <button
              type="button"
              onClick={() => flyToMode('world')}
              aria-pressed={activeFocus === 'world'}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${focusRing} ${
                activeFocus === 'world'
                  ? 'bg-[#1761FF] text-white shadow'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t('viewWorld')}
            </button>
            <button
              type="button"
              onClick={() => flyToMode('asia')}
              aria-pressed={activeFocus === 'asia'}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${focusRing} ${
                activeFocus === 'asia'
                  ? 'bg-[#1761FF] text-white shadow'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t('viewAsia')}
            </button>
            <button
              type="button"
              onClick={() => flyToMode('japan')}
              aria-pressed={activeFocus === 'japan'}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 ${focusRing} ${
                activeFocus === 'japan'
                  ? 'bg-[#1761FF] text-white shadow'
                  : 'text-muted hover:text-ink'
              }`}
            >
              {t('viewJapan')}
            </button>
          </div>

          {/* Year Select + Live Stats */}
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-mono text-xs text-muted">
              {t('statsSummary', {
                countries: visitedCountries.size,
                cities: pins.length,
                stories: totalStories,
              })}
            </p>
            <select
              aria-label={t('yearFilterLabel')}
              value={selectedYear === 'all' ? 'all' : String(selectedYear)}
              onChange={(event) => {
                const val = event.target.value
                setSelectedYear(val === 'all' ? 'all' : Number(val))
              }}
              className={`rounded-lg border border-raised bg-canvas px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent ${focusRing}`}
            >
              <option value="all">{t('allYears')}</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tag Filter Pills */}
        <div
          role="group"
          aria-label={t('tagFilterLabel')}
          className="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            onClick={() => setSelectedTag('all')}
            aria-pressed={selectedTag === 'all'}
            className={`min-h-9 shrink-0 rounded-full px-3 py-1 text-xs font-medium transition sm:min-h-0 ${focusRing} ${
              selectedTag === 'all'
                ? 'bg-[#1761FF] text-white'
                : 'border border-raised bg-canvas text-muted hover:border-accent hover:text-ink'
            }`}
          >
            {t('allTags')}
          </button>
          {TRAVEL_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setSelectedTag(tag)}
              aria-pressed={selectedTag === tag}
              className={`min-h-9 shrink-0 rounded-full px-3 py-1 text-xs font-medium transition sm:min-h-0 ${focusRing} ${
                selectedTag === tag
                  ? 'bg-[#1761FF] text-white'
                  : 'border border-raised bg-canvas text-muted hover:border-accent hover:text-ink'
              }`}
            >
              {t(`tags.${tag}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Pixel-Art Map Stage */}
      <div className="mt-4">
        <PixelWorldMap
          cameraPreset={cameraPreset}
          pins={pins}
          visitedCountries={visitedCountries}
          visitedJapanRegions={visitedJapanRegions}
          selectedPinKey={selectedPinKey}
          cloudinaryCloudName={cloudinaryCloudName}
          onSelectPin={handleSelectPin}
          onFocusModeChange={setActiveFocus}
        />
      </div>

      {/* Quick Destination Pills below map with search + collapsible list */}
      {pins.length > 0 && (
        <div className="mt-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <input
              type="search"
              value={stopQuery}
              onChange={(event) => setStopQuery(event.target.value)}
              placeholder={t('searchStopsPlaceholder')}
              aria-label={t('searchStopsPlaceholder')}
              className={`w-full rounded-lg border border-raised bg-surface px-3 py-1.5 text-xs text-ink placeholder:text-muted/70 sm:w-64 ${focusRing}`}
            />
            {!normalizedStopQuery &&
              matchingStopPins.length > COLLAPSED_STOPS_LIMIT && (
                <button
                  type="button"
                  onClick={() => setShowAllStops((prev) => !prev)}
                  className={`rounded-full border border-raised bg-surface px-3 py-1 text-xs font-medium text-muted transition hover:border-accent hover:text-ink ${focusRing}`}
                >
                  {showAllStops
                    ? t('showFewerStops')
                    : t('showAllStops', { count: matchingStopPins.length })}
                </button>
              )}
          </div>

          <div className="flex flex-wrap gap-2">
            {visibleStopPins.map((pin) => {
              const isSelected = pin.key === selectedPinKey
              return (
                <button
                  key={pin.key}
                  type="button"
                  onClick={() => handleSelectPin(pin)}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${focusRing} ${
                    isSelected
                      ? 'border-blue-400 bg-blue-500/20 text-white'
                      : 'border-raised bg-surface text-muted hover:border-accent hover:text-ink'
                  }`}
                >
                  <PinIcon category={pin.category} size={13} />
                  <span>{pin.city}</span>
                  <span className="font-mono text-[11px] text-blue-300/80">
                    {pin.storyCount}
                  </span>
                </button>
              )
            })}
            {!normalizedStopQuery && hiddenStopsCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllStops(true)}
                className={`inline-flex items-center rounded-full border border-dashed border-raised px-3 py-1 text-xs font-medium text-blue-300 transition hover:border-blue-400 hover:text-white ${focusRing}`}
              >
                +{hiddenStopsCount}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Slide-over Trip Drawer (lazy-loads city stories on click) */}
      {activePin && (
        <TripDrawer
          key={activePin.key}
          pin={activePin}
          items={activePinItems}
          isLoading={
            loadingCityKey === activePin.key || !cityItemsByKey[activePin.key]
          }
          cloudinaryCloudName={cloudinaryCloudName}
          onClose={() => setSelectedPinKey(null)}
          onOpenStory={(storyItems, index) =>
            setViewerState({ items: storyItems, index })
          }
        />
      )}

      {/* Full-screen 9:16 Vertical Story Viewer */}
      {viewerState && (
        <StoryViewer
          key={`${viewerState.items[0]?.id ?? 'story'}-${viewerState.index}`}
          items={viewerState.items}
          startIndex={viewerState.index}
          cloudinaryCloudName={cloudinaryCloudName}
          onClose={() => setViewerState(null)}
        />
      )}
    </PageContainer>
  )
}

export default TravelClient
