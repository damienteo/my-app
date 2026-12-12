import {
  JAPAN_BOUNDS,
  WORLD_BOUNDS,
  projectLatLngToJapan,
  projectLatLngToWorld,
} from './projection'

export type TerrainBiome = 'ocean' | 'grass' | 'desert' | 'snow'

export interface PixelGridMap {
  width: number
  height: number
  /** Flat row-major array of length width * height. Empty string = ocean; otherwise country code or Japan region ID. */
  cells: string[]
  /** Parallel biome classification per cell for 16-bit RPG terrain rendering. */
  biomes: TerrainBiome[]
}

type LonLat = readonly [number, number]

interface GeoPolygon {
  id: string
  ring: readonly LonLat[]
}

/**
 * Simplified, geographically faithful world polygons (lon, lat) quantized into
 * a crisp 160x84 retro RPG pixel overworld. Key travel countries are individual
 * polygons so they highlight cleanly in #1761FF when visited.
 */
const WORLD_POLYGONS: readonly GeoPolygon[] = [
  // North America
  {
    id: 'CA',
    ring: [
      [-140, 69],
      [-125, 70],
      [-110, 72],
      [-95, 71],
      [-80, 66],
      [-64, 60],
      [-55, 52],
      [-60, 45],
      [-75, 45],
      [-83, 42],
      [-95, 49],
      [-123, 49],
      [-132, 55],
      [-141, 60],
    ],
  },
  {
    id: 'US',
    ring: [
      [-124, 49],
      [-95, 49],
      [-83, 42],
      [-75, 45],
      [-67, 45],
      [-71, 41],
      [-76, 35],
      [-81, 25],
      [-83, 30],
      [-97, 26],
      [-106, 31],
      [-117, 32],
      [-122, 38],
      [-125, 43],
    ],
  },
  {
    id: 'US', // Alaska
    ring: [
      [-166, 60],
      [-164, 68],
      [-150, 71],
      [-141, 69],
      [-141, 60],
      [-152, 58],
    ],
  },
  {
    id: 'MX',
    ring: [
      [-117, 32],
      [-106, 31],
      [-97, 26],
      [-96, 19],
      [-87, 21],
      [-88, 16],
      [-92, 15],
      [-104, 19],
      [-110, 24],
      [-115, 29],
    ],
  },
  {
    id: 'GT',
    ring: [
      [-92, 16],
      [-84, 15],
      [-78, 8],
      [-82, 8],
      [-88, 13],
    ],
  },
  {
    id: 'GL', // Greenland
    ring: [
      [-52, 60],
      [-42, 60],
      [-22, 70],
      [-18, 76],
      [-45, 76],
      [-62, 73],
      [-54, 66],
    ],
  },
  // South America
  {
    id: 'CO',
    ring: [
      [-78, 10],
      [-70, 12],
      [-61, 10],
      [-60, 4],
      [-68, 1],
      [-76, 1],
      [-79, 5],
    ],
  },
  {
    id: 'BR',
    ring: [
      [-68, 2],
      [-52, 3],
      [-35, -6],
      [-38, -15],
      [-43, -23],
      [-52, -33],
      [-58, -28],
      [-58, -17],
      [-66, -11],
      [-72, -6],
    ],
  },
  {
    id: 'PE',
    ring: [
      [-80, -3],
      [-71, -4],
      [-69, -15],
      [-71, -18],
      [-77, -13],
      [-81, -6],
    ],
  },
  {
    id: 'AR',
    ring: [
      [-70, -18],
      [-58, -22],
      [-53, -33],
      [-60, -40],
      [-67, -54],
      [-73, -53],
      [-72, -36],
    ],
  },
  // Europe
  {
    id: 'IS',
    ring: [
      [-24, 65],
      [-14, 66],
      [-14, 63],
      [-23, 63],
    ],
  },
  {
    id: 'GB',
    ring: [
      [-6, 58],
      [-1, 58],
      [2, 52],
      [-5, 50],
      [-6, 54],
    ],
  },
  {
    id: 'NO',
    ring: [
      [5, 60],
      [11, 66],
      [24, 71],
      [29, 70],
      [18, 63],
      [11, 59],
    ],
  },
  {
    id: 'SE',
    ring: [
      [11, 59],
      [18, 64],
      [24, 68],
      [24, 60],
      [16, 56],
      [12, 56],
    ],
  },
  {
    id: 'ES',
    ring: [
      [-9, 43],
      [3, 42],
      [0, 37],
      [-6, 36],
      [-9, 39],
    ],
  },
  {
    id: 'FR',
    ring: [
      [-4, 48],
      [2, 51],
      [8, 49],
      [7, 44],
      [3, 42],
      [-2, 43],
    ],
  },
  {
    id: 'CH',
    ring: [
      [6, 47.6],
      [10.5, 47.6],
      [10.5, 45.8],
      [6, 45.8],
    ],
  },
  {
    id: 'DE',
    ring: [
      [6, 54],
      [14, 54],
      [15, 48],
      [8, 47.5],
      [6, 50],
    ],
  },
  {
    id: 'IT',
    ring: [
      [7, 46],
      [14, 46],
      [18, 40],
      [15, 38],
      [11, 42],
    ],
  },
  {
    id: 'PL',
    ring: [
      [14, 54],
      [28, 54],
      [30, 45],
      [20, 40],
      [14, 46],
    ],
  },
  // Africa
  {
    id: 'MA',
    ring: [
      [-17, 21],
      [-10, 35],
      [10, 37],
      [10, 20],
      [-14, 12],
    ],
  },
  {
    id: 'EG',
    ring: [
      [10, 32],
      [34, 31],
      [41, 15],
      [32, 10],
      [10, 15],
    ],
  },
  {
    id: 'KE',
    ring: [
      [10, 14],
      [34, 14],
      [50, 11],
      [40, -10],
      [28, -12],
      [11, -6],
      [8, 5],
    ],
  },
  {
    id: 'ZA',
    ring: [
      [12, -12],
      [34, -12],
      [38, -24],
      [28, -34],
      [18, -34],
      [14, -22],
    ],
  },
  {
    id: 'MG',
    ring: [
      [44, -13],
      [50, -13],
      [48, -25],
      [43, -24],
    ],
  },
  // Russia & Central Asia
  {
    id: 'RU',
    ring: [
      [28, 70],
      [60, 72],
      [105, 74],
      [150, 71],
      [176, 66],
      [162, 56],
      [140, 54],
      [132, 43],
      [115, 50],
      [85, 50],
      [50, 48],
      [30, 52],
    ],
  },
  {
    id: 'KZ',
    ring: [
      [48, 48],
      [85, 50],
      [80, 38],
      [52, 38],
    ],
  },
  // Middle East
  {
    id: 'SA',
    ring: [
      [34, 32],
      [48, 30],
      [58, 22],
      [44, 13],
      [36, 20],
    ],
  },
  // South Asia
  {
    id: 'IN',
    ring: [
      [68, 34],
      [78, 34],
      [90, 27],
      [88, 21],
      [80, 9],
      [75, 10],
      [70, 22],
    ],
  },
  // East & Southeast Asia (individually highlighted for travel!)
  {
    id: 'CN',
    ring: [
      [75, 42],
      [95, 44],
      [118, 49],
      [132, 46],
      [124, 39],
      [122, 31],
      [118, 23],
      [108, 21],
      [98, 24],
      [86, 28],
      [76, 35],
    ],
  },
  {
    id: 'KR',
    ring: [
      [125.5, 38.2],
      [129.6, 38.2],
      [129.6, 34.4],
      [125.8, 34.4],
    ],
  },
  {
    id: 'JP',
    ring: [
      [130, 31],
      [136, 33.5],
      [141, 35.5],
      [142, 41],
      [145.5, 44.5],
      [141, 45.5],
      [139, 41],
      [136, 37],
      [131, 34.5],
    ],
  },
  {
    id: 'TW',
    ring: [
      [119.8, 25.4],
      [122.4, 25.4],
      [122.0, 21.8],
      [119.8, 22.0],
    ],
  },
  {
    id: 'TH',
    ring: [
      [97, 20],
      [105, 18],
      [103, 12],
      [100, 7],
      [98, 8],
      [97, 15],
    ],
  },
  {
    id: 'VN',
    ring: [
      [103, 22],
      [108, 21],
      [109.5, 13],
      [105, 9],
      [104, 15],
    ],
  },
  {
    id: 'MY',
    ring: [
      [99.5, 6.5],
      [104.2, 6.0],
      [104.2, 1.8],
      [100.5, 2.2],
    ],
  },
  {
    id: 'MY', // East Malaysia / Borneo north
    ring: [
      [109.5, 2.5],
      [118.5, 6.5],
      [118.5, 3.5],
      [111.0, 1.0],
    ],
  },
  {
    id: 'SG',
    ring: [
      [102.8, 2.1],
      [105.0, 2.1],
      [105.0, 0.4],
      [102.8, 0.4],
    ],
  },
  {
    id: 'ID',
    ring: [
      [95, 5],
      [105, -5],
      [116, -8],
      [130, -7],
      [140, -4],
      [140, -8],
      [115, -9],
      [104, -7],
      [95, 1],
    ],
  },
  {
    id: 'PH',
    ring: [
      [120, 18],
      [124, 17],
      [126, 7],
      [121, 7],
      [119, 14],
    ],
  },
  // Oceania
  {
    id: 'AU',
    ring: [
      [114, -22],
      [130, -12],
      [142, -11],
      [153, -26],
      [150, -37],
      [138, -36],
      [126, -33],
      [114, -34],
    ],
  },
  {
    id: 'NZ',
    ring: [
      [172, -35],
      [178, -38],
      [172, -46],
      [166, -46],
      [170, -41],
    ],
  },
]

