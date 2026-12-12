import {
  JAPAN_BOUNDS,
  WORLD_BOUNDS,
  projectLatLngToJapan,
  projectLatLngToWorld,
} from './projection'
import type { JapanRegion } from './types'
import worldGeoRaw from './worldGeo.json'

export type TerrainBiome = 'ocean' | 'grass' | 'desert' | 'snow'

export interface PixelGridMap {
  width: number
  height: number
  /** Flat row-major array of length width * height. Empty string = ocean; otherwise country code or Japan region ID. */
  cells: string[]
  /** Parallel biome classification per cell for 16-bit RPG terrain rendering. */
  biomes: TerrainBiome[]
}

export interface GeoViewport {
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
}

type LonLat = readonly [number, number]

interface GeoPolygon {
  id: string
  ring: readonly LonLat[]
}

interface BoundedPolygon extends GeoPolygon {
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
}

interface WorldGeoDataset {
  world: GeoPolygon[]
  eastAsiaDetail: GeoPolygon[]
}

const WORLD_GEO = worldGeoRaw as unknown as WorldGeoDataset

export const DISPLAY_WORLD_BOUNDS: GeoViewport = {
  minLon: -28,
  maxLon: 326,
  minLat: WORLD_BOUNDS.minLat,
  maxLat: WORLD_BOUNDS.maxLat,
}

/**
 * Wraps longitude into the Asia-Pacific-centered display domain (-28°..332°),
 * placing Europe/Africa on the left, Asia/Japan/Australia dead-center, and the
 * Americas intact on the right without splitting any continent.
 */
export function wrapDisplayLon(lon: number): number {
  return lon < DISPLAY_WORLD_BOUNDS.minLon ? lon + 360 : lon
}

function withBounds(polygons: readonly GeoPolygon[]): BoundedPolygon[] {
  const result: BoundedPolygon[] = []
  for (const poly of polygons) {
    let rawMinLon = Infinity
    let rawMaxLon = -Infinity
    let sumLon = 0
    for (const [lon] of poly.ring) {
      if (lon < rawMinLon) rawMinLon = lon
      if (lon > rawMaxLon) rawMaxLon = lon
      sumLon += lon
    }
    // Skip antimeridian-crossing rings (e.g. Fiji / Chukotka ±180° wrap)
    if (rawMaxLon - rawMinLon > 180) continue

    const meanLon = sumLon / poly.ring.length
    const shift = meanLon < DISPLAY_WORLD_BOUNDS.minLon ? 360 : 0
    const ring: LonLat[] = shift
      ? poly.ring.map(([lon, lat]) => [lon + shift, lat] as const)
      : [...poly.ring]

    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity
    for (const [lon, lat] of ring) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
    result.push({ id: poly.id, ring, minLon, maxLon, minLat, maxLat })
  }
  return result
}

const BOUNDED_WORLD = withBounds(WORLD_GEO.world)
const BOUNDED_EAST_ASIA_DETAIL = withBounds(WORLD_GEO.eastAsiaDetail)
const EAST_ASIA_DETAIL_IDS = new Set(['JP', 'KR', 'KP', 'TW', 'SG'])

function pointInRing(x: number, y: number, ring: readonly LonLat[]): boolean {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0]
    const yi = ring[i][1]
    const xj = ring[j][0]
    const yj = ring[j][1]
    const intersects =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

/**
 * Classifies any (lon, lat) point inside Japan's real Natural Earth 50m
 * coastlines into its Japanese region for regional highlighting.
 */
function classifyJapanRegionFromLonLat(lon: number, lat: number): JapanRegion {
  if (lat < 29.5) return 'okinawa'
  if (lat >= 41.35) return 'hokkaido'
  if (lat >= 37.05 && lon >= 139.2) return 'tohoku'
  if (lon >= 138.65 && lat >= 34.85 && lat < 37.05) return 'kanto'
  if (lon >= 136.3 && lat >= 34.4) return 'chubu'
  if (lon >= 134.35 && lat >= 33.3 && (lat >= 34.35 || lon >= 135.0)) {
    return 'kansai'
  }
  if (lon < 132.0 && lat < 33.95) return 'kyushu'
  if (lat < 34.3 && lon >= 132.0 && lon < 134.9) return 'shikoku'
  return 'chugoku'
}

