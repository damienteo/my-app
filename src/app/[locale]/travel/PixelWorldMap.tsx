'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import {
  getJapanPixelMap,
  getWorldPixelMap,
  type TerrainBiome,
} from '../../../lib/travel/pixelMapData'
import {
  drawPixelCactus,
  drawPixelCloud,
  drawPixelFuji,
  drawPixelMountain,
  drawPixelPine,
  drawPixelPlane,
  drawPixelShip,
  drawPixelTree,
  drawPixelWave,
} from '../../../lib/travel/pixelSprites'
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

const PIXEL_SCALE = 3
const MIN_ZOOM = 1
const MAX_ZOOM = 4

// Classic 16-bit SNES/GBA overworld palette
const OCEAN_DEEP = '#1458ad'
const OCEAN_MID = '#1a6cc7'
const OCEAN_SHALLOW = '#38a3f1'
const OCEAN_FOAM = '#93d5ff'
const OUTLINE_DARK = '#111827'
const CLIFF_TOP = '#7c4a32'
const CLIFF_BOT = '#4a2b1d'
const VISITED_AURA = '#1761FF'
const VISITED_AURA_BRIGHT = '#60a5fa'

const BIOME_COLORS: Record<
  Exclude<TerrainBiome, 'ocean'>,
  {
    unvisited: string
    unvisitedLight: string
    visited: string
    visitedLight: string
    hover: string
  }
