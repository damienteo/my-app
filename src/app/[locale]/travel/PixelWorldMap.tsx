'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import {
  getJapanPixelMap,
  getWorldPixelMap,
} from '../../../lib/travel/pixelMapData'
import type {
  JapanRegion,
  MapViewMode,
  TravelPinGroup,
} from '../../../lib/travel/types'

interface PixelWorldMapProps {
  viewMode: MapViewMode
  pins: TravelPinGroup[]
  visitedCountries: Set<string>
  visitedJapanRegions: Set<JapanRegion>
  selectedPinKey: string | null
  onSelectPin: (pin: TravelPinGroup) => void
  onSelectJapanView: () => void
}

const OCEAN_BASE = '#070b14'
const OCEAN_WAVE = '#0c1526'
const OCEAN_COAST = '#101d34'
const LAND_BASE = '#1e293b'
const LAND_TOP = '#2b3952'
const LAND_SHADOW = '#121a28'
const VISITED_BASE = '#1761FF'
const VISITED_TOP = '#578fff'
const VISITED_SHADOW = '#0d3ca3'
const VISITED_HOVER = '#3b7bff'
const VISITED_HOVER_TOP = '#82b0ff'

const PIXEL_SCALE = 5

const PixelWorldMap: React.FunctionComponent<PixelWorldMapProps> = ({
  viewMode,
  pins,
  visitedCountries,
  visitedJapanRegions,
  selectedPinKey,
  onSelectPin,
  onSelectJapanView,
}) => {
  const t = useTranslations('TravelPage')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [hoveredCellId, setHoveredCellId] = useState<string | null>(null)
  const [hoveredPinKey, setHoveredPinKey] = useState<string | null>(null)

  const grid = useMemo(
    () => (viewMode === 'world' ? getWorldPixelMap() : getJapanPixelMap()),
    [viewMode]
  )

  const activeSet = useMemo<Set<string>>(() => {
    if (viewMode === 'world') return visitedCountries
    return new Set<string>(visitedJapanRegions)
  }, [viewMode, visitedCountries, visitedJapanRegions])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height, cells } = grid
    canvas.width = width * PIXEL_SCALE
    canvas.height = height * PIXEL_SCALE
    ctx.imageSmoothingEnabled = false

    const cellAt = (x: number, y: number): string => {
      if (x < 0 || x >= width || y < 0 || y >= height) return ''
      return cells[y * width + x] ?? ''
    }

    // 1. Ocean fill with subtle 16-bit wave dither and coastal halo
    ctx.fillStyle = OCEAN_BASE
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const id = cellAt(x, y)
        if (id) continue

        const hasLandNeighbor =
          Boolean(cellAt(x - 1, y)) ||
          Boolean(cellAt(x + 1, y)) ||
          Boolean(cellAt(x, y - 1)) ||
          Boolean(cellAt(x, y + 1))

        if (hasLandNeighbor) {
          ctx.fillStyle = OCEAN_COAST
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
        } else if ((x + y * 3) % 11 === 0 && y % 2 === 0) {
          ctx.fillStyle = OCEAN_WAVE
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
        }
      }
    }

    // 2. Landmass cells with retro 1px top highlight and bottom drop shadow
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const id = cellAt(x, y)
        if (!id) continue

        const isVisited = activeSet.has(id)
        const isHovered = isVisited && hoveredCellId === id

        const px = x * PIXEL_SCALE
        const py = y * PIXEL_SCALE

        const baseColor = isHovered
          ? VISITED_HOVER
          : isVisited
            ? VISITED_BASE
            : LAND_BASE
        const topColor = isHovered
          ? VISITED_HOVER_TOP
          : isVisited
            ? VISITED_TOP
            : LAND_TOP
        const shadowColor = isVisited ? VISITED_SHADOW : LAND_SHADOW

        ctx.fillStyle = baseColor
        ctx.fillRect(px, py, PIXEL_SCALE, PIXEL_SCALE)

        if (cellAt(x, y - 1) !== id) {
          ctx.fillStyle = topColor
          ctx.fillRect(px, py, PIXEL_SCALE, 1)
        }
        if (cellAt(x, y + 1) !== id) {
          ctx.fillStyle = shadowColor
          ctx.fillRect(px, py + PIXEL_SCALE - 1, PIXEL_SCALE, 1)
        }
      }
    }

    // 3. Okinawa northwest inset border on Japan view
    if (viewMode === 'japan') {
      const boxW = Math.round(width * 0.28) * PIXEL_SCALE
      const boxH = Math.round(height * 0.28) * PIXEL_SCALE
      ctx.strokeStyle = 'rgba(130, 176, 255, 0.35)'
      ctx.lineWidth = 2
      ctx.setLineDash([6, 4])
      ctx.beginPath()
      ctx.moveTo(boxW, 0)
      ctx.lineTo(boxW, boxH)
      ctx.lineTo(0, boxH)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }, [grid, activeSet, hoveredCellId, viewMode])

  const getCellIdFromPointer = (
    event: React.MouseEvent<HTMLCanvasElement>
  ): string | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const x = Math.floor(
      ((event.clientX - rect.left) / rect.width) * grid.width
    )
    const y = Math.floor(
      ((event.clientY - rect.top) / rect.height) * grid.height
    )
    if (x < 0 || x >= grid.width || y < 0 || y >= grid.height) return null
    const id = grid.cells[y * grid.width + x]
    return id || null
  }

  const handleCanvasMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const id = getCellIdFromPointer(event)
    setHoveredCellId(id && activeSet.has(id) ? id : null)
  }

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const id = getCellIdFromPointer(event)
    if (!id || !activeSet.has(id)) return

    if (viewMode === 'world' && id === 'JP') {
      onSelectJapanView()
      return
    }

    const matchingPin =
      viewMode === 'world'
        ? pins.find((pin) => pin.countryCode === id)
        : pins.find((pin) => pin.region === id)

    if (matchingPin) {
      onSelectPin(matchingPin)
    }
  }

  const visiblePins = useMemo(() => {
    if (viewMode === 'world') return pins
    return pins.filter(
      (pin) =>
        pin.countryCode === 'JP' &&
        pin.japanPinX !== null &&
        pin.japanPinY !== null
    )
  }, [pins, viewMode])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-raised bg-[#070b14] shadow-xl">
      {/* Subtle CRT scanline sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10 opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
        }}
      />

      <div
        className={`relative mx-auto w-full ${
          viewMode === 'world'
            ? 'aspect-[160/84]'
            : 'aspect-square max-w-[460px]'
        }`}
      >
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveredCellId(null)}
          onClick={handleCanvasClick}
          role="img"
          aria-label={
            viewMode === 'world' ? t('mapAriaWorld') : t('mapAriaJapan')
          }
          className={`block h-full w-full ${
            hoveredCellId ? 'cursor-pointer' : 'cursor-default'
          }`}
          style={{ imageRendering: 'pixelated' }}
        />

        {viewMode === 'japan' && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2 top-2 z-20 rounded bg-[#070b14]/85 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-blue-300/80"
          >
            {t('okinawaInset')}
          </span>
        )}

        {/* Clickable pixel-art pin markers */}
        {visiblePins.map((pin) => {
          const left = viewMode === 'world' ? pin.pinX : (pin.japanPinX ?? 50)
          const top = viewMode === 'world' ? pin.pinY : (pin.japanPinY ?? 50)
          const isSelected = selectedPinKey === pin.key
          const isHovered = hoveredPinKey === pin.key

          return (
            <div
              key={pin.key}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${left}%`, top: `${top}%` }}
            >
              <button
                type="button"
                onClick={() => onSelectPin(pin)}
                onMouseEnter={() => setHoveredPinKey(pin.key)}
                onMouseLeave={() => setHoveredPinKey(null)}
                onFocus={() => setHoveredPinKey(pin.key)}
                onBlur={() => setHoveredPinKey(null)}
                aria-label={t('pinAria', {
                  city: pin.city,
                  count: pin.items.length,
                })}
                className={`group relative flex h-7 w-7 items-center justify-center rounded-sm transition-transform hover:scale-110 ${focusRing}`}
              >
                {/* Pixel beacon pulse */}
                <span
                  aria-hidden="true"
                  className={`absolute h-4 w-4 rounded-sm ${
                    isSelected
                      ? 'animate-ping bg-amber-300/60'
                      : 'animate-pulse bg-[#578fff]/45'
                  }`}
                />
                {/* Crisp 16-bit diamond/square pin */}
                <span
                  aria-hidden="true"
                  className={`relative block h-3 w-3 rotate-45 border-2 shadow-[0_0_10px_rgba(23,97,255,0.85)] ${
                    isSelected
                      ? 'border-white bg-amber-400'
                      : 'border-white bg-[#1761FF] group-hover:bg-[#578fff]'
                  }`}
                />
              </button>

              {(isHovered || isSelected) && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1.5 -translate-x-1/2 whitespace-nowrap rounded-md border border-blue-400/40 bg-[#0b1222]/95 px-2.5 py-1 text-xs font-medium text-ink shadow-lg backdrop-blur-sm"
                >
                  <span className="font-semibold text-white">{pin.city}</span>
                  <span className="ml-1.5 font-mono text-[11px] text-blue-300">
                    {pin.items.length}
                  </span>
                </div>
              )}
            </div>
          )
        })}

        {visiblePins.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070b14]/60 p-4 text-center">
            <p className="rounded-lg border border-raised bg-surface/95 px-4 py-2 text-sm text-muted">
              {t('emptyState')}
            </p>
          </div>
        )}
      </div>

      {/* Bottom RPG legend strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-raised bg-surface/80 px-4 py-2.5 text-xs text-muted">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 bg-[#1761FF]"
            />
            {t('legendVisited')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 bg-[#1e293b]"
            />
            {t('legendUnvisited')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 rotate-45 border border-white bg-[#1761FF]"
            />
            {t('legendPin')}
          </span>
        </div>

        <span className="font-mono text-[11px] text-blue-300/80">
          {viewMode === 'world' ? t('worldHint') : t('japanHint')}
        </span>
      </div>
    </div>
  )
}

export default PixelWorldMap
