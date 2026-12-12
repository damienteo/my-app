import type {
  JapanRegion,
  MapViewMode,
  TravelCityFilterBucket,
  TravelCitySummary,
  TravelMediaItem,
  TravelPinDisplay,
  TravelPinGroup,
  TravelTag,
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
        new Date(b.capturedAt).getTime() - new Date(a.capturedAt).getTime()
    )
    const latest = sorted[0]
    const earliest = sorted[sorted.length - 1]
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
    }
  })
}

export function filterCitySummaries(
  cities: TravelCitySummary[],
  options: { tag: TravelTag | 'all'; year: number | 'all' }
): TravelPinDisplay[] {
  const result: TravelPinDisplay[] = []

  for (const city of cities) {
    let storyCount = 0
    for (const bucket of city.buckets) {
      if (options.year !== 'all' && bucket.year !== options.year) continue
      if (options.tag !== 'all' && !bucket.tags.includes(options.tag)) continue
      storyCount += bucket.count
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
      })
    }
  }

  return result
}
