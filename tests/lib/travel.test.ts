import {
  buildTravelImageUrl,
  buildTravelVideoPosterUrl,
  buildTravelVideoUrl,
  resolveTravelMediaUrls,
} from '../../src/lib/travel/cloudinary'
import {
  buildTravelSearchParams,
  extractAvailableYears,
  filterCitySummaries,
  filterTravelMedia,
  getVisitedCountryCodes,
  getVisitedJapanRegions,
  groupMediaIntoPins,
  parseTravelSearchParams,
  resolvePinCategory,
  summarizeTravelCities,
} from '../../src/lib/travel/filter'
import {
  getJapanPixelMap,
  getWorldPixelMap,
  rasterizeGeoViewport,
} from '../../src/lib/travel/pixelMapData'
import {
  deriveCloudinaryPublicId,
  lookupCityLatLng,
  projectLatLngToJapan,
  projectLatLngToWorld,
  resolveCountryCode,
  resolveJapanRegion,
} from '../../src/lib/travel/projection'
import type { TravelMediaItem } from '../../src/lib/travel/types'

const SAMPLE_ITEMS: TravelMediaItem[] = [
  {
    id: '1',
    cloudinaryPublicId: 'travel/202604/tokyo/shinjuku_01',
    mediaType: 'image',
    capturedAt: '2026-04-05T06:00:00Z',
    country: 'Japan',
    countryCode: 'JP',
    region: 'kanto',
    city: 'Tokyo',
    landmark: 'Shinjuku Gyoen',
    tags: ['nature', 'cityscape'],
    pinX: 88.4,
    pinY: 31.6,
    japanPinX: 63.2,
    japanPinY: 64.5,
    notes: null,
    relatedPostSlug: null,
  },
  {
    id: '2',
    cloudinaryPublicId: 'travel/202510/kyoto/kiyomizu_01',
    mediaType: 'image',
    capturedAt: '2025-10-14T08:30:00Z',
    country: 'Japan',
    countryCode: 'JP',
    region: 'kansai',
    city: 'Kyoto',
    landmark: 'Kiyomizu-dera',
    tags: ['temple', 'landmark'],
    pinX: 87.3,
    pinY: 32.1,
    japanPinX: 43.9,
    japanPinY: 68.7,
    notes: null,
    relatedPostSlug: null,
  },
  {
    id: '3',
    cloudinaryPublicId: 'travel/202510/kyoto/nara_01',
    mediaType: 'video',
    capturedAt: '2025-10-15T05:00:00Z',
    country: 'Japan',
    countryCode: 'JP',
    region: 'kansai',
    city: 'Kyoto',
    landmark: 'Fushimi Inari Taisha',
    tags: ['temple', 'mountain'],
    pinX: 87.3,
    pinY: 32.1,
    japanPinX: 43.9,
    japanPinY: 68.7,
    notes: null,
    relatedPostSlug: null,
  },
  {
    id: '4',
    cloudinaryPublicId: 'travel/202407/taipei/jiufen_01',
    mediaType: 'image',
    capturedAt: '2024-07-12T10:00:00Z',
    country: 'Taiwan',
    countryCode: 'TW',
    region: null,
    city: 'Taipei',
    landmark: 'Jiufen Old Street',
    tags: ['food', 'landmark'],
    pinX: 83.2,
    pinY: 39.5,
    japanPinX: null,
    japanPinY: null,
    notes: null,
    relatedPostSlug: null,
  },
]

