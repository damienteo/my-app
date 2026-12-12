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
  nepal: 'NP',
  tanzania: 'TZ',
  cambodia: 'KH',
  laos: 'LA',
  myanmar: 'MM',
  india: 'IN',
  'sri lanka': 'LK',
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

/**
 * Built-in city-center coordinates for records where EXIF GPS is null
 * (e.g. location_source: "manual_review"). Covers major cities across all 12
 * travel countries plus country-center fallbacks so no pin ever lands in the ocean.
 */
const CITY_CENTER_COORDS: Record<string, readonly [number, number]> = {
  // Japan
  tokyo: [35.6762, 139.6503],
  shinjuku: [35.6938, 139.7034],
  shibuya: [35.6595, 139.7004],
  hakone: [35.2324, 139.1069],
  yokohama: [35.4437, 139.638],
  kamakura: [35.3192, 139.5467],
  enoshima: [35.2998, 139.4803],
  nikko: [36.7199, 139.6982],
  chiba: [35.6074, 140.1065],
  kawaguchiko: [35.4982, 138.7686],
  fuji: [35.3606, 138.7274],
  'mt fuji': [35.3606, 138.7274],
  shizuoka: [34.9756, 138.3828],
  izu: [34.9765, 138.9467],
  atami: [35.0963, 139.0717],
  kyoto: [35.0116, 135.7681],
  osaka: [34.6937, 135.5023],
  nara: [34.6851, 135.8048],
  kobe: [34.6901, 135.1956],
  himeji: [34.8151, 134.6853],
  wakayama: [34.2305, 135.1708],
  uji: [34.8844, 135.7998],
  nagoya: [35.1815, 136.9066],
  takayama: [36.1461, 137.2522],
  shirakawago: [36.2578, 136.9062],
  'shirakawa-go': [36.2578, 136.9062],
  kanazawa: [36.5613, 136.6562],
  nagano: [36.6486, 138.1942],
  matsumoto: [36.238, 137.972],
  karuizawa: [36.3489, 138.597],
  hakuba: [36.6982, 137.8619],
  toyama: [36.6959, 137.2137],
  niigata: [37.9162, 139.0364],
  sapporo: [43.0618, 141.3545],
  otaru: [43.1907, 140.9947],
  hakodate: [41.7687, 140.7288],
  furano: [43.3421, 142.3832],
  biei: [43.5886, 142.4675],
  asahikawa: [43.7706, 142.365],
  niseko: [42.8048, 140.6874],
  noboribetsu: [42.4128, 141.1066],
  kushiro: [42.9849, 144.3814],
  sendai: [38.2682, 140.8694],
  aomori: [40.8222, 140.7474],
  akita: [39.72, 140.1026],
  yamagata: [38.2554, 140.3396],
  hiroshima: [34.3853, 132.4553],
  miyajima: [34.296, 132.3198],
  okayama: [34.6551, 133.9195],
  kurashiki: [34.585, 133.772],
  tottori: [35.5011, 134.2351],
  matsue: [35.4681, 133.0484],
  takamatsu: [34.3428, 134.0466],
  naoshima: [34.4597, 133.9958],
  matsuyama: [33.8392, 132.7657],
  kochi: [33.5597, 133.5311],
  tokushima: [34.0703, 134.5548],
  fukuoka: [33.5902, 130.4017],
  nagasaki: [32.7503, 129.8777],
  kumamoto: [32.8032, 130.7079],
  kagoshima: [31.5966, 130.5571],
  beppu: [33.2846, 131.4912],
  yufuin: [33.266, 131.355],
  oita: [33.2382, 131.6126],
  miyazaki: [31.9077, 131.4202],
  okinawa: [26.2124, 127.6809],
  naha: [26.2124, 127.6809],
  ishigaki: [24.3407, 124.1556],
  miyakojima: [24.8055, 125.2811],
  akiruno: [35.7289, 139.2942],
  azumino: [36.3036, 137.9044],
  bifuka: [44.4822, 142.3522],
  futtsu: [35.3033, 139.8569],
  hachioji: [35.6664, 139.316],
  hadano: [35.3744, 139.2211],
  higashiyamato: [35.7453, 139.4264],
  ichikai: [36.5333, 140.0958],
  isehara: [35.4025, 139.3144],
  kawasaki: [35.5308, 139.703],
  'kii-tanabe': [33.7283, 135.3775],
  mashiko: [36.4661, 140.0964],
  'minami-alps': [35.6078, 138.4631],
  mitoyo: [34.1817, 133.7147],
  miura: [35.1442, 139.6208],
  nakatsugawa: [35.4878, 137.5006],
  narita: [35.7767, 140.3189],
  nasu: [37.0197, 140.1211],
  okutama: [35.8094, 139.0964],
  ome: [35.7878, 139.2758],
  oshu: [39.1444, 141.1392],
  sasebo: [33.1799, 129.7151],
  taiji: [33.5975, 135.9417],
  tanabe: [33.7283, 135.3775],
  tochigi: [36.3822, 139.7339],
  tokorozawa: [35.7994, 139.4689],
  tsukuba: [36.0835, 140.0766],
  utsunomiya: [36.5551, 139.8828],
  uwajima: [33.2233, 132.5606],
  yamanakako: [35.4167, 138.8667],
  // Singapore
  singapore: [1.3521, 103.8198],
  // Taiwan
  taipei: [25.033, 121.5654],
  jiufen: [25.1099, 121.8452],
  taichung: [24.1477, 120.6736],
  tainan: [22.9999, 120.2269],
  kaohsiung: [22.6273, 120.3014],
  hualien: [23.9872, 121.6016],
  alishan: [23.5105, 120.8027],
  'sun moon lake': [23.862, 120.9163],
  kenting: [21.9465, 120.7972],
  nantou: [23.9157, 120.6639],
  // South Korea
  seoul: [37.5665, 126.978],
  busan: [35.1796, 129.0756],
  jeju: [33.4996, 126.5312],
  gyeongju: [35.8562, 129.2247],
  incheon: [37.4563, 126.7052],
  gangneung: [37.7519, 128.8761],
  suwon: [37.2636, 127.0286],
  // China
  beijing: [39.9042, 116.4074],
  shanghai: [31.2304, 121.4737],
  chengdu: [30.5728, 104.0668],
  chongqing: [29.563, 106.5516],
  xian: [34.3416, 108.9398],
  "xi'an": [34.3416, 108.9398],
  guilin: [25.274, 110.2993],
  yangshuo: [24.7785, 110.4966],
  shenzhen: [22.5431, 114.0579],
  guangzhou: [23.1291, 113.2644],
  hangzhou: [30.2741, 120.1551],
  suzhou: [31.299, 120.5853],
  kunming: [24.8801, 102.8329],
  lijiang: [26.855, 100.2278],
  harbin: [45.8038, 126.5349],
  zhangjiajie: [29.1171, 110.4792],
  jinan: [36.6512, 117.1201],
  leshan: [29.5521, 103.7656],
  'shangri-la': [27.8269, 99.7079],
  'hong kong': [22.3193, 114.1694],
  macau: [22.1987, 113.5439],
  // Malaysia
  'kuala lumpur': [3.139, 101.6869],
  penang: [5.4141, 100.3288],
  georgetown: [5.4141, 100.3288],
  malacca: [2.1896, 102.2501],
  melaka: [2.1896, 102.2501],
  'johor bahru': [1.4927, 103.7414],
  'kota kinabalu': [5.9804, 116.0735],
  sabah: [5.9804, 116.0735],
  kinabalu: [6.0753, 116.5588],
  langkawi: [6.35, 99.8],
  ipoh: [4.5975, 101.0901],
  kuching: [1.5533, 110.3592],
  'cameron highlands': [4.4718, 101.3767],
  "fraser's hill": [3.7119, 101.7366],
  jelebu: [2.9504, 102.0672],
  kluang: [2.0301, 103.3185],
  'kota tinggi': [1.7381, 103.8999],
  mersing: [2.4312, 103.8405],
  'negeri sembilan': [2.7258, 101.9424],
  pengerang: [1.3667, 104.1167],
  tangkak: [2.2673, 102.5453],
  'tanjung malim': [3.6833, 101.5167],
  // Indonesia
  bali: [-8.4095, 115.1889],
  ubud: [-8.5069, 115.2625],
  canggu: [-8.6478, 115.1385],
  seminyak: [-8.6913, 115.1682],
  jakarta: [-6.2088, 106.8456],
  yogyakarta: [-7.7956, 110.3695],
  surabaya: [-7.2575, 112.7521],
  bandung: [-6.9175, 107.6191],
  lombok: [-8.65, 116.3249],
  'labuan bajo': [-8.4964, 119.8877],
  komodo: [-8.55, 119.45],
  batam: [1.0456, 104.0305],
  bintan: [1.0766, 104.4567],
  banyuwangi: [-8.2192, 114.3691],
  'east java': [-7.5361, 112.2384],
  makassar: [-5.1477, 119.4327],
  probolinggo: [-7.7543, 113.2159],
  'tana toraja': [-3.0747, 119.8554],
  // Thailand
  bangkok: [13.7563, 100.5018],
  'chiang mai': [18.7883, 98.9853],
  'chiang rai': [19.9105, 99.8406],
  phuket: [7.8804, 98.3923],
  krabi: [8.0863, 98.9063],
  pattaya: [12.9236, 100.8825],
  ayutthaya: [14.3692, 100.5877],
  'koh samui': [9.512, 100.0136],
  'hua hin': [12.5684, 99.9577],
  // Vietnam
  hanoi: [21.0285, 105.8542],
  'bac kan': [22.147, 105.8348],
  'ho chi minh': [10.8231, 106.6297],
  'ho chi minh city': [10.8231, 106.6297],
  saigon: [10.8231, 106.6297],
  'da nang': [16.0544, 108.2022],
  danang: [16.0544, 108.2022],
  'hoi an': [15.8801, 108.338],
  hue: [16.4637, 107.5909],
  'ha long': [20.9101, 107.1839],
  halong: [20.9101, 107.1839],
  sapa: [22.3364, 103.8438],
  'phu quoc': [10.2899, 103.984],
  'nha trang': [12.2388, 109.1967],
  'da lat': [11.9404, 108.4583],
  'ninh binh': [20.2506, 105.9745],
  // Philippines
  manila: [14.5995, 120.9842],
  baguio: [16.4023, 120.596],
  cebu: [10.3157, 123.8854],
  boracay: [11.9674, 121.9248],
  palawan: [9.8349, 118.7384],
  'el nido': [11.1955, 119.4075],
  coron: [11.9986, 120.2043],
  siargao: [9.8482, 126.0458],
  bohol: [9.85, 124.1435],
  // Nepal
  kathmandu: [27.7172, 85.324],
  pokhara: [28.2096, 83.9856],
  lukla: [27.6869, 86.7297],
  'namche bazaar': [27.8069, 86.714],
  everest: [27.9881, 86.925],
  annapurna: [28.5961, 83.8203],
  chitwan: [27.5291, 84.3542],
  nagarkot: [27.7174, 85.5208],
  // Tanzania
  kilimanjaro: [-3.0674, 37.3556],
  moshi: [-3.3349, 37.3404],
  arusha: [-3.3869, 36.683],
  serengeti: [-2.3333, 34.8333],
  ngorongoro: [-3.1618, 35.5877],
  zanzibar: [-6.1659, 39.2026],
  'dar es salaam': [-6.7924, 39.2083],
}

