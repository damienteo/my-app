import type { JapanRegion } from './types'

/**
 * World projection bounds (equirectangular, Antarctica cropped at -56°).
 * Shared between pixelMapData polygon rasterization and manifest pin placement.
 */
export const WORLD_BOUNDS = {
  minLon: -170,
  maxLon: 180,
  minLat: -56,
  maxLat: 76,
} as const

/**
 * Japan overworld zoom bounds (main islands Kyushu -> Hokkaido).
 * Okinawa (lat < 29.5) is placed cleanly in a southwest inset box on the Japan view.
 */
export const JAPAN_BOUNDS = {
  minLon: 128.5,
  maxLon: 146.5,
  minLat: 30.2,
  maxLat: 45.8,
} as const

function clampPercent(value: number): number {
  return Math.max(2, Math.min(98, Math.round(value * 100) / 100))
}

export function projectLatLngToWorld(
  lat: number,
  lon: number
): { pinX: number; pinY: number } {
  const x =
    ((lon - WORLD_BOUNDS.minLon) /
      (WORLD_BOUNDS.maxLon - WORLD_BOUNDS.minLon)) *
    100
  const y =
    ((WORLD_BOUNDS.maxLat - lat) /
      (WORLD_BOUNDS.maxLat - WORLD_BOUNDS.minLat)) *
    100
  return { pinX: clampPercent(x), pinY: clampPercent(y) }
}

export function projectLatLngToJapan(
  lat: number,
  lon: number
): { japanPinX: number; japanPinY: number } {
  // Okinawa archipelago inset in top-left open ocean of Japan overworld map
  if (lat < 29.5) {
    const insetX = 6 + ((lon - 123.5) / (129.0 - 123.5)) * 16
    const insetY = 10 + ((27.5 - lat) / (27.5 - 24.0)) * 11
    return {
      japanPinX: clampPercent(insetX),
      japanPinY: clampPercent(insetY),
    }
  }

  const x =
    ((lon - JAPAN_BOUNDS.minLon) /
      (JAPAN_BOUNDS.maxLon - JAPAN_BOUNDS.minLon)) *
    100
  const y =
    ((JAPAN_BOUNDS.maxLat - lat) /
      (JAPAN_BOUNDS.maxLat - JAPAN_BOUNDS.minLat)) *
    100
  return { japanPinX: clampPercent(x), japanPinY: clampPercent(y) }
}

const COUNTRY_NAME_TO_CODE: Record<string, string> = {
  japan: 'JP',
  singapore: 'SG',
  taiwan: 'TW',
  'south korea': 'KR',
  korea: 'KR',
  malaysia: 'MY',
  thailand: 'TH',
  vietnam: 'VN',
  indonesia: 'ID',
  philippines: 'PH',
  china: 'CN',
  'hong kong': 'HK',
  australia: 'AU',
  'new zealand': 'NZ',
  'united kingdom': 'GB',
  uk: 'GB',
  france: 'FR',
  germany: 'DE',
  italy: 'IT',
  spain: 'ES',
  switzerland: 'CH',
  'united states': 'US',
  usa: 'US',
  canada: 'CA',
  iceland: 'IS',
  norway: 'NO',
  sweden: 'SE',
}

export function resolveCountryCode(
  country: string,
  explicitCode?: string
): string {
  if (explicitCode && /^[A-Za-z]{2}$/.test(explicitCode.trim())) {
    return explicitCode.trim().toUpperCase()
  }
  const normalized = country.trim().toLowerCase()
  return (
    COUNTRY_NAME_TO_CODE[normalized] ?? normalized.slice(0, 2).toUpperCase()
  )
}

export function resolveJapanRegion(
  city: string,
  lat?: number | null
): JapanRegion | null {
  const c = city.trim().toLowerCase()
  if (
    c.includes('sapporo') ||
    c.includes('hakodate') ||
    c.includes('otaru') ||
    c.includes('furano') ||
    c.includes('hokkaido') ||
    c.includes('niseko')
  ) {
    return 'hokkaido'
  }
  if (
    c.includes('sendai') ||
    c.includes('aomori') ||
    c.includes('akita') ||
    c.includes('yamagata') ||
    c.includes('morioka')
  ) {
    return 'tohoku'
  }
  if (
    c.includes('tokyo') ||
    c.includes('shinjuku') ||
    c.includes('shibuya') ||
    c.includes('yokohama') ||
    c.includes('kamakura') ||
    c.includes('nikko') ||
    c.includes('hakone') ||
    c.includes('chiba')
  ) {
    return 'kanto'
  }
  if (
    c.includes('nagoya') ||
    c.includes('kanazawa') ||
    c.includes('takayama') ||
    c.includes('nagano') ||
    c.includes('fuji') ||
    c.includes('kawaguchiko') ||
    c.includes('shizuoka') ||
    c.includes('niigata')
  ) {
    return 'chubu'
  }
  if (
    c.includes('kyoto') ||
    c.includes('osaka') ||
    c.includes('nara') ||
    c.includes('kobe') ||
    c.includes('wakayama') ||
    c.includes('himeji')
  ) {
    return 'kansai'
  }
  if (
    c.includes('hiroshima') ||
    c.includes('okayama') ||
    c.includes('miyajima') ||
    c.includes('tottori') ||
    c.includes('matsue')
  ) {
    return 'chugoku'
  }
  if (
    c.includes('matsuyama') ||
    c.includes('takamatsu') ||
    c.includes('kochi') ||
    c.includes('tokushima') ||
    c.includes('naoshima')
  ) {
    return 'shikoku'
  }
  if (
    c.includes('fukuoka') ||
    c.includes('nagasaki') ||
    c.includes('kumamoto') ||
    c.includes('kagoshima') ||
    c.includes('beppu') ||
    c.includes('oita') ||
    c.includes('miyazaki')
  ) {
    return 'kyushu'
  }
  if (
    c.includes('okinawa') ||
    c.includes('naha') ||
    c.includes('ishigaki') ||
    c.includes('miyako')
  ) {
    return 'okinawa'
  }

  if (typeof lat === 'number' && Number.isFinite(lat)) {
    if (lat < 29.5) return 'okinawa'
    if (lat >= 41.4) return 'hokkaido'
    if (lat >= 37.8) return 'tohoku'
    if (lat >= 35.1) return 'kanto'
    if (lat >= 34.0) return 'kansai'
    return 'kyushu'
  }

  return null
}

/**
 * Converts a Drive relative path like `202510/kyoto/20251014_kiyomizu-dera_01.jpg`
 * into Cloudinary `public_id` `travel/202510/kyoto/20251014_kiyomizu-dera_01`.
 */
export function deriveCloudinaryPublicId(
  relativePath: string,
  prefix = 'travel'
): string {
  const normalized = relativePath
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\.[^./]+$/, '')
  if (normalized.startsWith(`${prefix}/`)) {
    return normalized
  }
  return `${prefix}/${normalized}`
}