describe('travel projection & manifest helpers', () => {
  it('derives Cloudinary public_id from relative_path under travel/ prefix', () => {
    expect(
      deriveCloudinaryPublicId('202510/kyoto/20251014_kiyomizu-dera_01.jpg')
    ).toBe('travel/202510/kyoto/20251014_kiyomizu-dera_01')

    expect(
      deriveCloudinaryPublicId(
        'travel/202510/kyoto/20251014_kiyomizu-dera_01.mp4'
      )
    ).toBe('travel/202510/kyoto/20251014_kiyomizu-dera_01')
  })

  it('projects world coordinates into 0..100 bounds', () => {
    const kyoto = projectLatLngToWorld(34.9949, 135.785)
    expect(kyoto.pinX).toBeGreaterThan(75)
    expect(kyoto.pinX).toBeLessThan(95)
    expect(kyoto.pinY).toBeGreaterThan(25)
    expect(kyoto.pinY).toBeLessThan(45)
  })

  it('projects mainland Japan and Okinawa inset cleanly inside 0..100 bounds', () => {
    const tokyo = projectLatLngToJapan(35.6762, 139.6503)
    expect(tokyo.japanPinX).toBeGreaterThan(50)
    expect(tokyo.japanPinX).toBeLessThan(75)
    expect(tokyo.japanPinY).toBeGreaterThan(45)
    expect(tokyo.japanPinY).toBeLessThan(70)

    const naha = projectLatLngToJapan(26.2124, 127.6809)
    expect(naha.japanPinX).toBeLessThan(30)
    expect(naha.japanPinY).toBeLessThan(30)
  })

  it('resolves ISO country codes and Japanese regions', () => {
    expect(resolveCountryCode('Japan')).toBe('JP')
    expect(resolveCountryCode('Taiwan')).toBe('TW')
    expect(resolveCountryCode('Singapore')).toBe('SG')
    expect(resolveCountryCode('Switzerland')).toBe('CH')
    expect(resolveCountryCode('Nepal')).toBe('NP')
    expect(resolveCountryCode('Tanzania')).toBe('TZ')
    expect(resolveJapanRegion('Kyoto')).toBe('kansai')
    expect(resolveJapanRegion('Shinjuku')).toBe('kanto')
    expect(resolveJapanRegion('Hakone')).toBe('kanto')
    expect(resolveJapanRegion('Naha')).toBe('okinawa')
    expect(resolveJapanRegion('Sapporo')).toBe('hokkaido')
  })

  it('resolves built-in city coordinates when EXIF latitude/longitude are null', () => {
    const hakone = lookupCityLatLng('Japan', 'Hakone')
    expect(hakone).toEqual({ lat: 35.2324, lon: 139.1069, source: 'city' })

    const kathmandu = lookupCityLatLng('Nepal', 'Kathmandu')
    expect(kathmandu?.source).toBe('city')

    const kili = lookupCityLatLng('Tanzania', 'Kilimanjaro')
    expect(kili?.source).toBe('city')

    const fallback = lookupCityLatLng('Thailand', 'UnknownVillageXYZ')
    expect(fallback?.source).toBe('country')
  })
})

describe('travel Cloudinary URL builders', () => {
  it('builds optimized image, raw video, and poster URLs', () => {
    expect(
      buildTravelImageUrl('travel/202510/kyoto/kiyomizu', 'demo-cloud')
    ).toBe(
      'https://res.cloudinary.com/demo-cloud/image/upload/f_auto,q_auto,w_1080/travel/202510/kyoto/kiyomizu'
    )

    expect(buildTravelVideoUrl('travel/202510/kyoto/clip', 'demo-cloud')).toBe(
      'https://res.cloudinary.com/demo-cloud/video/upload/travel/202510/kyoto/clip.mp4'
    )

    expect(
      buildTravelVideoPosterUrl('travel/202510/kyoto/clip', 'demo-cloud')
    ).toBe(
      'https://res.cloudinary.com/demo-cloud/video/upload/so_0,f_jpg,q_auto,w_720/travel/202510/kyoto/clip.jpg'
    )
  })

  it('resolves video media and poster URLs when cloudName is supplied', () => {
    const resolved = resolveTravelMediaUrls(SAMPLE_ITEMS[2], 'demo-cloud')
    expect(resolved.mediaUrl).toBe(
      'https://res.cloudinary.com/demo-cloud/video/upload/travel/202510/kyoto/nara_01.mp4'
    )
    expect(resolved.posterUrl).toBe(
      'https://res.cloudinary.com/demo-cloud/video/upload/so_0,f_jpg,q_auto,w_720/travel/202510/kyoto/nara_01.jpg'
    )
  })

  it('builds static Cloudflare R2 image, video, and poster URLs when an https base URL is supplied', () => {
    const r2 = 'https://media.damienteo.com'
    expect(buildTravelImageUrl('travel/202510/kyoto/kiyomizu', r2, 400)).toBe(
      'https://media.damienteo.com/travel/202510/kyoto/kiyomizu__w400.webp'
    )
    expect(buildTravelImageUrl('travel/202510/kyoto/kiyomizu', r2, 1080)).toBe(
      'https://media.damienteo.com/travel/202510/kyoto/kiyomizu__w1080.webp'
    )
    expect(buildTravelVideoUrl('travel/202510/kyoto/clip', r2)).toBe(
      'https://media.damienteo.com/travel/202510/kyoto/clip.mp4'
    )
    expect(buildTravelVideoPosterUrl('travel/202510/kyoto/clip', r2, 400)).toBe(
      'https://media.damienteo.com/travel/202510/kyoto/clip__poster.webp'
    )
  })
})