/**
 * Japan overworld regional polygons (lon, lat) quantized into a 120x120 grid.
 * Each region highlights independently in #1761FF when visited.
 */
const JAPAN_REGION_POLYGONS: readonly GeoPolygon[] = [
  {
    id: 'hokkaido',
    ring: [
      [140.0, 41.5],
      [141.3, 42.3],
      [143.2, 42.1],
      [145.6, 43.3],
      [145.2, 44.3],
      [143.5, 44.6],
      [141.9, 45.5],
      [141.3, 43.3],
      [140.2, 42.9],
      [139.8, 41.9],
    ],
  },
  {
    id: 'tohoku',
    ring: [
      [139.8, 41.2],
      [141.4, 41.3],
      [142.0, 39.6],
      [141.5, 38.3],
      [141.0, 37.0],
      [139.6, 37.1],
      [139.8, 38.8],
      [139.9, 40.3],
    ],
  },
  {
    id: 'kanto',
    ring: [
      [139.6, 37.1],
      [141.0, 37.0],
      [140.9, 35.7],
      [140.3, 35.0],
      [139.6, 35.2],
      [139.0, 35.3],
      [138.8, 36.4],
    ],
  },
  {
    id: 'chubu',
    ring: [
      [136.3, 36.2],
      [137.2, 37.3],
      [138.8, 37.9],
      [139.6, 37.1],
      [138.8, 36.4],
      [139.0, 35.3],
      [138.2, 34.6],
      [136.8, 34.7],
      [136.4, 35.4],
    ],
  },
  {
    id: 'kansai',
    ring: [
      [134.5, 35.6],
      [136.4, 35.8],
      [136.8, 34.7],
      [135.9, 33.5],
      [135.1, 34.2],
      [134.4, 34.7],
    ],
  },
  {
    id: 'chugoku',
    ring: [
      [130.9, 34.1],
      [132.2, 35.1],
      [134.5, 35.6],
      [134.4, 34.7],
      [132.8, 34.3],
      [131.0, 33.9],
    ],
  },
  {
    id: 'shikoku',
    ring: [
      [132.2, 33.3],
      [133.5, 34.3],
      [134.7, 34.2],
      [134.4, 33.3],
      [133.0, 32.8],
    ],
  },
  {
    id: 'kyushu',
    ring: [
      [129.6, 33.5],
      [131.0, 33.9],
      [131.8, 33.2],
      [131.5, 31.4],
      [130.4, 31.1],
      [129.9, 32.3],
    ],
  },
]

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

