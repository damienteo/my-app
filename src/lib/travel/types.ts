export const TRAVEL_TAGS = [
  'mountain',
  'lake',
  'temple',
  'landmark',
  'museum',
  'food',
  'nature',
  'cityscape',
] as const

export type TravelTag = (typeof TRAVEL_TAGS)[number]

export type TravelPinCategory =
  'mountain' | 'lake' | 'temple' | 'museum' | 'city' | 'nature'

export type TravelMediaType = 'image' | 'video'

export type MapViewMode = 'world' | 'asia' | 'japan'

export type JapanRegion =
  | 'hokkaido'
  | 'tohoku'
  | 'kanto'
  | 'chubu'
  | 'kansai'
  | 'chugoku'
  | 'shikoku'
  | 'kyushu'
  | 'okinawa'

export interface TravelMediaItem {
  id: string
  cloudinaryPublicId: string
  mediaType: TravelMediaType
  capturedAt: string
  country: string
  countryCode: string
  region: JapanRegion | null
  city: string
  landmark: string
  tags: TravelTag[]
  /** City-level normalized map placement (0..100) — never displayed to users. */
  pinX: number
  pinY: number
  japanPinX: number | null
  japanPinY: number | null
  notes: string | null
  /** Optional Instagram Highlight / story group title. */
  storyTitle?: string | null
  /** Optional blog post slug (e.g. "kyoto-autumn") or "animals:<clip-name>". */
  relatedPostSlug: string | null
}

export interface TravelPinGroup {
  key: string
  country: string
  countryCode: string
  region: JapanRegion | null
  city: string
  pinX: number
  pinY: number
  japanPinX: number | null
  japanPinY: number | null
  items: TravelMediaItem[]
  startDate: string
  endDate: string
  notes: string | null
  relatedPostSlug: string | null
}

export interface TravelCityFilterBucket {
  year: number
  tags: TravelTag[]
  count: number
}

export interface TravelCityPreviewMedia {
  cloudinaryPublicId: string
  mediaType: TravelMediaType
}

/**
 * Lightweight per-city summary sent in the initial page payload (~18 KB total
 * for 90+ cities instead of serializing 2,384+ full media rows upfront).
 */
export interface TravelCitySummary {
  key: string
  country: string
  countryCode: string
  region: JapanRegion | null
  city: string
  pinX: number
  pinY: number
  japanPinX: number | null
  japanPinY: number | null
  startDate: string
  endDate: string
  notes: string | null
  relatedPostSlug: string | null
  /** Exact per-(year, tagSet) counts for instant client-side filtering. */
  buckets: TravelCityFilterBucket[]
  /** Up to 3 representative cover thumbnails (reusing TripDrawer's w_400 URLs). */
  previewMedia?: TravelCityPreviewMedia[]
  /** Number of video clips in this stop. */
  videoCount?: number
}

export interface TravelPinDisplay {
  key: string
  country: string
  countryCode: string
  region: JapanRegion | null
  city: string
  pinX: number
  pinY: number
  japanPinX: number | null
  japanPinY: number | null
  startDate: string
  endDate: string
  notes: string | null
  relatedPostSlug: string | null
  storyCount: number
  category: TravelPinCategory
  previewMedia?: TravelCityPreviewMedia[]
  videoCount?: number
}

export interface TravelSummaryPayload {
  cities: TravelCitySummary[]
  years: number[]
}

export interface TravelDataPayload {
  items: TravelMediaItem[]
}

export interface ManifestEntry {
  relative_path?: string
  /** Relative path to untouched raw media inside the Instagram export folder. */
  source_uri?: string
  cloudinary_public_id?: string
  media_type: TravelMediaType
  captured_at: string
  country: string
  country_code?: string
  region?: string | null
  city: string
  landmark: string
  tags: string[]
  latitude?: number | null
  longitude?: number | null
  location_source?: string | null
  story_title?: string | null
  pin_x?: number | null
  pin_y?: number | null
  japan_pin_x?: number | null
  japan_pin_y?: number | null
  notes?: string | null
  related_post_slug?: string | null
}
