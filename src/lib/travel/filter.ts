import { TRAVEL_COVER_OVERRIDES } from './coverOverrides'
import {
  TRAVEL_TAGS,
  type JapanRegion,
  type MapViewMode,
  type TravelCityFilterBucket,
  type TravelCityPreviewMedia,
  type TravelCitySummary,
  type TravelMediaItem,
  type TravelPinCategory,
  type TravelPinDisplay,
  type TravelPinGroup,
  type TravelTag,
} from './types'

export function extractAvailableYears(items: TravelMediaItem[]): number[] {
  const years = new Set<number>()
  for (const item of items) {
    const year = new Date(item.capturedAt).getUTCFullYear()
    if (Number.isFinite(year)) {
      years.add(year)
    }
  }
  return Array.from(years).sort((a, b) => b - a)
}

export function filterTravelMedia(
  items: TravelMediaItem[],
  options: {
    viewMode: MapViewMode
    tag: TravelTag | 'all'
    year: number | 'all'
  }
): TravelMediaItem[] {
  return items.filter((item) => {
    if (options.viewMode === 'japan' && item.countryCode !== 'JP') {
      return false
    }
    if (options.tag !== 'all' && !item.tags.includes(options.tag)) {
      return false
    }
    if (options.year !== 'all') {
      const itemYear = new Date(item.capturedAt).getUTCFullYear()
      if (itemYear !== options.year) return false
    }
    return true
  })
}

export function groupMediaIntoPins(items: TravelMediaItem[]): TravelPinGroup[] {
  const groups = new Map<string, TravelMediaItem[]>()

  for (const item of items) {
    const key = `${item.countryCode}:${item.city.toLowerCase()}`
    const list = groups.get(key)
    if (list) {
      list.push(item)
    } else {
      groups.set(key, [item])
    }
  }

  const pins: TravelPinGroup[] = []
  for (const [key, groupItems] of groups.entries()) {
    const sorted = [...groupItems].sort(
      (a, b) =>
        new Date(a.capturedAt).getTime() - new Date(b.capturedAt).getTime()
    )
    const earliest = sorted[0]
    const latest = sorted[sorted.length - 1]
    const notes = sorted.find((i) => i.notes)?.notes ?? null
    const relatedPostSlug =
      sorted.find((i) => i.relatedPostSlug)?.relatedPostSlug ?? null

    pins.push({
      key,
      country: latest.country,
      countryCode: latest.countryCode,
      region: latest.region,
      city: latest.city,
      pinX: latest.pinX,
      pinY: latest.pinY,
      japanPinX: latest.japanPinX,
      japanPinY: latest.japanPinY,
      items: sorted,
      startDate: earliest.capturedAt,
      endDate: latest.capturedAt,
      notes,
      relatedPostSlug,
    })
  }

  return pins.sort(
    (a, b) => new Date(b.endDate).getTime() - new Date(a.endDate).getTime()
  )
}

export function getVisitedCountryCodes(items: TravelMediaItem[]): Set<string> {
  return new Set(items.map((item) => item.countryCode))
}

export function getVisitedJapanRegions(
  items: TravelMediaItem[]
): Set<JapanRegion> {
  const set = new Set<JapanRegion>()
  for (const item of items) {
    if (item.countryCode === 'JP' && item.region) {
      set.add(item.region)
    }
  }
  return set
}

/**
 * Aggregates full media rows into lightweight city summaries (~18 KB for 90+
 * cities) while keeping exact per-(year, tagSet) bucket counts for client filtering.
 */