interface BoundedPolygon extends GeoPolygon {
  minLon: number
  maxLon: number
  minLat: number
  maxLat: number
}

function withBounds(polygons: readonly GeoPolygon[]): BoundedPolygon[] {
  return polygons.map((poly) => {
    let minLon = Infinity
    let maxLon = -Infinity
    let minLat = Infinity
    let maxLat = -Infinity
    for (const [lon, lat] of poly.ring) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
    return { ...poly, minLon, maxLon, minLat, maxLat }
  })
}

const BOUNDED_WORLD = withBounds(WORLD_POLYGONS)
const BOUNDED_JAPAN = withBounds(JAPAN_REGION_POLYGONS)

function classifyWorldBiome(
  id: string,
  lat: number,
  lon: number
): TerrainBiome {
  if (!id) return 'ocean'
  if (id === 'GL' || id === 'IS' || lat >= 62 || lat <= -50) return 'snow'
  // Sahara, Middle East, Central Asia, Australian Outback, Northern Mexico/SW US
  if (
    (lat >= 14 && lat <= 33 && lon >= -17 && lon <= 62) ||
    (lat >= 34 && lat <= 45 && lon >= 55 && lon <= 105) ||
    (id === 'AU' && lat >= -31 && lat <= -17 && lon >= 115 && lon <= 145) ||
    (id === 'MX' && lat >= 22) ||
    (id === 'US' && lat >= 31 && lat <= 38 && lon >= -117 && lon <= -102)
  ) {
    return 'desert'
  }
  return 'grass'
}