describe('travel filtering, grouping, and pixel map generation', () => {
  it('extracts sorted unique years and filters by tag & year', () => {
    const years = extractAvailableYears(SAMPLE_ITEMS)
    expect(years).toEqual([2026, 2025, 2024])

    const templeItems = filterTravelMedia(SAMPLE_ITEMS, {
      viewMode: 'world',
      tag: 'temple',
      year: 'all',
    })
    expect(templeItems).toHaveLength(2)
    expect(templeItems.every((i) => i.tags.includes('temple'))).toBe(true)

    const items2025 = filterTravelMedia(SAMPLE_ITEMS, {
      viewMode: 'world',
      tag: 'all',
      year: 2025,
    })
    expect(items2025).toHaveLength(2)
    expect(items2025.every((i) => i.capturedAt.startsWith('2025'))).toBe(true)
  })

  it('groups media into city-level pins and filters compact city summaries accurately', () => {
    const pins = groupMediaIntoPins(SAMPLE_ITEMS)
    const kyotoPin = pins.find((p) => p.city === 'Kyoto')
    expect(kyotoPin).toBeDefined()
    expect(kyotoPin!.items).toHaveLength(2)

    const visitedCountries = getVisitedCountryCodes(SAMPLE_ITEMS)
    expect(visitedCountries.has('JP')).toBe(true)
    expect(visitedCountries.has('TW')).toBe(true)

    const visitedRegions = getVisitedJapanRegions(SAMPLE_ITEMS)
    expect(visitedRegions.has('kansai')).toBe(true)
    expect(visitedRegions.has('kanto')).toBe(true)

    const summaries = summarizeTravelCities(SAMPLE_ITEMS)
    const kyotoSummary = summaries.find((s) => s.city === 'Kyoto')
    expect(kyotoSummary?.previewMedia).toEqual([
      {
        cloudinaryPublicId: 'travel/202510/kyoto/kiyomizu_01',
        mediaType: 'image',
      },
      {
        cloudinaryPublicId: 'travel/202510/kyoto/nara_01',
        mediaType: 'video',
      },
    ])
    expect(kyotoSummary?.videoCount).toBe(1)

    const filteredAll = filterCitySummaries(summaries, {
      tag: 'all',
      year: 'all',
    })
    expect(filteredAll.find((p) => p.city === 'Kyoto')?.previewMedia).toEqual(
      kyotoSummary?.previewMedia
    )
    expect(filteredAll.reduce((sum, p) => sum + p.storyCount, 0)).toBe(
      SAMPLE_ITEMS.length
    )

    const filteredTemple = filterCitySummaries(summaries, {
      tag: 'temple',
      year: 'all',
    })
    expect(filteredTemple.reduce((sum, p) => sum + p.storyCount, 0)).toBe(2)
    expect(filteredTemple.every((p) => p.category === 'temple')).toBe(true)

    expect(
      resolvePinCategory(
        {
          mountain: 34,
          lake: 0,
          temple: 0,
          landmark: 0,
          museum: 0,
          food: 0,
          nature: 43,
          cityscape: 0,
        },
        43,
        'all'
      )
    ).toBe('mountain')
    expect(
      resolvePinCategory(
        {
          mountain: 22,
          lake: 17,
          temple: 0,
          landmark: 0,
          museum: 0,
          food: 0,
          nature: 22,
          cityscape: 0,
        },
        22,
        'all'
      )
    ).toBe('lake')
    expect(
      resolvePinCategory(
        {
          mountain: 0,
          lake: 0,
          temple: 0,
          landmark: 0,
          museum: 28,
          food: 0,
          nature: 0,
          cityscape: 0,
        },
        28,
        'all'
      )
    ).toBe('museum')
  })

  it('generates non-empty World and Japan pixel grids with expected dimensions', () => {
    const world = getWorldPixelMap()
    expect(world.width).toBe(320)
    expect(world.height).toBe(168)
    expect(world.cells).toHaveLength(320 * 168)
    expect(world.biomes).toHaveLength(320 * 168)
    expect(world.cells).toContain('JP')
    expect(world.cells).toContain('SG')
    expect(world.cells).toContain('CH')

    const japan = getJapanPixelMap()
    expect(japan.width).toBe(220)
    expect(japan.height).toBe(220)
    expect(japan.cells).toHaveLength(220 * 220)
    expect(japan.biomes).toHaveLength(220 * 220)
    expect(japan.cells).toContain('hokkaido')
    expect(japan.cells).toContain('kanto')
    expect(japan.cells).toContain('kansai')
    expect(japan.cells).toContain('okinawa')
  })

  it('re-rasterizes zoomed Honshu regional viewports with detailed Japanese regions', () => {
    const regional = rasterizeGeoViewport(
      { minLon: 132, maxLon: 141, minLat: 33, maxLat: 38 },
      240,
      128,
      { useJapanDetail: true }
    )
    expect(regional.cells).toHaveLength(240 * 128)
    expect(regional.cells).toContain('kanto')
    expect(regional.cells).toContain('chubu')
    expect(regional.cells).toContain('kansai')
    expect(regional.cells).toContain('shikoku')
    expect(regional.cells).not.toContain('JP')
  })

  it('parses deep-link query params for city, year, tag, and view', () => {
    const cities = summarizeTravelCities(SAMPLE_ITEMS)
    const years = extractAvailableYears(SAMPLE_ITEMS)

    const parsed = parseTravelSearchParams(
      '?city=Kyoto&year=2025&tag=mountain',
      cities,
      years
    )
    expect(parsed).toEqual({
      view: 'japan',
      year: 2025,
      tag: 'mountain',
      pinKey: 'JP:kyoto',
    })

    // Case-insensitive match and explicit view override
    const explicitView = parseTravelSearchParams(
      '?city=taipei&view=world',
      cities,
      years
    )
    expect(explicitView).toEqual({
      view: 'world',
      year: 'all',
      tag: 'all',
      pinKey: 'TW:taipei',
    })

    // Invalid params or city not present in filtered year are ignored safely
    const invalid = parseTravelSearchParams(
      '?city=Kyoto&year=2026&tag=invalid&view=mars',
      cities,
      years
    )
    expect(invalid).toEqual({
      view: null,
      year: 2026,
      tag: 'all',
      pinKey: null,
    })
  })

  it('builds clean query strings omitting default values', () => {
    expect(
      buildTravelSearchParams({
        view: 'asia',
        year: 'all',
        tag: 'all',
        city: null,
      })
    ).toBe('')

    expect(
      buildTravelSearchParams({
        view: 'japan',
        year: 2026,
        tag: 'mountain',
        city: 'Minami-Alps',
      })
    ).toBe('?view=japan&year=2026&tag=mountain&city=Minami-Alps')
  })
})
