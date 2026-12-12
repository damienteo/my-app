import type {
  JapanRegion,
  MapViewMode,
  TravelMediaItem,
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
