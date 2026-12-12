'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import {
  rasterizeGeoViewport,
  type GeoViewport,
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
import { JAPAN_BOUNDS, WORLD_BOUNDS } from '../../../lib/travel/projection'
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

const GRID_W = 240
const GRID_H = 128
const PIXEL_SCALE = 3

// Discrete Google Maps-style zoom steps:
// World: 1x (globe) -> 2x (continent) -> 4x (East Asia/Europe) -> 8x (Japan) -> 14x (Honshu regional)
// Japan: 1x (all Japan) -> 1.8x (Honshu + Shikoku + Kyushu) -> 2.8x (Chugoku..Kanto regional) -> 4x (Kanto/Kansai proximity)
const WORLD_ZOOM_STEPS = [1, 2, 4, 8, 14] as const
const JAPAN_ZOOM_STEPS = [1, 1.8, 2.8, 4] as const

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

// Japan wide regional base bounds (matching 240x128 aspect ratio nicely)
const JAPAN_VIEW_BASE: GeoViewport = {
  minLon: 122.0,
  maxLon: 151.0,
  minLat: 24.5,
  maxLat: 46.5,
}

const WORLD_VIEW_BASE: GeoViewport = {
  minLon: WORLD_BOUNDS.minLon,
  maxLon: WORLD_BOUNDS.maxLon,
  minLat: WORLD_BOUNDS.minLat,
  maxLat: WORLD_BOUNDS.maxLat,
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

/**
 * Reconstructs city-level (lon, lat) from normalized map percentages so pins
 * project accurately across all multi-level LOD zoom viewports without ever
 * exposing raw EXIF GPS.
 */
function pinToGeo(pin: TravelPinGroup): { lon: number; lat: number } {
  if (
    pin.countryCode === 'JP' &&
    pin.japanPinX !== null &&
    pin.japanPinY !== null
  ) {
    // Okinawa uses the top-left inset in normalized japanPinX/Y; map to Naha area
    if (pin.region === 'okinawa') {
      return { lon: 127.68, lat: 26.21 }
    }
    const lon =
      JAPAN_BOUNDS.minLon +
      (pin.japanPinX / 100) * (JAPAN_BOUNDS.maxLon - JAPAN_BOUNDS.minLon)
    const lat =
      JAPAN_BOUNDS.maxLat -
      (pin.japanPinY / 100) * (JAPAN_BOUNDS.maxLat - JAPAN_BOUNDS.minLat)
    return { lon, lat }
  }

  const lon =
    WORLD_BOUNDS.minLon +
    (pin.pinX / 100) * (WORLD_BOUNDS.maxLon - WORLD_BOUNDS.minLon)
  const lat =
    WORLD_BOUNDS.maxLat -
    (pin.pinY / 100) * (WORLD_BOUNDS.maxLat - WORLD_BOUNDS.minLat)
  return { lon, lat }
}

function computeViewport(
  base: GeoViewport,
  centerLon: number,
  centerLat: number,
  zoom: number
): GeoViewport {
  const baseLonSpan = base.maxLon - base.minLon
  const baseLatSpan = base.maxLat - base.minLat
  const halfLon = baseLonSpan / (2 * zoom)
  const halfLat = baseLatSpan / (2 * zoom)

  const clampedLon = clamp(
    centerLon,
    base.minLon + halfLon,
    base.maxLon - halfLon
  )
  const clampedLat = clamp(
    centerLat,
    base.minLat + halfLat,
    base.maxLat - halfLat
  )

  return {
    minLon: clampedLon - halfLon,
    maxLon: clampedLon + halfLon,
    minLat: clampedLat - halfLat,
    maxLat: clampedLat + halfLat,
  }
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

  const baseBounds = viewMode === 'world' ? WORLD_VIEW_BASE : JAPAN_VIEW_BASE
  const zoomSteps = viewMode === 'world' ? WORLD_ZOOM_STEPS : JAPAN_ZOOM_STEPS

  const [camera, setCamera] = useState<{
    centerLon: number
    centerLat: number
    zoom: number
  }>(() => ({
    centerLon: (baseBounds.minLon + baseBounds.maxLon) / 2,
    centerLat: (baseBounds.minLat + baseBounds.maxLat) / 2,
    zoom: 1,
  }))

  const [isDragging, setIsDragging] = useState<boolean>(false)
  const dragRef = useRef<{
    startX: number
    startY: number
    originLon: number
    originLat: number
    moved: boolean
  } | null>(null)
  const pinchRef = useRef<{
    initialDistance: number
    initialZoom: number
  } | null>(null)

  const viewport = useMemo(
    () =>
      computeViewport(
        baseBounds,
        camera.centerLon,
        camera.centerLat,
        camera.zoom
      ),
    [baseBounds, camera]
  )

  // Switch seamlessly to detailed Japanese regional polygons whenever zoomed in on Japan
  const useJapanDetail = viewMode === 'japan' || camera.zoom >= 4

  // Show persistent proximity city labels once zoomed to regional level
  const showCityLabels =
    (viewMode === 'japan' && camera.zoom >= 1.8) ||
    (viewMode === 'world' && camera.zoom >= 8)

  const grid = useMemo(
    () =>
      rasterizeGeoViewport(viewport, GRID_W, GRID_H, {
        useJapanDetail,
      }),
    [viewport, useJapanDetail]
  )

  const activeSet = useMemo<Set<string>>(() => {
    const combined = new Set<string>(visitedCountries)
    for (const region of visitedJapanRegions) {
      combined.add(region)
    }
    return combined
  }, [visitedCountries, visitedJapanRegions])

  const maxZoom = zoomSteps[zoomSteps.length - 1]

  const stepZoom = useCallback(
    (direction: 1 | -1, focusGeo?: { lon: number; lat: number }) => {
      setCamera((prev) => {
        let nextZoom = prev.zoom
        if (direction > 0) {
          const higher = zoomSteps.find((z) => z > prev.zoom + 0.05)
          nextZoom = higher ?? maxZoom
        } else {
          const lower = [...zoomSteps]
            .reverse()
            .find((z) => z < prev.zoom - 0.05)
          nextZoom = lower ?? 1
        }
        return {
          centerLon: focusGeo ? focusGeo.lon : prev.centerLon,
          centerLat: focusGeo ? focusGeo.lat : prev.centerLat,
          zoom: nextZoom,
        }
      })
    },
    [zoomSteps, maxZoom]
  )

  const resetCamera = useCallback(() => {
    setCamera({
      centerLon: (baseBounds.minLon + baseBounds.maxLon) / 2,
      centerLat: (baseBounds.minLat + baseBounds.maxLat) / 2,
      zoom: 1,
    })
  }, [baseBounds])

  // Paint the live LOD pixel-art viewport onto the canvas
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

    // 1. Ocean fill + coastal halos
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
      for (let x = 8 + ((y / 14) % 2) * 14; x < width - 10; x += 26) {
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
    const cliffDepth = 3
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
        } else if (isRegionBorder) {
          ctx.fillStyle = 'rgba(17, 24, 39, 0.28)'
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

    // 4. Geo-anchored 16-bit RPG Overworld Sprites (stay anchored to real geography as you zoom/pan!)
    const projectGeoToGrid = (lon: number, lat: number) => {
      const gx =
        ((lon - viewport.minLon) / (viewport.maxLon - viewport.minLon)) * width
      const gy =
        ((viewport.maxLat - lat) / (viewport.maxLat - viewport.minLat)) * height
      return { gx, gy }
    }

    const drawIfVisible = (
      lon: number,
      lat: number,
      drawFn: (
        c: CanvasRenderingContext2D,
        x: number,
        y: number,
        s: number
      ) => void
    ) => {
      const { gx, gy } = projectGeoToGrid(lon, lat)
      if (gx < 6 || gx > width - 6 || gy < 6 || gy > height - 6) return
      drawFn(ctx, gx, gy, PIXEL_SCALE)
    }

    if (useJapanDetail) {
      // Iconic Japanese landmarks & flora
      drawIfVisible(138.73, 35.36, drawPixelFuji) // Mt. Fuji
      drawIfVisible(142.8, 43.4, drawPixelPine) // Hokkaido
      drawIfVisible(144.2, 43.8, drawPixelPine)
      drawIfVisible(140.7, 39.2, drawPixelPine) // Tohoku
      drawIfVisible(137.8, 36.4, drawPixelMountain) // Japanese Alps (Nagano)
      drawIfVisible(133.2, 35.1, drawPixelTree) // Chugoku
      drawIfVisible(133.5, 33.7, drawPixelTree) // Shikoku
      drawIfVisible(131.0, 32.6, drawPixelTree) // Kyushu
      drawIfVisible(142.0, 33.0, drawPixelShip) // Pacific ship
      drawIfVisible(133.5, 31.2, drawPixelPlane) // Plane south of Shikoku
    } else {
      // World overworld sprites
      drawIfVisible(-105, 55, drawPixelPine)
      drawIfVisible(-88, 52, drawPixelPine)
      drawIfVisible(-82, 38, drawPixelTree)
      drawIfVisible(-110, 42, drawPixelMountain)
      drawIfVisible(-104, 24, drawPixelCactus)
      drawIfVisible(-60, -6, drawPixelTree)
      drawIfVisible(-52, -14, drawPixelTree)
      drawIfVisible(22, 54, drawPixelPine)
      drawIfVisible(12, 49, drawPixelTree)
      drawIfVisible(85, 56, drawPixelPine)
      drawIfVisible(86, 32, drawPixelMountain)
      drawIfVisible(100, 30, drawPixelMountain)
      drawIfVisible(112, 27, drawPixelTree)
      drawIfVisible(14, 22, drawPixelCactus)
      drawIfVisible(46, 23, drawPixelCactus)
      drawIfVisible(24, -4, drawPixelTree)
      drawIfVisible(128, -24, drawPixelCactus)
      drawIfVisible(144, -26, drawPixelTree)
      drawIfVisible(74, -18, drawPixelShip)
      drawIfVisible(64, -34, drawPixelPlane)
    }

    // Subtle framing clouds at zoom 1x
    if (camera.zoom === 1) {
      drawPixelCloud(ctx, 12, 16, PIXEL_SCALE)
      drawPixelCloud(ctx, 12, 112, PIXEL_SCALE)
      drawPixelCloud(ctx, width - 14, 110, PIXEL_SCALE)
    }
  }, [grid, activeSet, hoveredCellId, viewport, useJapanDetail, camera.zoom])

  const pointerToGeo = (
    clientX: number,
    clientY: number
  ): { lon: number; lat: number } | null => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return null
    const u = (clientX - rect.left) / rect.width
    const v = (clientY - rect.top) / rect.height
    return {
      lon: viewport.minLon + u * (viewport.maxLon - viewport.minLon),
      lat: viewport.maxLat - v * (viewport.maxLat - viewport.minLat),
    }
  }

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

    if (viewMode === 'world' && id === 'JP' && camera.zoom < 4) {
      onSelectJapanView()
      return
    }

    const matchingPin =
      viewMode === 'world' && !useJapanDetail
        ? pins.find((pin) => pin.countryCode === id)
        : pins.find((pin) => pin.region === id || pin.countryCode === id)

    if (matchingPin) {
      onSelectPin(matchingPin)
    }
  }

  const handleDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const geo = pointerToGeo(event.clientX, event.clientY)
    if (!geo) return
    stepZoom(1, geo)
  }

  // Drag-to-pan across the geographic map when zoomed in
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (camera.zoom <= 1) return
    const target = event.target
    if (target instanceof Element && target.closest('button')) return
    setIsDragging(true)
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originLon: camera.centerLon,
      originLat: camera.centerLat,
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
    const lonPerPx = (viewport.maxLon - viewport.minLon) / rect.width
    const latPerPx = (viewport.maxLat - viewport.minLat) / rect.height

    setCamera((prev) => ({
      ...prev,
      centerLon: drag.originLon - dxPx * lonPerPx,
      centerLat: drag.originLat + dyPx * latPerPx,
    }))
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
      pinchRef.current = { initialDistance: dist, initialZoom: camera.zoom }
    }
  }

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const [t1, t2] = [event.touches[0], event.touches[1]]
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
      if (pinchRef.current.initialDistance > 0) {
        const ratio = dist / pinchRef.current.initialDistance
        const nextZoom = clamp(pinchRef.current.initialZoom * ratio, 1, maxZoom)
        setCamera((prev) => ({ ...prev, zoom: nextZoom }))
      }
    }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length < 2) {
      pinchRef.current = null
    }
  }

  // Project pins into live viewport coordinates (hiding any pins panned off-screen)
  const projectedPins = useMemo(() => {
    const lonSpan = viewport.maxLon - viewport.minLon
    const latSpan = viewport.maxLat - viewport.minLat

    return pins
      .filter((pin) => viewMode === 'world' || pin.countryCode === 'JP')
      .map((pin) => {
        const { lon, lat } = pinToGeo(pin)
        const left = ((lon - viewport.minLon) / lonSpan) * 100
        const top = ((viewport.maxLat - lat) / latSpan) * 100
        return { pin, left, top }
      })
      .filter(
        ({ left, top }) => left >= -2 && left <= 102 && top >= -2 && top <= 102
      )
  }, [pins, viewMode, viewport])

  // Approximate horizontal scale bar in km (like Google Maps bottom-right scale)
  const approxScaleKm = useMemo(() => {
    const midLatRad =
      (((viewport.minLat + viewport.maxLat) / 2) * Math.PI) / 180
    const totalKm =
      (viewport.maxLon - viewport.minLon) * 111.32 * Math.cos(midLatRad)
    const rawBarKm = totalKm * 0.14
    const niceSteps = [20, 50, 100, 200, 500, 1000, 2000, 5000]
    return (
      niceSteps.find((step) => step >= rawBarKm) ??
      niceSteps[niceSteps.length - 1]
    )
  }, [viewport])

  return (
    <div className="relative overflow-hidden rounded-2xl border border-raised bg-[#1458ad] shadow-xl">
      {/* Floating Multi-Level LOD Zoom Controls */}
      <div
        role="group"
        aria-label={t('zoomControlsLabel')}
        className="absolute right-2 top-2 z-30 flex items-center gap-0.5 rounded-lg border border-white/20 bg-[#070b14]/85 p-0.5 font-mono text-xs text-white shadow-lg backdrop-blur-sm sm:right-2.5 sm:top-2.5 sm:gap-1 sm:rounded-xl sm:p-1"
      >
        <button
          type="button"
          onClick={() => stepZoom(-1)}
          disabled={camera.zoom <= 1}
          aria-label={t('zoomOut')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          −
        </button>
        <button
          type="button"
          onClick={resetCamera}
          aria-label={t('zoomReset')}
          className={`min-w-[2.2rem] rounded-md px-1 py-0.5 text-[10px] transition hover:bg-white/15 sm:min-w-[2.6rem] sm:rounded-lg sm:px-1.5 sm:py-1 sm:text-[11px] ${focusRing}`}
        >
          {camera.zoom.toFixed(camera.zoom % 1 === 0 ? 0 : 1)}×
        </button>
        <button
          type="button"
          onClick={() => stepZoom(1)}
          disabled={camera.zoom >= maxZoom}
          aria-label={t('zoomIn')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          +
        </button>
      </div>

      {/* Live Multi-Level Geographic Pixel Canvas Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative mx-auto aspect-[240/128] w-full overflow-hidden select-none ${
          camera.zoom > 1 ? 'touch-none' : 'touch-pan-y'
        } ${
          isDragging
            ? 'cursor-grabbing'
            : camera.zoom > 1
              ? 'cursor-grab'
              : 'cursor-default'
        }`}
      >
        <canvas
          ref={canvasRef}
          onMouseMove={handleCanvasMove}
          onMouseLeave={() => setHoveredCellId(null)}
          onClick={handleCanvasClick}
          onDoubleClick={handleDoubleClick}
          role="img"
          aria-label={
            viewMode === 'world' ? t('mapAriaWorld') : t('mapAriaJapan')
          }
          className={`block h-full w-full ${
            hoveredCellId && !isDragging ? 'cursor-pointer' : ''
          }`}
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Dynamic Geographic Scale Bar (Google Maps style) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 z-20 flex items-center gap-1.5 rounded bg-[#070b14]/75 px-2 py-0.5 font-mono text-[10px] text-blue-100 backdrop-blur-sm"
        >
          <span className="inline-block h-1.5 w-8 border-b-2 border-l-2 border-r-2 border-blue-200/80" />
          <span>{approxScaleKm} km</span>
        </div>

        {/* Clickable pixel-art pin markers */}
        {projectedPins.map(({ pin, left, top }) => {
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
                className={`group relative flex h-8 w-8 items-center justify-center rounded-sm transition-transform hover:scale-110 ${focusRing}`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute h-4 w-4 rounded-sm ${
                    isSelected
                      ? 'animate-ping bg-amber-300/75'
                      : 'animate-pulse bg-[#1761FF]/65'
                  }`}
                />
                <span
                  aria-hidden="true"
                  className={`relative block h-3.5 w-3.5 rotate-45 border-2 shadow-[0_2px_6px_rgba(0,0,0,0.65)] ${
                    isSelected
                      ? 'border-[#111827] bg-amber-400'
                      : 'border-white bg-[#1761FF] group-hover:bg-[#3b82f6]'
                  }`}
                />
              </button>

              {/* Show tooltip on hover/select, or compact proximity city label at regional zoom */}
              {(isHovered || isSelected || showCityLabels) && (
                <div
                  role={isHovered || isSelected ? 'tooltip' : undefined}
                  className={`pointer-events-none absolute bottom-full left-1/2 z-30 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium shadow-lg backdrop-blur-sm ${
                    isHovered || isSelected
                      ? 'border-blue-400/60 bg-[#0b1222]/95 text-white'
                      : 'border-white/20 bg-[#070b14]/80 text-blue-50'
                  }`}
                >
                  <span className="font-semibold">{pin.city}</span>
                  <span className="ml-1 font-mono text-[10px] text-blue-300">
                    {pin.items.length}
                  </span>
                </div>
              )}
            </div>
          )
        })}

        {projectedPins.length === 0 && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070b14]/55 p-4 text-center">
            <p className="rounded-lg border border-raised bg-surface/95 px-4 py-2 text-sm text-muted">
              {t('emptyState')}
            </p>
          </div>
        )}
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
          {camera.zoom > 1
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