export function summarizeTravelCities(
  items: TravelMediaItem[]
): TravelCitySummary[] {
  const groups = groupMediaIntoPins(items)

  return groups.map((group) => {
    const bucketMap = new Map<string, TravelCityFilterBucket>()
    for (const item of group.items) {
      const year = new Date(item.capturedAt).getUTCFullYear()
      if (!Number.isFinite(year)) continue
      const sortedTags = [...item.tags].sort()
      const bKey = `${year}|${sortedTags.join(',')}`
      const existing = bucketMap.get(bKey)
      if (existing) {
        existing.count += 1
      } else {
        bucketMap.set(bKey, { year, tags: sortedTags, count: 1 })
      }
    }

    const validMedia = group.items.filter((i) => Boolean(i.cloudinaryPublicId))
    const imageCandidates = validMedia.filter((i) => i.mediaType === 'image')
    const videoCandidates = validMedia.filter((i) => i.mediaType === 'video')

    // Prefer hand-picked focus photo override if configured; otherwise spread
    // picks across scenic photos so trip-start airport/ticket shots aren't #1.
    const overrideId = TRAVEL_COVER_OVERRIDES[group.key]
    const overrideItem = overrideId
      ? validMedia.find((i) => i.cloudinaryPublicId === overrideId)
      : undefined

    const orderedImages =
      imageCandidates.length >= 4
        ? [
            imageCandidates[Math.floor(imageCandidates.length / 2)],
            imageCandidates[Math.floor(imageCandidates.length / 4)],
            imageCandidates[Math.floor((imageCandidates.length * 3) / 4)],
            ...imageCandidates,
          ]
        : imageCandidates

    const picked: TravelMediaItem[] = []
    const seenIds = new Set<string>()
    const addCandidate = (item: TravelMediaItem | undefined) => {
      if (!item || seenIds.has(item.cloudinaryPublicId) || picked.length >= 3) {
        return
      }
      seenIds.add(item.cloudinaryPublicId)
      picked.push(item)
    }

    addCandidate(overrideItem)
    for (const img of orderedImages) addCandidate(img)
    for (const vid of videoCandidates) addCandidate(vid)

    const previewMedia: TravelCityPreviewMedia[] = picked.map((i) => ({
      cloudinaryPublicId: i.cloudinaryPublicId,
      mediaType: i.mediaType,
    }))
    const videoCount = videoCandidates.length

    return {
      key: group.key,
      country: group.country,
      countryCode: group.countryCode,
      region: group.region,
      city: group.city,
      pinX: group.pinX,
      pinY: group.pinY,
      japanPinX: group.japanPinX,
      japanPinY: group.japanPinY,
      startDate: group.startDate,
      endDate: group.endDate,
      notes: group.notes,
      relatedPostSlug: group.relatedPostSlug,
      buckets: Array.from(bucketMap.values()),
      previewMedia,
      videoCount,
    }
  })
}

export function resolvePinCategory(
  tagCounts: Record<TravelTag, number>,
  totalCount: number,
  activeTag: TravelTag | 'all'
): TravelPinCategory {
  if (activeTag === 'mountain') return 'mountain'
  if (activeTag === 'lake') return 'lake'
  if (activeTag === 'temple') return 'temple'
  if (activeTag === 'museum') return 'museum'
  if (activeTag === 'cityscape' || activeTag === 'food') return 'city'
  if (activeTag === 'nature') return 'nature'

  const half = totalCount / 2
  if (tagCounts.lake >= half && tagCounts.lake > 0) {
    return 'lake'
  }
  const specific: Array<[TravelPinCategory, number]> = [
    ['mountain', tagCounts.mountain],
    ['temple', tagCounts.temple],
    ['museum', tagCounts.museum],
  ]
  specific.sort((a, b) => b[1] - a[1])
  if (specific[0][1] >= half && specific[0][1] > 0) {
    return specific[0][0]
  }

  const all: Array<[TravelPinCategory, number]> = [
    ['lake', tagCounts.lake],
    ['mountain', tagCounts.mountain],
    ['temple', tagCounts.temple],
    ['museum', tagCounts.museum],
    ['city', tagCounts.cityscape],
    ['nature', tagCounts.nature],
  ]
  all.sort((a, b) => b[1] - a[1])
  return all[0][1] > 0 ? all[0][0] : 'city'
}