const COUNTRY_CENTER_COORDS: Record<string, readonly [number, number]> = {
  JP: [35.6762, 139.6503],
  SG: [1.3521, 103.8198],
  TW: [25.033, 121.5654],
  KR: [37.5665, 126.978],
  CN: [35.8617, 104.1954],
  MY: [3.139, 101.6869],
  ID: [-6.2088, 106.8456],
  TH: [13.7563, 100.5018],
  VN: [16.0544, 108.2022],
  PH: [14.5995, 120.9842],
  NP: [27.7172, 85.324],
  TZ: [-3.3869, 36.683],
  CH: [46.8182, 8.2275],
  GB: [51.5074, -0.1278],
  FR: [48.8566, 2.3522],
  US: [39.8283, -98.5795],
  AU: [-33.8688, 151.2093],
}

/**
 * Resolves city-level [lat, lon] when EXIF GPS is null (manual_review entries).
 * Returns `{ lat, lon, source: 'city' | 'country' }` or `null` if unknown.
 */
export function lookupCityLatLng(
  country: string,
  city: string
): { lat: number; lon: number; source: 'city' | 'country' } | null {
  const normalizedCity = city.trim().toLowerCase()
  const exact = CITY_CENTER_COORDS[normalizedCity]
  if (exact) {
    return { lat: exact[0], lon: exact[1], source: 'city' }
  }

  for (const [key, coords] of Object.entries(CITY_CENTER_COORDS)) {
    if (normalizedCity.includes(key) || key.includes(normalizedCity)) {
      if (normalizedCity.length >= 3) {
        return { lat: coords[0], lon: coords[1], source: 'city' }
      }
    }
  }

  const code = resolveCountryCode(country)
  const fallback = COUNTRY_CENTER_COORDS[code]
  if (fallback) {
    return { lat: fallback[0], lon: fallback[1], source: 'country' }
  }

  return null
}