function inEllipse(
  lon: number,
  lat: number,
  cLon: number,
  cLat: number,
  rLon: number,
  rLat: number
): boolean {
  const dx = (lon - cLon) / rLon
  const dy = (lat - cLat) / rLat
  return dx * dx + dy * dy <= 1
}

/**
 * Organic, non-rectangular biome classifier (wavy snowline + elliptical arid
 * zones) so deserts and polar caps blend naturally like a 16-bit RPG map.
 */
function classifyWorldBiome(
  id: string,
  lat: number,
  lon: number
): TerrainBiome {
  if (!id) return 'ocean'
  // Unwrap shifted Western Hemisphere longitudes (> 180) back to -180..180
  const geoLon = lon > 180 ? lon - 360 : lon
  const snowWave = Math.sin(geoLon * 0.08) * 3.5 + Math.cos(geoLon * 0.17) * 1.8
  if (id === 'GL' || id === 'IS' || lat >= 61 + snowWave || lat <= -51) {
    return 'snow'
  }

  const desertWave = Math.sin(geoLon * 0.14 + lat * 0.2) * 1.4
  // Sahara + Arabian Peninsula + Iranian Plateau
  if (
    inEllipse(geoLon, lat + desertWave, 14, 23, 30, 10) ||
    inEllipse(geoLon, lat + desertWave, 46, 24, 17, 10) ||
    // Gobi & Central Asian desert (organic ellipse, no rectangular edge)
    inEllipse(geoLon, lat + desertWave, 84, 41, 24, 7.5) ||
    // Australian Outback (leaving lush green east/southeast coast)
    (id === 'AU' && inEllipse(geoLon, lat, 129, -25, 16, 8)) ||
    // Sonoran / Chihuahuan Desert (SW US + N Mexico)
    inEllipse(geoLon, lat, -108, 30, 10, 6.5)
  ) {
    return 'desert'
  }

  return 'grass'
}

function classifyJapanBiome(
  id: string,
  lat: number,
  lon: number
): TerrainBiome {
  if (!id) return 'ocean'
  const wave = Math.sin(lon * 1.2) * 0.35
  if (id === 'hokkaido' && lat >= 43.0 + wave) return 'snow'
  return 'grass'
}

let cachedWorldMap: PixelGridMap | null = null
let cachedJapanMap: PixelGridMap | null = null

export function getWorldPixelMap(): PixelGridMap {
  if (cachedWorldMap) return cachedWorldMap
  const grid = rasterizeGeoViewport(DISPLAY_WORLD_BOUNDS, 320, 168, {
    useJapanDetail: false,
  })
  cachedWorldMap = grid
  return cachedWorldMap
}

export function getJapanPixelMap(): PixelGridMap {
  if (cachedJapanMap) return cachedJapanMap
  const grid = rasterizeGeoViewport(
    {
      minLon: JAPAN_BOUNDS.minLon,
      maxLon: JAPAN_BOUNDS.maxLon,
      minLat: JAPAN_BOUNDS.minLat,
      maxLat: JAPAN_BOUNDS.maxLat,
    },
    220,
    220,
    { useJapanDetail: true }
  )

  // Ensure Okinawa appears cleanly in the static Japan grid too
  const okinawaSeeds: Array<[number, number, number]> = [
    [26.21, 127.68, 4],
    [24.8, 125.28, 2],
    [24.34, 124.16, 2],
  ]
  for (const [lat, lon, radius] of okinawaSeeds) {
    const { japanPinX, japanPinY } = projectLatLngToJapan(lat, lon)
    const cx = Math.round((japanPinX / 100) * grid.width)
    const cy = Math.round((japanPinY / 100) * grid.height)
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx >= 0 && nx < grid.width && ny >= 0 && ny < grid.height) {
            const idx = ny * grid.width + nx
            grid.cells[idx] = 'okinawa'
            grid.biomes[idx] = 'grass'
          }
        }
      }
    }
  }

  cachedJapanMap = grid
  return cachedJapanMap
}

