'use client'

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'

import { focusRing } from '../components/common/classes'
import PinIcon, { PIN_CATEGORY_BORDER, PIN_CATEGORY_GLOW } from './PinIcon'
import {
  DISPLAY_WORLD_BOUNDS,
  rasterizeGeoViewport,
  wrapDisplayLon,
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
import {
  buildTravelImageUrl,
  buildTravelVideoPosterUrl,
} from '../../../lib/travel/cloudinary'
import type {
  JapanRegion,
  MapViewMode,
  TravelCityPreviewMedia,
  TravelPinDisplay,
} from '../../../lib/travel/types'

interface CameraState {
  centerLon: number
  centerLat: number
  zoom: number
}

interface PixelWorldMapProps {
  /** Incremented trigger to smoothly fly camera to 'world' or 'japan' preset. */
  cameraPreset: { mode: MapViewMode; seq: number }
  pins: TravelPinDisplay[]
  visitedCountries: Set<string>
  visitedJapanRegions: Set<JapanRegion>
  selectedPinKey: string | null
  cloudinaryCloudName?: string | null
  onSelectPin: (pin: TravelPinDisplay) => void
  onFocusModeChange?: (mode: MapViewMode) => void
}

function getPreviewThumbUrl(
  media: TravelCityPreviewMedia,
  cloudName: string
): string {
  if (media.mediaType === 'video') {
    return buildTravelVideoPosterUrl(
      media.cloudinaryPublicId,
      cloudName,
      400,
      'auto'
    )
  }
  return buildTravelImageUrl(media.cloudinaryPublicId, cloudName, 400)
}

function formatYearSpan(startIso: string, endIso: string): string | null {
  const startYr = new Date(startIso).getUTCFullYear()
  const endYr = new Date(endIso).getUTCFullYear()
  if (!Number.isFinite(startYr)) return null
  if (!Number.isFinite(endYr) || startYr === endYr) return String(startYr)
  return `${startYr}–${endYr}`
}

const GRID_W = 240
const GRID_H = 128
const PIXEL_SCALE = 3

const MIN_ZOOM = 1
const MAX_ZOOM = 400
const PHOTO_PIN_ZOOM_THRESHOLD = 80
const MAX_VISIBLE_PHOTO_PINS = 8

const WORLD_PRESET: CameraState = {
  centerLon: (DISPLAY_WORLD_BOUNDS.minLon + DISPLAY_WORLD_BOUNDS.maxLon) / 2,
  centerLat: (DISPLAY_WORLD_BOUNDS.minLat + DISPLAY_WORLD_BOUNDS.maxLat) / 2,
  zoom: 1,
}

// Asia default preset (matches 1.8x framing across India, SE Asia, Singapore, Taiwan, Korea & Japan)
const ASIA_PRESET: CameraState = {
  centerLon: 105,
  centerLat: 23,
  zoom: 1.8,
}

// Japan overview preset on the unified World map (frames Kyushu..Hokkaido cleanly)
const JAPAN_PRESET: CameraState = {
  centerLon: 136.8,
  centerLat: 36.4,
  zoom: 6.5,
}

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

const WORLD_VIEW_BASE: GeoViewport = DISPLAY_WORLD_BOUNDS

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function pinToGeo(pin: TravelPinDisplay): { lon: number; lat: number } {
  if (
    pin.countryCode === 'JP' &&
    pin.japanPinX !== null &&
    pin.japanPinY !== null
  ) {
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

  const lon = wrapDisplayLon(
    WORLD_BOUNDS.minLon +
      (pin.pinX / 100) * (WORLD_BOUNDS.maxLon - WORLD_BOUNDS.minLon)
  )
  const lat =
    WORLD_BOUNDS.maxLat -
    (pin.pinY / 100) * (WORLD_BOUNDS.maxLat - WORLD_BOUNDS.minLat)
  return { lon, lat }
}

function clampCamera(cam: CameraState): CameraState {
  const zoom = clamp(cam.zoom, MIN_ZOOM, MAX_ZOOM)
  const baseLonSpan = WORLD_VIEW_BASE.maxLon - WORLD_VIEW_BASE.minLon
  const baseLatSpan = WORLD_VIEW_BASE.maxLat - WORLD_VIEW_BASE.minLat
  const halfLon = baseLonSpan / (2 * zoom)
  const halfLat = baseLatSpan / (2 * zoom)

  return {
    centerLon: clamp(
      cam.centerLon,
      WORLD_VIEW_BASE.minLon + halfLon,
      WORLD_VIEW_BASE.maxLon - halfLon
    ),
    centerLat: clamp(
      cam.centerLat,
      WORLD_VIEW_BASE.minLat + halfLat,
      WORLD_VIEW_BASE.maxLat - halfLat
    ),
    zoom,
  }
}

function computeViewport(cam: CameraState): GeoViewport {
  const clamped = clampCamera(cam)
  const baseLonSpan = WORLD_VIEW_BASE.maxLon - WORLD_VIEW_BASE.minLon
  const baseLatSpan = WORLD_VIEW_BASE.maxLat - WORLD_VIEW_BASE.minLat
  const halfLon = baseLonSpan / (2 * clamped.zoom)
  const halfLat = baseLatSpan / (2 * clamped.zoom)

  return {
    minLon: clamped.centerLon - halfLon,
    maxLon: clamped.centerLon + halfLon,
    minLat: clamped.centerLat - halfLat,
    maxLat: clamped.centerLat + halfLat,
  }
}

function resolveFocusMode(cam: CameraState): MapViewMode {
  if (
    cam.zoom >= 4.5 &&
    cam.centerLon >= 122 &&
    cam.centerLon <= 152 &&
    cam.centerLat >= 23 &&
    cam.centerLat <= 48
  ) {
    return 'japan'
  }
  if (
    cam.zoom >= 1.4 &&
    cam.centerLon >= 60 &&
    cam.centerLon <= 165 &&
    cam.centerLat >= -15 &&
    cam.centerLat <= 55
  ) {
    return 'asia'
  }
  return 'world'
}

function presetForMode(mode: MapViewMode): CameraState {
  if (mode === 'japan') return JAPAN_PRESET
  if (mode === 'asia') return ASIA_PRESET
  return WORLD_PRESET
}

const JAPAN_REGION_LABELS: Record<string, { en: string; jp: string }> = {
  hokkaido: { en: 'Hokkaido, Japan', jp: '北海道・日本' },
  tohoku: { en: 'Tohoku, Japan', jp: '東北・日本' },
  kanto: { en: 'Kanto, Japan', jp: '関東・日本' },
  chubu: { en: 'Chubu, Japan', jp: '中部・日本' },
  kansai: { en: 'Kansai, Japan', jp: '関西・日本' },
  chugoku: { en: 'Chugoku, Japan', jp: '中国地方・日本' },
  shikoku: { en: 'Shikoku, Japan', jp: '四国・日本' },
  kyushu: { en: 'Kyushu, Japan', jp: '九州・日本' },
  okinawa: { en: 'Okinawa, Japan', jp: '沖縄・日本' },
}

const displayNamesCache = new Map<string, Intl.DisplayNames>()

function resolveRegionLabel(id: string, locale: string): string | null {
  const jpRegion = JAPAN_REGION_LABELS[id]
  if (jpRegion) {
    return locale === 'jp' ? jpRegion.jp : jpRegion.en
  }
  if (/^[A-Z]{2}$/.test(id)) {
    try {
      const lang = locale === 'jp' ? 'ja' : 'en'
      let displayNames = displayNamesCache.get(lang)
      if (!displayNames) {
        displayNames = new Intl.DisplayNames([lang], { type: 'region' })
        displayNamesCache.set(lang, displayNames)
      }
      return displayNames.of(id) ?? id
    } catch {
      return id
    }
  }
  return null
}

const PixelWorldMap: React.FunctionComponent<PixelWorldMapProps> = ({
  cameraPreset,
  pins,
  visitedCountries,
  visitedJapanRegions,
  selectedPinKey,
  cloudinaryCloudName,
  onSelectPin,
  onFocusModeChange,
}) => {
  const t = useTranslations('TravelPage')
  const locale = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const hoverTooltipRef = useRef<HTMLDivElement>(null)
  const hoverCursorRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const [hoveredCellId, setHoveredCellId] = useState<string | null>(null)
  const [hoveredPinKey, setHoveredPinKey] = useState<string | null>(null)
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>(
    {
      width: 960,
      height: 512,
    }
  )

  const initialCamera = presetForMode(cameraPreset.mode)
  const [camera, setCamera] = useState<CameraState>(initialCamera)
  const cameraRef = useRef<CameraState>(initialCamera)
  const animFrameRef = useRef<number | null>(null)
  const pendingCameraRef = useRef<CameraState | null>(null)
  const flushFrameRef = useRef<number | null>(null)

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

  const cancelAnimation = useCallback(() => {
    if (animFrameRef.current !== null) {
      window.cancelAnimationFrame(animFrameRef.current)
      animFrameRef.current = null
    }
  }, [])

  const applyCamera = useCallback(
    (next: CameraState, options?: { interactive?: boolean }) => {
      const clamped = clampCamera(next)
      cameraRef.current = clamped
      if (options?.interactive) {
        pendingCameraRef.current = clamped
        if (flushFrameRef.current === null) {
          flushFrameRef.current = window.requestAnimationFrame(() => {
            flushFrameRef.current = null
            if (pendingCameraRef.current) {
              setCamera(pendingCameraRef.current)
              pendingCameraRef.current = null
            }
          })
        }
        return
      }
      setCamera(clamped)
    },
    []
  )

  /**
   * Smoothly animates the camera (logarithmic zoom easing, like Google Maps flyTo).
   */
  const animateCameraTo = useCallback(
    (target: CameraState, durationMs = 360) => {
      cancelAnimation()
      const start = cameraRef.current
      const end = clampCamera(target)
      const startLogZ = Math.log(start.zoom)
      const endLogZ = Math.log(end.zoom)
      const startTime = performance.now()

      const tick = (now: number) => {
        const progress = Math.min(1, (now - startTime) / durationMs)
        // Ease-out cubic
        const eased = 1 - Math.pow(1 - progress, 3)
        const zoom = Math.exp(startLogZ + (endLogZ - startLogZ) * eased)
        const centerLon =
          start.centerLon + (end.centerLon - start.centerLon) * eased
        const centerLat =
          start.centerLat + (end.centerLat - start.centerLat) * eased

        applyCamera({ centerLon, centerLat, zoom })

        if (progress < 1) {
          animFrameRef.current = window.requestAnimationFrame(tick)
        } else {
          animFrameRef.current = null
        }
      }

      animFrameRef.current = window.requestAnimationFrame(tick)
    },
    [cancelAnimation, applyCamera]
  )

  useEffect(
    () => () => {
      cancelAnimation()
      if (flushFrameRef.current !== null) {
        window.cancelAnimationFrame(flushFrameRef.current)
      }
    },
    [cancelAnimation]
  )

  // Fly smoothly when user clicks the World / Asia / Japan preset buttons
  const lastSeqRef = useRef<number>(cameraPreset.seq)
  useEffect(() => {
    if (cameraPreset.seq === lastSeqRef.current) return
    lastSeqRef.current = cameraPreset.seq
    animateCameraTo(presetForMode(cameraPreset.mode), 440)
  }, [cameraPreset, animateCameraTo])

  // Keep parent World/Asia/Japan active pill synced as user zooms/pans continuously
  useEffect(() => {
    if (!onFocusModeChange) return
    onFocusModeChange(resolveFocusMode(camera))
  }, [camera, onFocusModeChange])

  // Continuous cursor-centered mouse wheel & trackpad pinch zoom
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return

    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      cancelAnimation()

      const rect = stage.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return

      const current = cameraRef.current
      const vp = computeViewport(current)

      // Normalized cursor position (0..1) inside the map viewport
      const u = clamp((event.clientX - rect.left) / rect.width, 0, 1)
      const v = clamp((event.clientY - rect.top) / rect.height, 0, 1)

      // Geographic point currently under the cursor
      const cursorLon = vp.minLon + u * (vp.maxLon - vp.minLon)
      const cursorLat = vp.maxLat - v * (vp.maxLat - vp.minLat)

      // Smooth exponential zoom factor from wheel delta
      const sensitivity = event.ctrlKey ? 0.012 : 0.0022
      const factor = Math.exp(-event.deltaY * sensitivity)
      const nextZoom = clamp(current.zoom * factor, MIN_ZOOM, MAX_ZOOM)

      const baseLonSpan = WORLD_VIEW_BASE.maxLon - WORLD_VIEW_BASE.minLon
      const baseLatSpan = WORLD_VIEW_BASE.maxLat - WORLD_VIEW_BASE.minLat
      const nextLonSpan = baseLonSpan / nextZoom
      const nextLatSpan = baseLatSpan / nextZoom

      // Keep the geographic point under the cursor anchored in place
      const nextMinLon = cursorLon - u * nextLonSpan
      const nextMaxLat = cursorLat + v * nextLatSpan

      applyCamera(
        {
          centerLon: nextMinLon + nextLonSpan / 2,
          centerLat: nextMaxLat - nextLatSpan / 2,
          zoom: nextZoom,
        },
        { interactive: true }
      )
    }

    stage.addEventListener('wheel', handleWheel, { passive: false })
    return () => stage.removeEventListener('wheel', handleWheel)
  }, [cancelAnimation, applyCamera])

  const viewport = useMemo(() => computeViewport(camera), [camera])

  // Seamlessly switch to detailed Japanese regional coastlines once zoomed in past 3.5x
  const useJapanDetail = camera.zoom >= 3.5

  // Track live stage pixel dimensions for responsive label collision decluttering
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || typeof ResizeObserver === 'undefined') return
    const updateSize = () => {
      const rect = stage.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 &&
          Math.abs(prev.height - rect.height) < 1
            ? prev
            : { width: rect.width, height: rect.height }
        )
      }
    }
    updateSize()
    const observer = new ResizeObserver(updateSize)
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])

  // Show non-overlapping city labels once zoomed in past 2.5x (Google Maps-style
  // pixel-space collision decluttering adapts automatically to mobile & desktop)
  const showCityLabels = camera.zoom >= 2.5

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

  const zoomBy = useCallback(
    (multiplier: number, focusGeo?: { lon: number; lat: number }) => {
      const current = cameraRef.current
      animateCameraTo(
        {
          centerLon: focusGeo ? focusGeo.lon : current.centerLon,
          centerLat: focusGeo ? focusGeo.lat : current.centerLat,
          zoom: clamp(current.zoom * multiplier, MIN_ZOOM, MAX_ZOOM),
        },
        260
      )
    },
    [animateCameraTo]
  )

  // Paint the live LOD pixel-art viewport onto the canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const { width, height, cells, biomes } = grid
    const targetW = width * PIXEL_SCALE
    const targetH = height * PIXEL_SCALE
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW
      canvas.height = targetH
    }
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

        // Subtle regional border line overlaid on top of filled land when zoomed in
        if (!isCoast && isRegionBorder && !isVisited && useJapanDetail) {
          ctx.fillStyle = 'rgba(17, 24, 39, 0.22)'
          ctx.fillRect(
            x * PIXEL_SCALE,
            y * PIXEL_SCALE,
            PIXEL_SCALE,
            PIXEL_SCALE
          )
        }
      }
    }

    // 4. Geo-anchored 16-bit RPG Overworld Sprites
    const projectGeoToGrid = (lon: number, lat: number) => {
      const displayLon = wrapDisplayLon(lon)
      const gx =
        ((displayLon - viewport.minLon) / (viewport.maxLon - viewport.minLon)) *
        width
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
      drawIfVisible(138.73, 35.36, drawPixelFuji) // Mt. Fuji
      drawIfVisible(142.8, 43.4, drawPixelPine) // Hokkaido
      drawIfVisible(144.2, 43.8, drawPixelPine)
      drawIfVisible(140.7, 39.2, drawPixelPine) // Tohoku
      drawIfVisible(137.8, 36.4, drawPixelMountain) // Japanese Alps
      drawIfVisible(133.2, 35.1, drawPixelTree) // Chugoku
      drawIfVisible(133.5, 33.7, drawPixelTree) // Shikoku
      drawIfVisible(131.0, 32.6, drawPixelTree) // Kyushu
      drawIfVisible(142.0, 33.0, drawPixelShip) // Pacific ship
      drawIfVisible(133.5, 31.2, drawPixelPlane) // Plane
    } else {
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

    if (camera.zoom <= 1.2) {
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
    const stage = stageRef.current
    if (!stage) return
    const rect = stage.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return

    const relX = event.clientX - rect.left
    const relY = event.clientY - rect.top
    const tx = relX > rect.width - 150 ? Math.max(8, relX - 130) : relX + 14
    const ty = relY < 44 ? relY + 18 : relY - 34
    hoverCursorRef.current = { x: tx, y: ty }
    if (hoverTooltipRef.current) {
      hoverTooltipRef.current.style.transform = `translate3d(${tx}px, ${ty}px, 0)`
    }

    const gx = Math.floor((relX / rect.width) * grid.width)
    const gy = Math.floor((relY / rect.height) * grid.height)
    const id =
      gx >= 0 && gx < grid.width && gy >= 0 && gy < grid.height
        ? grid.cells[gy * grid.width + gx] || null
        : null
    const nextHover = id && activeSet.has(id) ? id : null
    setHoveredCellId((prev) => (prev === nextHover ? prev : nextHover))
  }

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (dragRef.current?.moved) return
    const id = getCellIdFromPointer(event)
    if (!id || !activeSet.has(id)) return

    // Clicking Japan while zoomed out smoothly flies into Japan!
    if (id === 'JP' && camera.zoom < 4) {
      animateCameraTo(JAPAN_PRESET, 440)
      return
    }

    const matchingPin = !useJapanDetail
      ? pins.find((pin) => pin.countryCode === id)
      : pins.find((pin) => pin.region === id || pin.countryCode === id)

    if (matchingPin) {
      onSelectPin(matchingPin)
    }
  }

  const handleDoubleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const geo = pointerToGeo(event.clientX, event.clientY)
    if (!geo) return
    zoomBy(1.8, geo)
  }

  // Drag-to-pan when zoomed in
  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (cameraRef.current.zoom <= 1.01) return
    const target = event.target
    if (target instanceof Element && target.closest('button')) return
    cancelAnimation()
    setIsDragging(true)
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originLon: cameraRef.current.centerLon,
      originLat: cameraRef.current.centerLat,
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pinchRef.current) return
    const drag = dragRef.current
    const stage = stageRef.current
    if (!drag || !stage) return
    const dxPx = event.clientX - drag.startX
    const dyPx = event.clientY - drag.startY
    if (Math.abs(dxPx) > 4 || Math.abs(dyPx) > 4) {
      drag.moved = true
    }
    const rectW = stageSize.width
    const rectH = stageSize.height
    if (rectW === 0 || rectH === 0) return
    const lonPerPx = (viewport.maxLon - viewport.minLon) / rectW
    const latPerPx = (viewport.maxLat - viewport.minLat) / rectH

    applyCamera(
      {
        centerLon: drag.originLon - dxPx * lonPerPx,
        centerLat: drag.originLat + dyPx * latPerPx,
        zoom: cameraRef.current.zoom,
      },
      { interactive: true }
    )
  }

  const handlePointerUp = () => {
    setIsDragging(false)
    window.setTimeout(() => {
      dragRef.current = null
    }, 0)
  }

  // Continuous 2-finger pinch-to-zoom on mobile
  const handleTouchStart = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2) {
      cancelAnimation()
      const [t1, t2] = [event.touches[0], event.touches[1]]
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
      pinchRef.current = {
        initialDistance: dist,
        initialZoom: cameraRef.current.zoom,
      }
    }
  }

  const handleTouchMove = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const [t1, t2] = [event.touches[0], event.touches[1]]
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY)
      if (pinchRef.current.initialDistance > 0) {
        const ratio = dist / pinchRef.current.initialDistance
        applyCamera(
          {
            ...cameraRef.current,
            zoom: clamp(
              pinchRef.current.initialZoom * ratio,
              MIN_ZOOM,
              MAX_ZOOM
            ),
          },
          { interactive: true }
        )
      }
    }
  }

  const handleTouchEnd = (event: React.TouchEvent<HTMLDivElement>) => {
    if (event.touches.length < 2) {
      pinchRef.current = null
    }
  }

  const pinsWithGeo = useMemo(
    () => pins.map((pin) => ({ pin, ...pinToGeo(pin) })),
    [pins]
  )

  // Project ALL pins onto the unified continuous map + greedy screen-space
  // label decluttering (like Google Maps) so dense clusters like Greater Tokyo
  // never stack unreadable overlapping badges.
  const projectedPins = useMemo(() => {
    const lonSpan = viewport.maxLon - viewport.minLon
    const latSpan = viewport.maxLat - viewport.minLat

    const visible = pinsWithGeo
      .map(({ pin, lon, lat }) => {
        const left = ((lon - viewport.minLon) / lonSpan) * 100
        const top = ((viewport.maxLat - lat) / latSpan) * 100
        return { pin, left, top }
      })
      .filter(
        ({ left, top }) => left >= -2 && left <= 102 && top >= -2 && top <= 102
      )

    const placedLabelKeys = new Set<string>()
    const placedPhotoKeys = new Set<string>()
    const showPhotoPins =
      camera.zoom >= PHOTO_PIN_ZOOM_THRESHOLD && Boolean(cloudinaryCloudName)

    if (showCityLabels || showPhotoPins) {
      const { width: stageW, height: stageH } = stageSize
      const isCompact = stageW < 560
      const charPx = isCompact ? 6.1 : 6.7
      const padPx = isCompact ? 26 : 32
      const labelH = isCompact ? 20 : 23
      const marginX = 6
      const marginY = 4

      // Keep labels & photo pins clear of top-right zoom controls & bottom-right scale bar
      const placedBoxes: Array<{
        minX: number
        maxX: number
        minY: number
        maxY: number
      }> = [
        { minX: stageW - 136, maxX: stageW, minY: 0, maxY: 48 },
        { minX: stageW - 116, maxX: stageW, minY: stageH - 34, maxY: stageH },
      ]

      const pinBoxes = visible.map(({ pin, left, top }) => {
        const px = (left / 100) * stageW
        const py = (top / 100) * stageH
        return {
          key: pin.key,
          minX: px - 14,
          maxX: px + 14,
          minY: py - 14,
          maxY: py + 14,
        }
      })

      const sorted = [...visible].sort(
        (a, b) => b.pin.storyCount - a.pin.storyCount
      )

      // 1. Place compact 1-photo mini-frame pins first at high zoom (>= 80x)
      if (showPhotoPins) {
        const frameW = isCompact ? 42 : 50
        const frameH = isCompact ? 54 : 64
        for (const { pin, left, top } of sorted) {
          if (placedPhotoKeys.size >= MAX_VISIBLE_PHOTO_PINS) break
          if (!pin.previewMedia?.length) continue
          const px = (left / 100) * stageW
          const py = (top / 100) * stageH
          const box = {
            minX: px - frameW / 2,
            maxX: px + frameW / 2,
            minY: py - frameH - 4,
            maxY: py + 4,
          }
          if (
            box.minX < 6 ||
            box.maxX > stageW - 6 ||
            box.minY < 6 ||
            box.maxY > stageH - 6
          ) {
            continue
          }
          const overlapsPlaced = placedBoxes.some(
            (b) =>
              box.minX - marginX < b.maxX &&
              box.maxX + marginX > b.minX &&
              box.minY - marginY < b.maxY &&
              box.maxY + marginY > b.minY
          )
          const overlapsOtherPin = pinBoxes.some(
            (p) =>
              p.key !== pin.key &&
              box.minX - 2 < p.maxX &&
              box.maxX + 2 > p.minX &&
              box.minY - 2 < p.maxY &&
              box.maxY + 2 > p.minY
          )
          if (!overlapsPlaced && !overlapsOtherPin) {
            placedBoxes.push(box)
            placedPhotoKeys.add(pin.key)
          }
        }
      }

      // 2. Place text labels for remaining pins (or below mini-frame pins)
      if (showCityLabels) {
        for (const { pin, left, top } of sorted) {
          const px = (left / 100) * stageW
          const py = (top / 100) * stageH
          const isPhotoPin = placedPhotoKeys.has(pin.key)
          const textLen = pin.city.length + String(pin.storyCount).length
          const halfW = (textLen * charPx + padPx) / 2
          const pinClearanceY = isPhotoPin ? (isCompact ? 58 : 68) : 18
          const box = {
            minX: px - halfW,
            maxX: px + halfW,
            minY: py - pinClearanceY - labelH,
            maxY: py - pinClearanceY,
          }

          // Skip labels that would clip off the map viewport edges
          if (
            box.minX < 4 ||
            box.maxX > stageW - 4 ||
            box.minY < 4 ||
            box.maxY > stageH - 4
          ) {
            continue
          }

          const overlapsPlaced = placedBoxes.some(
            (b) =>
              box.minX - marginX < b.maxX &&
              box.maxX + marginX > b.minX &&
              box.minY - marginY < b.maxY &&
              box.maxY + marginY > b.minY
          )
          const overlapsOtherPin = pinBoxes.some(
            (p) =>
              p.key !== pin.key &&
              box.minX - 2 < p.maxX &&
              box.maxX + 2 > p.minX &&
              box.minY - 2 < p.maxY &&
              box.maxY + 2 > p.minY
          )
          if (!overlapsPlaced && !overlapsOtherPin) {
            placedBoxes.push(box)
            placedLabelKeys.add(pin.key)
          }
        }
      }
    }

    return visible.map((entry) => ({
      ...entry,
      showLabel: placedLabelKeys.has(entry.pin.key),
      showPhotoPin: placedPhotoKeys.has(entry.pin.key),
    }))
  }, [
    pinsWithGeo,
    viewport,
    showCityLabels,
    stageSize,
    camera.zoom,
    cloudinaryCloudName,
  ])

  const approxScaleKm = useMemo(() => {
    const midLatRad =
      (((viewport.minLat + viewport.maxLat) / 2) * Math.PI) / 180
    const totalKm =
      (viewport.maxLon - viewport.minLon) * 111.32 * Math.cos(midLatRad)
    const rawBarKm = totalKm * 0.14
    const niceSteps = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]
    return (
      niceSteps.find((step) => step >= rawBarKm) ??
      niceSteps[niceSteps.length - 1]
    )
  }, [viewport])

  const hoveredRegionLabel = useMemo(() => {
    if (!hoveredCellId || isDragging) return null
    return resolveRegionLabel(hoveredCellId, locale)
  }, [hoveredCellId, isDragging, locale])

  const zoomLabel =
    camera.zoom >= 10
      ? `${Math.round(camera.zoom)}×`
      : `${camera.zoom.toFixed(1)}×`

  return (
    <div className="relative overflow-hidden rounded-2xl border border-raised bg-[#1458ad] shadow-xl">
      {/* Floating Continuous Zoom Controls */}
      <div
        role="group"
        aria-label={t('zoomControlsLabel')}
        className="absolute right-2 top-2 z-30 flex items-center gap-0.5 rounded-lg border border-white/20 bg-[#070b14]/85 p-0.5 font-mono text-xs text-white shadow-lg backdrop-blur-sm sm:right-2.5 sm:top-2.5 sm:gap-1 sm:rounded-xl sm:p-1"
      >
        <button
          type="button"
          onClick={() => zoomBy(1 / 1.5)}
          disabled={camera.zoom <= MIN_ZOOM + 0.01}
          aria-label={t('zoomOut')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          −
        </button>
        <button
          type="button"
          onClick={() => animateCameraTo(WORLD_PRESET, 400)}
          aria-label={t('zoomReset')}
          className={`min-w-[2.4rem] rounded-md px-1 py-0.5 text-[10px] transition hover:bg-white/15 sm:min-w-[2.8rem] sm:rounded-lg sm:px-1.5 sm:py-1 sm:text-[11px] ${focusRing}`}
        >
          {zoomLabel}
        </button>
        <button
          type="button"
          onClick={() => zoomBy(1.5)}
          disabled={camera.zoom >= MAX_ZOOM - 0.01}
          aria-label={t('zoomIn')}
          className={`flex h-6 w-6 items-center justify-center rounded-md transition hover:bg-white/15 disabled:opacity-35 sm:h-7 sm:w-7 sm:rounded-lg ${focusRing}`}
        >
          +
        </button>
      </div>

      {/* Unified Continuous Multi-Level Geographic Pixel Canvas Stage */}
      <div
        ref={stageRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className={`relative mx-auto aspect-[4/3] w-full overflow-hidden select-none sm:aspect-[240/128] ${
          camera.zoom > 1.01 ? 'touch-none' : 'touch-pan-y'
        } ${
          isDragging
            ? 'cursor-grabbing'
            : camera.zoom > 1.01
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
            resolveFocusMode(camera) === 'japan'
              ? t('mapAriaJapan')
              : resolveFocusMode(camera) === 'asia'
                ? t('mapAriaAsia')
                : t('mapAriaWorld')
          }
          className={`block h-full w-full ${
            hoveredCellId && !isDragging ? 'cursor-pointer' : ''
          }`}
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Cursor-Following Hovered Country / Region Tooltip */}
        {hoveredRegionLabel && hoveredCellId && !hoveredPinKey && (
          <div
            ref={(el) => {
              hoverTooltipRef.current = el
              if (el) {
                const { x, y } = hoverCursorRef.current
                el.style.transform = `translate3d(${x}px, ${y}px, 0)`
              }
            }}
            aria-live="polite"
            className="pointer-events-none absolute left-0 top-0 z-40 flex items-center gap-1.5 whitespace-nowrap rounded-md border border-blue-400/50 bg-[#070b14]/90 px-2.5 py-1 text-xs font-medium text-white shadow-lg backdrop-blur-sm"
          >
            <span
              aria-hidden="true"
              className="inline-block h-2 w-2 border border-[#1761FF] bg-[#84cc16]"
            />
            <span>{hoveredRegionLabel}</span>
          </div>
        )}

        {/* Dynamic Geographic Scale Bar */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-2 right-2 z-20 flex items-center gap-1.5 rounded bg-[#070b14]/75 px-2 py-0.5 font-mono text-[10px] text-blue-100 backdrop-blur-sm"
        >
          <span className="inline-block h-1.5 w-8 border-b-2 border-l-2 border-r-2 border-blue-200/80" />
          <span>{approxScaleKm} km</span>
        </div>

        {/* Clickable pixel-art pin markers */}
        {projectedPins.map(({ pin, left, top, showLabel, showPhotoPin }) => {
          const isSelected = selectedPinKey === pin.key
          const isHovered = hoveredPinKey === pin.key
          const coverMedia = pin.previewMedia?.[0]
          const coverThumbUrl =
            showPhotoPin && cloudinaryCloudName && coverMedia
              ? getPreviewThumbUrl(coverMedia, cloudinaryCloudName)
              : null

          return (
            <div
              key={pin.key}
              className={`absolute -translate-x-1/2 ${
                coverThumbUrl ? '-translate-y-full' : '-translate-y-1/2'
              } ${isHovered || isSelected ? 'z-30' : 'z-20'}`}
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
                  count: pin.storyCount,
                })}
                className={`group relative flex items-center justify-center rounded-sm transition-transform hover:scale-105 ${
                  coverThumbUrl ? 'pb-1' : 'h-8 w-8 hover:scale-110'
                } ${focusRing}`}
              >
                {coverThumbUrl ? (
                  <span
                    className={`relative block h-12 w-9 rounded-md border-[1.5px] bg-[#0b1222] p-0.5 shadow-[0_6px_16px_rgba(0,0,0,0.85)] sm:h-14 sm:w-11 ${
                      isSelected
                        ? 'scale-105 border-amber-300 ring-2 ring-amber-300/50'
                        : `${PIN_CATEGORY_BORDER[pin.category]} group-hover:border-white`
                    }`}
                  >
                    <span className="relative block h-full w-full overflow-hidden rounded-[3px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={coverThumbUrl}
                        alt={pin.city}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                      {coverMedia?.mediaType === 'video' && (
                        <span
                          aria-hidden="true"
                          className="absolute bottom-0.5 right-0.5 rounded bg-black/75 px-0.5 font-mono text-[7px] leading-none text-white"
                        >
                          ▶
                        </span>
                      )}
                    </span>
                    <span
                      aria-hidden="true"
                      className={`absolute -bottom-[5px] left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 border-b-[1.5px] border-r-[1.5px] bg-[#0b1222] ${
                        isSelected
                          ? 'border-amber-300'
                          : PIN_CATEGORY_BORDER[pin.category]
                      }`}
                    />
                  </span>
                ) : (
                  <>
                    <span
                      aria-hidden="true"
                      className={`absolute h-6 w-6 rounded-md ${
                        isSelected
                          ? 'animate-ping bg-amber-300/75'
                          : PIN_CATEGORY_GLOW[pin.category]
                      }`}
                    />
                    <span
                      aria-hidden="true"
                      className={`relative flex h-6 w-6 items-center justify-center rounded-md border-[1.5px] bg-[#0b1222]/95 shadow-[0_3px_8px_rgba(0,0,0,0.85)] ${
                        isSelected
                          ? 'scale-110 border-amber-300 ring-2 ring-amber-300/50'
                          : `${PIN_CATEGORY_BORDER[pin.category]} group-hover:border-white`
                      }`}
                    >
                      <PinIcon
                        category={pin.category}
                        size={15}
                        selected={isSelected}
                      />
                      <span
                        className={`absolute -bottom-[4px] left-1/2 h-1.5 w-1.5 -translate-x-1/2 rotate-45 border-b-[1.5px] border-r-[1.5px] bg-[#0b1222] ${
                          isSelected
                            ? 'border-amber-300'
                            : PIN_CATEGORY_BORDER[pin.category]
                        }`}
                      />
                    </span>
                  </>
                )}
              </button>

              {(() => {
                const previews =
                  isHovered && cloudinaryCloudName && pin.previewMedia?.length
                    ? pin.previewMedia.slice(0, 3).map((m) => ({
                        url: getPreviewThumbUrl(m, cloudinaryCloudName),
                        isVideo: m.mediaType === 'video',
                      }))
                    : []
                const showPostcard = isHovered && previews.length > 0

                if (showPostcard) {
                  const placeBelow = top < 42
                  const horizontalAlign =
                    left < 22
                      ? 'left-0'
                      : left > 78
                        ? 'right-0'
                        : 'left-1/2 -translate-x-1/2'
                  const yearSpan = formatYearSpan(pin.startDate, pin.endDate)
                  const hasRelatedBlog = Boolean(
                    pin.relatedPostSlug &&
                    !pin.relatedPostSlug.startsWith('animals:')
                  )
                  const hasRelatedAnimals = Boolean(
                    pin.relatedPostSlug?.startsWith('animals:')
                  )

                  const cardWidthClass =
                    previews.length >= 3
                      ? 'w-60'
                      : previews.length === 2
                        ? 'w-48'
                        : 'w-40'
                  const gridColsClass =
                    previews.length >= 3
                      ? 'grid-cols-3'
                      : previews.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-1'

                  return (
                    <>
                      {/* Desktop / tablet hover Travel Postcard (reuses TripDrawer w_400 URLs) */}
                      <div
                        onMouseEnter={() => setHoveredPinKey(pin.key)}
                        onMouseLeave={() => setHoveredPinKey(null)}
                        className={`hidden sm:block absolute z-40 ${
                          placeBelow ? 'top-full pt-2' : 'bottom-full pb-2'
                        } ${horizontalAlign}`}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectPin(pin)}
                          aria-label={t('pinAria', {
                            city: pin.city,
                            count: pin.storyCount,
                          })}
                          className={`group/card block ${cardWidthClass} overflow-hidden rounded-lg border border-blue-400/75 bg-[#091020]/95 text-left shadow-[0_14px_34px_rgba(0,0,0,0.85)] backdrop-blur-md transition hover:border-blue-300 ${focusRing}`}
                        >
                          <div
                            className={`grid ${gridColsClass} gap-1 bg-[#070b14] p-1.5`}
                          >
                            {previews.map((item, idx) => (
                              <div
                                key={idx}
                                className={`relative min-h-0 w-full overflow-hidden rounded bg-[#0b1222] ${
                                  previews.length === 1
                                    ? 'aspect-[4/5]'
                                    : 'aspect-[2/3]'
                                }`}
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={item.url}
                                  alt={idx === 0 ? pin.city : ''}
                                  loading="eager"
                                  decoding="async"
                                  className="h-full w-full object-cover transition duration-300 group-hover/card:scale-105"
                                />
                                {item.isVideo && (
                                  <span
                                    aria-hidden="true"
                                    className="absolute bottom-1 right-1 rounded bg-black/75 px-1 py-0.5 font-mono text-[8px] leading-none text-white"
                                  >
                                    ▶
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>

                          <div className="px-2.5 py-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <PinIcon category={pin.category} size={12} />
                                <span className="truncate text-xs font-semibold text-white">
                                  {pin.city}
                                </span>
                              </div>
                              <span className="shrink-0 font-mono text-[10px] text-blue-300">
                                {pin.storyCount}
                                {pin.videoCount && pin.videoCount > 0
                                  ? ` · ▶${pin.videoCount}`
                                  : ''}
                              </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <span className="truncate text-[10px] text-blue-200/75">
                                {pin.country}
                                {yearSpan ? ` · ${yearSpan}` : ''}
                              </span>
                              {hasRelatedBlog && (
                                <span className="shrink-0 rounded bg-blue-500/20 px-1.5 py-0.5 text-[9px] font-medium text-blue-200">
                                  Blog
                                </span>
                              )}
                              {hasRelatedAnimals && (
                                <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-medium text-emerald-200">
                                  Animals
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* Compact fallback label on narrow mobile screens */}
                      <button
                        type="button"
                        onClick={() => onSelectPin(pin)}
                        aria-label={t('pinAria', {
                          city: pin.city,
                          count: pin.storyCount,
                        })}
                        className={`sm:hidden absolute bottom-full left-1/2 z-30 mb-1 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-md border border-blue-400/60 bg-[#0b1222]/95 px-1.5 py-0.5 text-[10px] font-medium text-white shadow-lg backdrop-blur-sm ${focusRing}`}
                      >
                        <span className="font-semibold">{pin.city}</span>
                        <span className="ml-1 font-mono text-[10px] text-blue-300">
                          {pin.storyCount}
                        </span>
                      </button>
                    </>
                  )
                }

                if (isHovered || isSelected || showLabel) {
                  return (
                    <button
                      type="button"
                      onClick={() => onSelectPin(pin)}
                      onMouseEnter={() => setHoveredPinKey(pin.key)}
                      onMouseLeave={() => setHoveredPinKey(null)}
                      aria-label={t('pinAria', {
                        city: pin.city,
                        count: pin.storyCount,
                      })}
                      className={`absolute bottom-full left-1/2 z-30 mb-1 -translate-x-1/2 cursor-pointer whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-medium shadow-lg backdrop-blur-sm transition hover:border-blue-400/80 hover:bg-[#0b1222]/95 hover:text-white sm:px-2 sm:text-[11px] ${focusRing} ${
                        isHovered || isSelected
                          ? 'border-blue-400/60 bg-[#0b1222]/95 text-white'
                          : 'border-white/20 bg-[#070b14]/80 text-blue-50'
                      }`}
                    >
                      <span className="font-semibold">{pin.city}</span>
                      <span className="ml-1 font-mono text-[10px] text-blue-300">
                        {pin.storyCount}
                      </span>
                    </button>
                  )
                }

                return null
              })()}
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
            <PinIcon category="mountain" size={13} />
            {t('tags.mountain')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PinIcon category="lake" size={13} />
            {t('tags.lake')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PinIcon category="temple" size={13} />
            {t('tags.temple')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PinIcon category="museum" size={13} />
            {t('tags.museum')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PinIcon category="city" size={13} />
            {t('legendCity')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <PinIcon category="nature" size={13} />
            {t('tags.nature')}
          </span>
        </div>

        <span className="font-mono text-[11px] text-blue-300/85">
          {camera.zoom > 1.05 ? t('panHint') : t('worldHint')}
        </span>
      </div>
    </div>
  )
}

export default React.memo(PixelWorldMap)