function classifyJapanBiome(id: string, lat: number): TerrainBiome {
  if (!id) return 'ocean'
  if (id === 'hokkaido' && lat >= 43.3) return 'snow'
  return 'grass'
}

let cachedWorldMap: PixelGridMap | null = null
let cachedJapanMap: PixelGridMap | null = null

export function getWorldPixelMap(): PixelGridMap {
  if (cachedWorldMap) return cachedWorldMap
  const width = 320
  const height = 168
  const cells = new Array<string>(width * height).fill('')
  const biomes = new Array<TerrainBiome>(width * height).fill('ocean')

  for (let py = 0; py < height; py++) {
    const lat =
      WORLD_BOUNDS.maxLat -
      ((py + 0.5) / height) * (WORLD_BOUNDS.maxLat - WORLD_BOUNDS.minLat)
    for (let px = 0; px < width; px++) {
      const lon =
        WORLD_BOUNDS.minLon +
        ((px + 0.5) / width) * (WORLD_BOUNDS.maxLon - WORLD_BOUNDS.minLon)
      let hit = ''
      for (const poly of BOUNDED_WORLD) {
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
        }
      }
      if (hit) {
        const idx = py * width + px
        cells[idx] = hit
        biomes[idx] = classifyWorldBiome(hit, lat, lon)
      }
    }
  }

  // Ensure tiny high-priority islands (Singapore, Taiwan) always have crisp pixels
  const pinSeeds: Array<[string, number, number, number]> = [
    ['SG', 1.3521, 103.8198, 2],
    ['TW', 24.0, 121.0, 2],
  ]
  for (const [id, lat, lon, radius] of pinSeeds) {
    const { pinX, pinY } = projectLatLngToWorld(lat, lon)
    const cx = Math.min(
      width - 1,
      Math.max(0, Math.round((pinX / 100) * width))
    )
    const cy = Math.min(
      height - 1,
      Math.max(0, Math.round((pinY / 100) * height))
    )
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const idx = ny * width + nx
            cells[idx] = id
            biomes[idx] = 'grass'
          }
        }
      }
    }
  }

  cachedWorldMap = { width, height, cells, biomes }
  return cachedWorldMap
}

export function getJapanPixelMap(): PixelGridMap {
  if (cachedJapanMap) return cachedJapanMap
  const width = 220
  const height = 220
  const cells = new Array<string>(width * height).fill('')
  const biomes = new Array<TerrainBiome>(width * height).fill('ocean')

  for (let py = 0; py < height; py++) {
    const lat =
      JAPAN_BOUNDS.maxLat -
      ((py + 0.5) / height) * (JAPAN_BOUNDS.maxLat - JAPAN_BOUNDS.minLat)
    for (let px = 0; px < width; px++) {
      const lon =
        JAPAN_BOUNDS.minLon +
        ((px + 0.5) / width) * (JAPAN_BOUNDS.maxLon - JAPAN_BOUNDS.minLon)
      let hit = ''
      for (const poly of BOUNDED_JAPAN) {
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
        }
      }
      if (hit) {
        const idx = py * width + px
        cells[idx] = hit
        biomes[idx] = classifyJapanBiome(hit, lat)
      }
    }
  }

  // Paint Okinawa archipelago cleanly inside the top-left inset box
  const okinawaIslands: Array<[number, number, number]> = [
    [26.21, 127.68, 4], // Okinawa Honto
    [26.6, 128.0, 2],
    [24.8, 125.28, 2], // Miyako
    [24.34, 124.16, 2], // Ishigaki
  ]
  for (const [lat, lon, radius] of okinawaIslands) {
    const { japanPinX, japanPinY } = projectLatLngToJapan(lat, lon)
    const cx = Math.round((japanPinX / 100) * width)
    const cy = Math.round((japanPinY / 100) * height)
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (dx * dx + dy * dy <= radius * radius) {
          const nx = cx + dx
          const ny = cy + dy
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            const idx = ny * width + nx
            cells[idx] = 'okinawa'
            biomes[idx] = 'grass'
          }
        }
      }
    }
  }

  cachedJapanMap = { width, height, cells, biomes }
  return cachedJapanMap
}