/**
 * Multi-level LOD pixel-art rasterizer (Google Maps-style): re-rasterizes any
 * geographic viewport from real Natural Earth 110m (World) and 50m (Japan &
 * East Asia) polygons onto a crisp logical pixel grid.
 */
export function rasterizeGeoViewport(
  viewport: GeoViewport,
  width: number,
  height: number,
  options: { useJapanDetail: boolean }
): PixelGridMap {
  const cells = new Array<string>(width * height).fill('')
  const biomes = new Array<TerrainBiome>(width * height).fill('ocean')
  const { minLon, maxLon, minLat, maxLat } = viewport
  const lonSpan = maxLon - minLon
  const latSpan = maxLat - minLat

  const activeWorld = BOUNDED_WORLD.filter((poly) => {
    if (options.useJapanDetail && EAST_ASIA_DETAIL_IDS.has(poly.id)) {
      return false
    }
    return (
      poly.maxLon >= minLon &&
      poly.minLon <= maxLon &&
      poly.maxLat >= minLat &&
      poly.minLat <= maxLat
    )
  })

  const activeEastAsia = options.useJapanDetail
    ? BOUNDED_EAST_ASIA_DETAIL.filter(
        (poly) =>
          poly.maxLon >= minLon &&
          poly.minLon <= maxLon &&
          poly.maxLat >= minLat &&
          poly.minLat <= maxLat
      )
    : []

  for (let py = 0; py < height; py++) {
    const lat = maxLat - ((py + 0.5) / height) * latSpan
    for (let px = 0; px < width; px++) {
      const lon = minLon + ((px + 0.5) / width) * lonSpan
      let hit = ''
      let isJapanRegion = false

      for (const poly of activeWorld) {
        if (
          lon < poly.minLon ||
          lon > poly.maxLon ||
          lat < poly.minLat ||
          lat > poly.maxLat
        ) {
          continue
        }
        if (pointInRing(lon, lat, poly.ring)) {
          hit = poly.id
          break
        }
      }

      if (activeEastAsia.length > 0) {
        for (const poly of activeEastAsia) {
          if (
            lon < poly.minLon ||
            lon > poly.maxLon ||
            lat < poly.minLat ||
            lat > poly.maxLat
          ) {
            continue
          }
          if (pointInRing(lon, lat, poly.ring)) {
            if (poly.id === 'JP') {
              hit = classifyJapanRegionFromLonLat(lon, lat)
              isJapanRegion = true
            } else {
              hit = poly.id
            }
            break
          }
        }
      }

      if (hit) {
        const idx = py * width + px
        cells[idx] = hit
        biomes[idx] = isJapanRegion
          ? classifyJapanBiome(hit, lat, lon)
          : classifyWorldBiome(hit, lat, lon)
      }
    }
  }

  // Ensure tiny Singapore island is always crisply visible if inside viewport
  if (
    103.82 >= minLon &&
    103.82 <= maxLon &&
    1.35 >= minLat &&
    1.35 <= maxLat
  ) {
    const sx = Math.round(((103.82 - minLon) / lonSpan) * width)
    const sy = Math.round(((maxLat - 1.35) / latSpan) * height)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = sx + dx
        const ny = sy + dy
        if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
          const idx = ny * width + nx
          cells[idx] = 'SG'
          biomes[idx] = 'grass'
        }
      }
    }
  }

  // Keep projectLatLngToWorld referenced for consistent projection bounds
  void projectLatLngToWorld

  return { width, height, cells, biomes }
}
