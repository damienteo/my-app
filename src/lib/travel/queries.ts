import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import { extractAvailableYears, summarizeTravelCities } from './filter'
import { MOCK_TRAVEL_MEDIA } from './mockData'
import {
  TRAVEL_TAGS,
  type JapanRegion,
  type TravelDataPayload,
  type TravelMediaItem,
  type TravelSummaryPayload,
  type TravelTag,
} from './types'

const VALID_TAGS = new Set<string>(TRAVEL_TAGS)
const VALID_JAPAN_REGIONS = new Set<string>([
  'hokkaido',
  'tohoku',
  'kanto',
  'chubu',
  'kansai',
  'chugoku',
  'shikoku',
  'kyushu',
  'okinawa',
])

interface TravelMediaRow {
  id: string
  cloudinary_public_id: string
  media_type: string
  captured_at: string
  country: string
  country_code: string
  region: string | null
  city: string
  landmark: string
  tags: string[] | null
  pin_x: number
  pin_y: number
  japan_pin_x: number | null
  japan_pin_y: number | null
  notes: string | null
  story_title: string | null
  related_post_slug: string | null
}

function mapRowToItem(row: TravelMediaRow): TravelMediaItem {
  const tags = (row.tags ?? []).filter((tag): tag is TravelTag =>
    VALID_TAGS.has(tag)
  )
  const region =
    row.region && VALID_JAPAN_REGIONS.has(row.region)
      ? (row.region as JapanRegion)
      : null

  return {
    id: row.id,
    cloudinaryPublicId: row.cloudinary_public_id,
    mediaType: row.media_type === 'video' ? 'video' : 'image',
    capturedAt: row.captured_at,
    country: row.country,
    countryCode: row.country_code,
    region,
    city: row.city,
    landmark: row.landmark,
    tags,
    pinX: row.pin_x,
    pinY: row.pin_y,
    japanPinX: row.japan_pin_x,
    japanPinY: row.japan_pin_y,
    notes: row.notes,
    storyTitle: row.story_title ?? null,
    relatedPostSlug: row.related_post_slug,
  }
}

/**
 * Fetches travel media from Supabase; falls back gracefully to MOCK_TRAVEL_MEDIA
 * when Supabase is unconfigured, the table isn't created yet, or has 0 rows.
 */
export async function getTravelMedia(): Promise<TravelDataPayload> {
  const supabase = createSupabasePublicClient()
  if (!supabase) {
    return { items: MOCK_TRAVEL_MEDIA, isMock: true }
  }

  try {
    const PAGE_SIZE = 1000
    const allRows: TravelMediaRow[] = []

    for (let offset = 0; offset < 10000; offset += PAGE_SIZE) {
      const { data, error } = await supabase
        .from('travel_media')
        .select(
          'id, cloudinary_public_id, media_type, captured_at, country, country_code, region, city, landmark, tags, pin_x, pin_y, japan_pin_x, japan_pin_y, notes, story_title, related_post_slug'
        )
        .order('captured_at', { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1)

      if (error) {
        if (allRows.length === 0) {
          return { items: MOCK_TRAVEL_MEDIA, isMock: true }
        }
        break
      }

      if (!data || data.length === 0) break
      allRows.push(...(data as TravelMediaRow[]))
      if (data.length < PAGE_SIZE) break
    }

    if (allRows.length === 0) {
      return { items: MOCK_TRAVEL_MEDIA, isMock: true }
    }

    return {
      items: allRows.map(mapRowToItem),
      isMock: false,
    }
  } catch {
    return { items: MOCK_TRAVEL_MEDIA, isMock: true }
  }
}

/**
 * Fetches lightweight aggregated city summaries (~18 KB) for the initial
 * `/travel` page load instead of serializing 2,384+ full rows into RSC HTML.
 */
export async function getTravelSummary(): Promise<TravelSummaryPayload> {
  const { items, isMock } = await getTravelMedia()
  return {
    cities: summarizeTravelCities(items),
    years: extractAvailableYears(items),
    isMock,
  }
}

/**
 * Fetches all stories for a single city on-demand when a visitor clicks a pin.
 */
export async function getTravelCityMedia(
  countryCode: string,
  city: string
): Promise<TravelMediaItem[]> {
  const normalizedCode = countryCode.trim().toUpperCase()
  const normalizedCity = city.trim()
  const supabase = createSupabasePublicClient()

  if (!supabase) {
    return MOCK_TRAVEL_MEDIA.filter(
      (item) =>
        item.countryCode === normalizedCode &&
        item.city.toLowerCase() === normalizedCity.toLowerCase()
    )
  }

  try {
    const { data, error } = await supabase
      .from('travel_media')
      .select(
        'id, cloudinary_public_id, media_type, captured_at, country, country_code, region, city, landmark, tags, pin_x, pin_y, japan_pin_x, japan_pin_y, notes, story_title, related_post_slug'
      )
      .eq('country_code', normalizedCode)
      .eq('city', normalizedCity)
      .order('captured_at', { ascending: false })

    if (error || !data || data.length === 0) {
      return MOCK_TRAVEL_MEDIA.filter(
        (item) =>
          item.countryCode === normalizedCode &&
          item.city.toLowerCase() === normalizedCity.toLowerCase()
      )
    }

    return (data as TravelMediaRow[]).map(mapRowToItem)
  } catch {
    return MOCK_TRAVEL_MEDIA.filter(
      (item) =>
        item.countryCode === normalizedCode &&
        item.city.toLowerCase() === normalizedCity.toLowerCase()
    )
  }
}
