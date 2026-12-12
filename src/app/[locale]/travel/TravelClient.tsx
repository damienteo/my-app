'use client'

import React, { useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'

import { Paragraph } from '../components/common'
import { focusRing } from '../components/common/classes'
import PageContainer from '../components/layout/PageContainer'
import {
  extractAvailableYears,
  filterTravelMedia,
  getVisitedCountryCodes,
  getVisitedJapanRegions,
  groupMediaIntoPins,
} from '../../../lib/travel/filter'
import {
  TRAVEL_TAGS,
  type MapViewMode,
  type TravelMediaItem,
  type TravelPinGroup,
  type TravelTag,
} from '../../../lib/travel/types'
import PixelWorldMap from './PixelWorldMap'
import StoryViewer from './StoryViewer'
import TripDrawer from './TripDrawer'

interface TravelClientProps {
  items: TravelMediaItem[]
  isMock: boolean
  cloudinaryCloudName: string | null
}

const TravelClient: React.FunctionComponent<TravelClientProps> = ({
  items,
  isMock,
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
  const [viewerState, setViewerState] = useState<{
    items: TravelMediaItem[]
    index: number
  } | null>(null)

  const flyToMode = (mode: MapViewMode) => {
    setActiveFocus(mode)
    setCameraPreset((prev) => ({ mode, seq: prev.seq + 1 }))
  }

  const years = useMemo(() => extractAvailableYears(items), [items])

  // Unified map: always keep all destinations on the globe so panning/zooming
  // seamlessly transitions between World and Japan without hiding pins.
  const filteredItems = useMemo(
    () =>
      filterTravelMedia(items, {
        viewMode: 'world',
        tag: selectedTag,
        year: selectedYear,
      }),
    [items, selectedTag, selectedYear]
  )

  const pins = useMemo(() => groupMediaIntoPins(filteredItems), [filteredItems])

  const visitedCountries = useMemo(
    () => getVisitedCountryCodes(filteredItems),
    [filteredItems]
  )

  const visitedJapanRegions = useMemo(
    () => getVisitedJapanRegions(filteredItems),
    [filteredItems]
  )

  const activePin: TravelPinGroup | null = useMemo(
    () => pins.find((pin) => pin.key === selectedPinKey) ?? null,
    [pins, selectedPinKey]
  )

  return (
    <PageContainer title={t('header')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Paragraph className="max-w-2xl">{t('description')}</Paragraph>
        {isMock && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/35 bg-blue-500/10 px-3 py-1 font-mono text-xs text-blue-300">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-blue-400"
            />
            {t('mockBadge')}
          </span>
        )}
      </div>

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
                stories: filteredItems.length,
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

        {/* Tag Filter Pills — single scrollable row on mobile, wrapped on sm+ */}
        <div
          role="group"
          aria-label={t('tagFilterLabel')}
          className="flex flex-nowrap items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible"
        >
          <button
            type="button"
            onClick={() => setSelectedTag('all')}
            aria-pressed={selectedTag === 'all'}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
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
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${focusRing} ${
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
          onSelectPin={(pin) => setSelectedPinKey(pin.key)}
          onFocusModeChange={setActiveFocus}
        />
      </div>

      {/* Quick Destination Pills below map for keyboard / mobile convenience */}
      {pins.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {pins.map((pin) => {
            const isSelected = pin.key === selectedPinKey
            return (
              <button
                key={pin.key}
                type="button"
                onClick={() => setSelectedPinKey(pin.key)}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium transition ${focusRing} ${
                  isSelected
                    ? 'border-blue-400 bg-blue-500/20 text-white'
                    : 'border-raised bg-surface text-muted hover:border-accent hover:text-ink'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-1.5 w-1.5 rotate-45 bg-[#1761FF]"
                />
                <span>{pin.city}</span>
                <span className="font-mono text-[11px] text-blue-300/80">
                  {pin.items.length}
                </span>
              </button>
            )
          })}
        </div>
      )}

      {/* Slide-over Trip Drawer */}
      <TripDrawer
        pin={activePin}
        cloudinaryCloudName={cloudinaryCloudName}
        onClose={() => setSelectedPinKey(null)}
        onOpenStory={(storyItems, index) =>
          setViewerState({ items: storyItems, index })
        }
      />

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