export function filterCitySummaries(
  cities: TravelCitySummary[],
  options: { tag: TravelTag | 'all'; year: number | 'all' }
): TravelPinDisplay[] {
  const result: TravelPinDisplay[] = []

  for (const city of cities) {
    let storyCount = 0
    const tagCounts: Record<TravelTag, number> = {
      mountain: 0,
      lake: 0,
      temple: 0,
      landmark: 0,
      museum: 0,
      food: 0,
      nature: 0,
      cityscape: 0,
    }
    for (const bucket of city.buckets) {
      if (options.year !== 'all' && bucket.year !== options.year) continue
      if (options.tag !== 'all' && !bucket.tags.includes(options.tag)) continue
      storyCount += bucket.count
      for (const tag of bucket.tags) {
        tagCounts[tag] += bucket.count
      }
    }

    if (storyCount > 0) {
      result.push({
        key: city.key,
        country: city.country,
        countryCode: city.countryCode,
        region: city.region,
        city: city.city,
        pinX: city.pinX,
        pinY: city.pinY,
        japanPinX: city.japanPinX,
        japanPinY: city.japanPinY,
        startDate: city.startDate,
        endDate: city.endDate,
        notes: city.notes,
        relatedPostSlug: city.relatedPostSlug,
        storyCount,
        category: resolvePinCategory(tagCounts, storyCount, options.tag),
        previewMedia: city.previewMedia,
        videoCount: city.videoCount,
      })
    }
  }

  return result
}

const VALID_VIEW_MODES = new Set<MapViewMode>(['world', 'asia', 'japan'])
const VALID_TRAVEL_TAGS = new Set<string>(TRAVEL_TAGS)

export interface ParsedTravelQuery {
  view: MapViewMode | null
  year: number | 'all'
  tag: TravelTag | 'all'
  pinKey: string | null
}

/**
 * Parses `/travel` URL query parameters (`?city=...&year=...&tag=...&view=...`)
 * into validated client state so blog posts and bookmarks can deep-link directly
 * to a specific city drawer or filtered map view.
 */
export function parseTravelSearchParams(
  search: string,
  cities: TravelCitySummary[],
  availableYears: number[]
): ParsedTravelQuery {
  const params = new URLSearchParams(search)

  const rawView = params.get('view')?.trim().toLowerCase() ?? ''
  let view: MapViewMode | null = VALID_VIEW_MODES.has(rawView as MapViewMode)
    ? (rawView as MapViewMode)
    : null

  const rawYear = params.get('year')?.trim() ?? ''
  const parsedYear = Number(rawYear)
  const year: number | 'all' =
    rawYear !== '' &&
    Number.isInteger(parsedYear) &&
    availableYears.includes(parsedYear)
      ? parsedYear
      : 'all'

  const rawTag = params.get('tag')?.trim().toLowerCase() ?? ''
  const tag: TravelTag | 'all' = VALID_TRAVEL_TAGS.has(rawTag)
    ? (rawTag as TravelTag)
    : 'all'

  const rawCity = params.get('city')?.trim().toLowerCase() ?? ''
  const rawCountry = params.get('country')?.trim().toUpperCase() ?? ''
  let pinKey: string | null = null

  if (rawCity) {
    const filteredPins = filterCitySummaries(cities, { year, tag })
    const match =
      filteredPins.find(
        (pin) =>
          pin.key.toLowerCase() === rawCity ||
          (pin.city.toLowerCase() === rawCity &&
            (!rawCountry || pin.countryCode.toUpperCase() === rawCountry))
      ) ?? null

    if (match) {
      pinKey = match.key
      if (!view && match.countryCode === 'JP') {
        view = 'japan'
      }
    }
  }

  return { view, year, tag, pinKey }
}

/**
 * Serializes non-default travel map state into a URL query string
 * (e.g. `"?view=japan&year=2026&city=Minami-Alps"` or `""`).
 */
export function buildTravelSearchParams(state: {
  view: MapViewMode
  year: number | 'all'
  tag: TravelTag | 'all'
  city: string | null
}): string {
  const params = new URLSearchParams()
  if (state.view !== 'asia') {
    params.set('view', state.view)
  }
  if (state.year !== 'all') {
    params.set('year', String(state.year))
  }
  if (state.tag !== 'all') {
    params.set('tag', state.tag)
  }
  if (state.city) {
    params.set('city', state.city)
  }
  const qs = params.toString()
  return qs ? `?${qs}` : ''
}