> = {
  grass: {
    unvisited: '#5a8f49',
    unvisitedLight: '#6ba456',
    visited: '#84cc16',
    visitedLight: '#a3e635',
    hover: '#bef264',
  },
  desert: {
    unvisited: '#b88c5a',
    unvisitedLight: '#c99c68',
    visited: '#e5a960',
    visitedLight: '#f3be7a',
    hover: '#fcd399',
  },
  snow: {
    unvisited: '#a8cbe0',
    unvisitedLight: '#c4e0f0',
    visited: '#e0f2fe',
    visitedLight: '#f8fafc',
    hover: '#ffffff',
  },
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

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
  const stageRef = useRef<HTMLDivElement>(null)
  const [hoveredCellId, setHoveredCellId] = useState<string | null>(null)
  const [hoveredPinKey, setHoveredPinKey] = useState<string | null>(null)

  // Interactive zoom & pan state (normalized pan in % of container)
  const [zoom, setZoom] = useState<number>(1)
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState<boolean>(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    originX: number
    originY: number
    moved: boolean
  } | null>(null)
  const pinchRef = useRef<{
    initialDistance: number
    initialZoom: number
  } | null>(null)

  const grid = useMemo(
    () => (viewMode === 'world' ? getWorldPixelMap() : getJapanPixelMap()),
    [viewMode]
  )

  const activeSet = useMemo<Set<string>>(() => {
    if (viewMode === 'world') return visitedCountries
    return new Set<string>(visitedJapanRegions)
  }, [viewMode, visitedCountries, visitedJapanRegions])

  const clampPan = useCallback(
    (nextX: number, nextY: number, targetZoom: number) => {
      if (targetZoom <= 1) return { x: 0, y: 0 }
      const maxOffset = ((targetZoom - 1) / (2 * targetZoom)) * 100
      return {
        x: clamp(nextX, -maxOffset, maxOffset),
        y: clamp(nextY, -maxOffset, maxOffset),
      }
    },
    []
  )

  const updateZoom = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom =
        Math.round(clamp(nextZoomRaw, MIN_ZOOM, MAX_ZOOM) * 4) / 4
      setZoom(nextZoom)
      setPan((prev) => clampPan(prev.x, prev.y, nextZoom))
    },
    [clampPan]
  )

  const resetView = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  // Paint the 16-bit SNES/GBA overworld onto the canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height, cells, biomes } = grid
    canvas.width = width * PIXEL_SCALE
    canvas.height = height * PIXEL_SCALE
    ctx.imageSmoothingEnabled = false

    const cellAt = (x: number, y: number): string => {
      if (x < 0 || x >= width || y < 0 || y >= height) return ''
      return cells[y * width + x] ?? ''
    }

    // 1. Ocean fill with shallow coastal water halos & wave texture
    ctx.fillStyle = OCEAN_DEEP
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (cellAt(x, y)) continue

        const near1 =
          Boolean(cellAt(x - 1, y)) ||
          Boolean(cellAt(x + 1, y)) ||
          Boolean(cellAt(x, y - 1)) ||
          Boolean(cellAt(x, y + 1))

        if (near1) {
          // Check if adjacent to a visited landmass for subtle #1761FF glow
          const visitedNeighbor =
            activeSet.has(cellAt(x - 1, y)) ||
            activeSet.has(cellAt(x + 1, y)) ||
            activeSet.has(cellAt(x, y - 1)) ||
            activeSet.has(cellAt(x, y + 1))

          ctx.fillStyle = visitedNeighbor ? VISITED_AURA_BRIGHT : OCEAN_FOAM
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
          continue
        }

        const near2 =
          Boolean(cellAt(x - 2, y)) ||
          Boolean(cellAt(x + 2, y)) ||
          Boolean(cellAt(x, y - 2)) ||
          Boolean(cellAt(x, y + 2)) ||
          Boolean(cellAt(x - 1, y - 1)) ||
          Boolean(cellAt(x + 1, y - 1)) ||
          Boolean(cellAt(x - 1, y + 1)) ||
          Boolean(cellAt(x + 1, y + 1))

        if (near2) {
          ctx.fillStyle = OCEAN_SHALLOW
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
          continue
        }

        const near3 =
          Boolean(cellAt(x - 3, y)) ||
          Boolean(cellAt(x + 3, y)) ||
          Boolean(cellAt(x, y - 3)) ||
          Boolean(cellAt(x, y + 3))

        if (near3) {
          ctx.fillStyle = OCEAN_MID
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
        }
      }
    }

    // Subtle 16-bit ocean wave ripples
    for (let y = 8; y < height - 8; y += 14) {
      for (let x = 8 + ((y / 14) % 2) * 14; x < width - 10; x += 28) {
        if (
          !cellAt(x, y) &&
          !cellAt(x + 4, y) &&
          !cellAt(x, y - 2) &&
          !cellAt(x, y + 3)
        ) {
          drawPixelWave(ctx, x, y, PIXEL_SCALE, '#2575d6')
        }
      }
    }

    // 2. 3D Isometric Cliff Extrusion below southern coastlines
    const cliffDepth = viewMode === 'world' ? 3 : 4
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const id = cellAt(x, y)
        if (!id || cellAt(x, y + 1)) continue

        const isVisited = activeSet.has(id)
        for (let d = 1; d <= cliffDepth; d++) {
          const cy = y + d
          if (cy >= height || cellAt(x, cy)) break
          if (d === cliffDepth) {
            ctx.fillStyle = OUTLINE_DARK
          } else if (d === 1) {
            ctx.fillStyle = isVisited ? '#1e40af' : CLIFF_TOP
          } else {
            ctx.fillStyle = isVisited ? '#172554' : CLIFF_BOT
          }
          ctx.fillRect(
            x * PIXEL_SCALE,
            cy * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
        }
      }
    }

    // 3. Landmass biome tiles + crisp 1px pixel outline
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const id = cellAt(x, y)
        if (!id) continue

        const isVisited = activeSet.has(id)
        const isHovered = isVisited && hoveredCellId === id
        const biome = biomes[y * width + x]
        const palette =
          biome && biome !== 'ocean' ? BIOME_COLORS[biome] : BIOME_COLORS.grass

        const isCoast =
          !cellAt(x - 1, y) ||
          !cellAt(x + 1, y) ||
          !cellAt(x, y - 1) ||
          !cellAt(x, y + 1)

        const isRegionBorder =
          cellAt(x - 1, y) !== id ||
          cellAt(x + 1, y) !== id ||
          cellAt(x, y - 1) !== id ||
          cellAt(x, y + 1) !== id

        if (isCoast) {
          ctx.fillStyle = isVisited ? VISITED_AURA : OUTLINE_DARK
        } else if (isRegionBorder && isVisited) {
          ctx.fillStyle = VISITED_AURA_BRIGHT
        } else if (isHovered) {
          ctx.fillStyle = palette.hover
        } else if (isVisited) {
          const dither = (x + y) % 5 === 0
          ctx.fillStyle = dither ? palette.visitedLight : palette.visited
        } else {
          const dither = (x * 3 + y * 5) % 7 === 0
          ctx.fillStyle = dither ? palette.unvisitedLight : palette.unvisited
        }

        ctx.fillRect(x * PIXEL_SCALE, y * PIXEL_SCALE, PIXEL_SCALE, PIXEL_SCALE)
      }
    }

    // 4. Decorative 16-bit RPG Overworld Sprites (trees, mountains, Fuji, clouds, ship, plane)
    if (viewMode === 'world') {
      // North America
      drawPixelPine(ctx, 56, 36, PIXEL_SCALE)
      drawPixelPine(ctx, 68, 34, PIXEL_SCALE)
      drawPixelTree(ctx, 74, 48, PIXEL_SCALE)
      drawPixelMountain(ctx, 52, 50, PIXEL_SCALE)
      drawPixelCactus(ctx, 58, 66, PIXEL_SCALE)
      // South America
      drawPixelTree(ctx, 96, 108, PIXEL_SCALE)
      drawPixelTree(ctx, 104, 114, PIXEL_SCALE)
      drawPixelTree(ctx, 100, 124, PIXEL_SCALE)
      // Europe & Asia
      drawPixelPine(ctx, 174, 34, PIXEL_SCALE)
      drawPixelTree(ctx, 168, 46, PIXEL_SCALE)
      drawPixelPine(ctx, 214, 34, PIXEL_SCALE)
      drawPixelPine(ctx, 242, 32, PIXEL_SCALE)
      drawPixelMountain(ctx, 224, 54, PIXEL_SCALE)
      drawPixelMountain(ctx, 236, 58, PIXEL_SCALE)
      drawPixelTree(ctx, 250, 66, PIXEL_SCALE)
      // Africa & Middle East
      drawPixelCactus(ctx, 162, 74, PIXEL_SCALE)
      drawPixelCactus(ctx, 198, 72, PIXEL_SCALE)
      drawPixelTree(ctx, 178, 106, PIXEL_SCALE)
      drawPixelTree(ctx, 184, 116, PIXEL_SCALE)
      // Australia
      drawPixelCactus(ctx, 266, 126, PIXEL_SCALE)
      drawPixelTree(ctx, 278, 128, PIXEL_SCALE)
      // Charming ocean travelers
      drawPixelShip(ctx, 224, 114, PIXEL_SCALE)
      drawPixelPlane(ctx, 212, 134, PIXEL_SCALE)
      // Framing pixel clouds
      drawPixelCloud(ctx, 14, 18, PIXEL_SCALE)
      drawPixelCloud(ctx, 12, 78, PIXEL_SCALE)
      drawPixelCloud(ctx, 18, 146, PIXEL_SCALE)
      drawPixelCloud(ctx, 304, 20, PIXEL_SCALE)
      drawPixelCloud(ctx, 306, 92, PIXEL_SCALE)
      drawPixelCloud(ctx, 298, 150, PIXEL_SCALE)
    } else {
      // Japan overworld sprites
      drawPixelPine(ctx, 146, 36, PIXEL_SCALE)
      drawPixelPine(ctx, 158, 42, PIXEL_SCALE)
      drawPixelPine(ctx, 130, 82, PIXEL_SCALE)
      drawPixelFuji(ctx, 118, 130, PIXEL_SCALE)
      drawPixelTree(ctx, 98, 148, PIXEL_SCALE)
      drawPixelTree(ctx, 64, 176, PIXEL_SCALE)
      drawPixelShip(ctx, 174, 166, PIXEL_SCALE)
      drawPixelPlane(ctx, 166, 192, PIXEL_SCALE)
      drawPixelCloud(ctx, 196, 20, PIXEL_SCALE)
      drawPixelCloud(ctx, 198, 118, PIXEL_SCALE)
      drawPixelCloud(ctx, 24, 198, PIXEL_SCALE)

      // Okinawa northwest inset frame
      const boxW = Math.round(width * 0.28) * PIXEL_SCALE
      const boxH = Math.round(height * 0.28) * PIXEL_SCALE
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)'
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
    if (isDragging) return
    const id = getCellIdFromPointer(event)
    setHoveredCellId(id && activeSet.has(id) ? id : null)
  }

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.moved) return
    const id = getCellIdFromPointer(event)
    if (!id || !activeSet.has(id)) return

    if (viewMode === 'world' && id === 'JP') {
      resetView()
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

  // Pointer drag-to-pan (desktop & single-finger mobile when zoomed)
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return
    const target = event.target
    if (target instanceof Element && target.closest('button')) return
    setIsDragging(true)
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const stage = stageRef.current
    if (!drag || !stage) return
    const dxPx = event.clientX - drag.startX
    const dyPx = event.clientY - drag.startY
    if (Math.abs(dxPx) > 4 || Math.abs(dyPx) > 4) {
      drag.moved = true
    }
    const rect = stage.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return
    const dxPct = (dxPx / rect.width / zoom) * 100
    const dyPct = (dyPx / rect.height / zoom) * 100
    setPan(clampPan(drag.originX + dxPct, drag.originY + dyPct, zoom))
  }

  const handlePointerUp = () => {
    setIsDragging(false)
    window.setTimeout(() => {
      dragRef.current = null
    }, 0)
  }

  // Two-finger pinch-to-zoom on mobile
  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      const [t1, t2] = [event.touches[0], event.touches[1]]
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
      pinchRef.current = { initialDistance: dist, initialZoom: zoom }
    }
  }

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const [t1, t2] = [event.touches[0], event.touches[1]]
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
      if (pinchRef.current.initialDistance > 0) {
        const ratio = dist / pinchRef.current.initialDistance
        updateZoom(pinchRef.current.initialZoom * ratio)
      }
    }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length < 2) {
      pinchRef.current = null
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
    <div className="relative overflow-hidden rounded-2xl border border-raised bg-[#1458ad] shadow-xl">
      {/* Floating Zoom Controls (for dense regions like Kanto & Kansai) */}
      <div
        role="group"
        aria-label={t('zoomControlsLabel')}
        className="absolute right-2 top-2 z-30 flex items-center gap-0.5 rounded-lg border border-white/20 bg-[#070b14]/80 p-0.5 font-mono text-xs text-white shadow-lg backdrop-blur-sm sm:right-2.5 sm:top-2.5 sm:gap-1 sm:rounded-xl sm:p-1"
      >
        <button
          type="button"
          onClick={() => updateZoom(zoom - 0.5)}
          disabled={zoom <= MIN_ZOOM}
          aria-label={t('zoomOut')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          −
        </button>
        <button
          type="button"
          onClick={resetView}
          aria-label={t('zoomReset')}
          className={`min-w-[2rem] rounded-md px-1 py-0.5 text-[10px] transition hover:bg-white/15 sm:min-w-[2.5rem] sm:rounded-lg sm:px-1.5 sm:py-1 sm:text-[11px] ${focusRing}`}
        >
          {zoom.toFixed(zoom % 1 === 0 ? 0 : 1)}×
        </button>
        <button
          type="button"
          onClick={() => updateZoom(zoom + 0.5)}
          disabled={zoom >= MAX_ZOOM}
          aria-label={t('zoomIn')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          +
        </button>
      </div>

      {/* Interactive Zoom/Pan Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative mx-auto w-full overflow-hidden select-none ${
          zoom > 1 ? 'touch-none' : 'touch-pan-y'
        } ${
          isDragging
            ? 'cursor-grabbing'
            : zoom > 1
              ? 'cursor-grab'
              : 'cursor-default'
        } ${
          viewMode === 'world'
            ? 'aspect-[320/168]'
            : 'aspect-square max-w-[500px]'
        }`}
      >
        <div
          className="relative h-full w-full transition-transform duration-150 ease-out will-change-transform"
          style={{
            transform: `scale(${zoom}) translate(${pan.x}%, ${pan.y}%)`,
            transformOrigin: 'center center',
          }}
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
              hoveredCellId && !isDragging ? 'cursor-pointer' : ''
            }`}
            style={{ imageRendering: 'pixelated' }}
          />

          {viewMode === 'japan' && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-2 top-2 z-20 rounded bg-[#070b14]/80 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-blue-200"
            >
              {t('okinawaInset')}
            </span>
          )}

          {/* Clickable pixel-art pin markers (inverse-scaled so nearby pins spread apart cleanly on zoom) */}
          {visiblePins.map((pin) => {
            const left = viewMode === 'world' ? pin.pinX : (pin.japanPinX ?? 50)
            const top = viewMode === 'world' ? pin.pinY : (pin.japanPinY ?? 50)
            const isSelected = selectedPinKey === pin.key
            const isHovered = hoveredPinKey === pin.key

            return (
              <div
                key={pin.key}
                className="absolute z-20"
                style={{
                  left: `${left}%`,
                  top: `${top}%`,
                  transform: `translate(-50%, -50%) scale(${1 / zoom})`,
                }}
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
                  className={`group relative flex h-8 w-8 items-center justify-center rounded-sm transition-transform hover:scale-110 ${focusRing}`}
                >
                  {/* Pixel beacon pulse */}
                  <span
                    aria-hidden="true"
                    className={`absolute h-4 w-4 rounded-sm ${
                      isSelected
                        ? 'animate-ping bg-amber-300/75'
                        : 'animate-pulse bg-[#1761FF]/65'
                    }`}
                  />
                  {/* Crisp 16-bit diamond pin */}
                  <span
                    aria-hidden="true"
                    className={`relative block h-3.5 w-3.5 rotate-45 border-2 shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
                      isSelected
                        ? 'border-[#111827] bg-amber-400'
                        : 'border-white bg-[#1761FF] group-hover:bg-[#3b82f6]'
                    }`}
                  />
                </button>

                {(isHovered || isSelected) && (
                  <div
                    role="tooltip"
                    className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border border-blue-400/50 bg-[#0b1222]/95 px-2.5 py-1 text-xs font-medium text-ink shadow-lg backdrop-blur-sm"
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
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070b14]/55 p-4 text-center">
              <p className="rounded-lg border border-raised bg-surface/95 px-4 py-2 text-sm text-muted">
                {t('emptyState')}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Bottom RPG legend strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-raised bg-surface/95 px-3.5 py-2.5 text-xs text-muted sm:px-4">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 border border-[#1761FF] bg-[#84cc16]"
            />
            {t('legendVisited')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 border border-[#111827] bg-[#5a8f49]"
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

        <span className="font-mono text-[11px] text-blue-300/85">
          {zoom > 1
            ? t('panHint')
            : viewMode === 'world'
              ? t('worldHint')
              : t('japanHint')}
        </span>
      </div>
    </div>
  )
}

export default PixelWorldMap
