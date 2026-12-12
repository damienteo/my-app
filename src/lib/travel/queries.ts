import { createSupabasePublicClient } from '@/src/lib/supabase/server'
import { extractAvailableYears, summarizeTravelCities } from './filter'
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
 * Fetches all travel media rows from Supabase (paginated past PostgREST's
 * 1,000-row cap). Returns an empty list if Supabase is unconfigured or empty.
 */
export async function getTravelMedia(): Promise<TravelDataPayload> {
  const supabase = createSupabasePublicClient()
  if (!supabase) {
    return { items: [] }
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
          return { items: [] }
        }
        break
      }

      if (!data || data.length === 0) break
      allRows.push(...(data as TravelMediaRow[]))
      if (data.length < PAGE_SIZE) break
    }

    return {
      items: allRows.map(mapRowToItem),
    }
  } catch {
    return { items: [] }
  }
}

/**
 * Fetches lightweight aggregated city summaries (~42 KB RSC) for the initial
 * `/travel` page load instead of serializing 2,384+ full rows into RSC HTML.
 * Uses selective columns and parallel page fetches to cut ISR DB latency ~3x.
 */
export async function getTravelSummary(): Promise<TravelSummaryPayload> {
  const supabase = createSupabasePublicClient()
  if (!supabase) {
    return { cities: [], years: [] }
  }

  try {
    const PAGE_SIZE = 1000
    const SUMMARY_COLUMNS =
      'captured_at, country, country_code, region, city, tags, pin_x, pin_y, japan_pin_x, japan_pin_y, notes, related_post_slug'

    // Fetch first 3 pages (up to 3,000 rows) in parallel to avoid 3 sequential round-trips.
    const initialPages = await Promise.all(
      [0, PAGE_SIZE, PAGE_SIZE * 2].map((offset) =>
        supabase
          .from('travel_media')
          .select(SUMMARY_COLUMNS)
          .order('captured_at', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
      )
    )

    const allRows: TravelMediaRow[] = []
    let needsMore = true
    for (const res of initialPages) {
      if (res.error || !res.data || res.data.length === 0) {
        needsMore = false
        break
      }
      allRows.push(...(res.data as unknown as TravelMediaRow[]))
      if (res.data.length < PAGE_SIZE) {
        needsMore = false
        break
      }
    }

    // If the dataset grows past 3,000 rows, fetch remaining pages.
    if (needsMore) {
      for (let offset = PAGE_SIZE * 3; offset < 10000; offset += PAGE_SIZE) {
        const { data, error } = await supabase
          .from('travel_media')
          .select(SUMMARY_COLUMNS)
          .order('captured_at', { ascending: false })
          .range(offset, offset + PAGE_SIZE - 1)
        if (error || !data || data.length === 0) break
        allRows.push(...(data as unknown as TravelMediaRow[]))
        if (data.length < PAGE_SIZE) break
      }
    }

    const items = allRows.map((row) =>
      mapRowToItem({
        ...row,
        id: '',
        cloudinary_public_id: '',
        media_type: 'image',
        landmark: '',
        story_title: null,
      })
    )

    return {
      cities: summarizeTravelCities(items),
      years: extractAvailableYears(items),
    }
  } catch {
    return { cities: [], years: [] }
  }
}

/**
 * Fetches all photos & videos for a single city on-demand when a visitor clicks a pin.
 */
export async function getTravelCityMedia(
  countryCode: string,
  city: string
): Promise<TravelMediaItem[]> {
  const normalizedCode = countryCode.trim().toUpperCase()
  const normalizedCity = city.trim()
  const supabase = createSupabasePublicClient()

  if (!supabase) {
    return []
  }

  try {
    const { data, error } = await supabase
      .from('travel_media')
      .select(
        'id, cloudinary_public_id, media_type, captured_at, country, country_code, region, city, landmark, tags, pin_x, pin_y, japan_pin_x, japan_pin_y, notes, story_title, related_post_slug'
      )
      .eq('country_code', normalizedCode)
      .eq('city', normalizedCity)
      .order('captured_at', { ascending: true })

    if (error || !data || data.length === 0) {
      return []
    }

    return (data as TravelMediaRow[]).map(mapRowToItem)
  } catch {
    return []
  }
}
