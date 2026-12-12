import {
  buildTravelImageUrl,
  buildTravelVideoPosterUrl,
  buildTravelVideoUrl,
  resolveTravelMediaUrls,
} from '../../src/lib/travel/cloudinary'
import {
  extractAvailableYears,
  filterCitySummaries,
  filterTravelMedia,
  getVisitedCountryCodes,
  getVisitedJapanRegions,
  groupMediaIntoPins,
  summarizeTravelCities,
} from '../../src/lib/travel/filter'
import { MOCK_TRAVEL_MEDIA } from '../../src/lib/travel/mockData'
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
  it('builds optimized image, video, and poster URLs', () => {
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

  it('uses local mock overrides when present', () => {
    const videoMock = MOCK_TRAVEL_MEDIA.find(
      (item) => item.mediaType === 'video'
    )
    expect(videoMock).toBeDefined()
    const resolved = resolveTravelMediaUrls(videoMock!)
    expect(resolved.mediaUrl).toBe('/animals/nara-deer.mp4')
    expect(resolved.posterUrl).toBe('/animals/nara-deer.jpg')
  })
})

describe('travel filtering, grouping, and pixel map generation', () => {
  it('extracts sorted unique years and filters by tag & year', () => {
    const years = extractAvailableYears(MOCK_TRAVEL_MEDIA)
    expect(years).toEqual([2026, 2025, 2024])

    const templeItems = filterTravelMedia(MOCK_TRAVEL_MEDIA, {
      viewMode: 'world',
      tag: 'temple',
      year: 'all',
    })
    expect(templeItems.length).toBeGreaterThan(0)
    expect(templeItems.every((i) => i.tags.includes('temple'))).toBe(true)

    const items2025 = filterTravelMedia(MOCK_TRAVEL_MEDIA, {
      viewMode: 'world',
      tag: 'all',
      year: 2025,
    })
    expect(items2025.every((i) => i.capturedAt.startsWith('2025'))).toBe(true)
  })

  it('groups media into city-level pins and tracks visited countries & Japan regions', () => {
    const pins = groupMediaIntoPins(MOCK_TRAVEL_MEDIA)
    const kyotoPin = pins.find((p) => p.city === 'Kyoto')
    expect(kyotoPin).toBeDefined()
    expect(kyotoPin!.items.length).toBeGreaterThanOrEqual(2)

    const visitedCountries = getVisitedCountryCodes(MOCK_TRAVEL_MEDIA)
    expect(visitedCountries.has('JP')).toBe(true)
    expect(visitedCountries.has('TW')).toBe(true)
    expect(visitedCountries.has('SG')).toBe(true)
    expect(visitedCountries.has('CH')).toBe(true)

    const visitedRegions = getVisitedJapanRegions(MOCK_TRAVEL_MEDIA)
    expect(visitedRegions.has('kansai')).toBe(true)
    expect(visitedRegions.has('kanto')).toBe(true)
    expect(visitedRegions.has('hokkaido')).toBe(true)
    expect(visitedRegions.has('okinawa')).toBe(true)

    const summaries = summarizeTravelCities(MOCK_TRAVEL_MEDIA)
    const filteredAll = filterCitySummaries(summaries, {
      tag: 'all',
      year: 'all',
    })
    expect(filteredAll.reduce((sum, p) => sum + p.storyCount, 0)).toBe(
      MOCK_TRAVEL_MEDIA.length
    )

    const filteredTemple = filterCitySummaries(summaries, {
      tag: 'temple',
      year: 'all',
    })
    expect(filteredTemple.reduce((sum, p) => sum + p.storyCount, 0)).toBe(
      filterTravelMedia(MOCK_TRAVEL_MEDIA, {
        viewMode: 'world',
        tag: 'temple',
        year: 'all',
      }).length
    )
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
})
