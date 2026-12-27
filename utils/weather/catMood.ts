export type CatWeatherMood =
  'default' | 'rain' | 'snow' | 'cold' | 'sunny' | 'night'

export interface CatWeatherInput {
  icon?: string | null
  description?: string | null
  temp?: number | null
}

export interface CatWeatherState {
  mood: CatWeatherMood
  temp: number | null
  description: string | null
}

const COLD_TEMP_THRESHOLD_C = 19
const CACHE_TTL_MS = 10 * 60 * 1000 // 10 minutes (matches /api/weather revalidate)
const SESSION_STORAGE_KEY = 'cat-shinjuku-weather-v1'

/**
 * Maps current Shinjuku OpenWeather data to a visual mood for the CatMascot.
 * Priority: snow -> rain -> cold -> sunny -> clear night -> default.
 */
export function resolveCatWeatherMood(
  current: CatWeatherInput | null | undefined
): CatWeatherMood {
  if (!current) return 'default'

  const icon = (current.icon ?? '').trim().toLowerCase()
  const desc = (current.description ?? '').trim().toLowerCase()
  const temp =
    typeof current.temp === 'number' && Number.isFinite(current.temp)
      ? current.temp
      : null

  if (
    icon.startsWith('13') ||
    desc.includes('snow') ||
    desc.includes('sleet')
  ) {
    return 'snow'
  }

  if (
    icon.startsWith('09') ||
    icon.startsWith('10') ||
    icon.startsWith('11') ||
    desc.includes('rain') ||
    desc.includes('drizzle') ||
    desc.includes('thunderstorm')
  ) {
    return 'rain'
  }

  if (temp !== null && temp <= COLD_TEMP_THRESHOLD_C) {
    return 'cold'
  }

  if (icon === '01d' || icon === '02d') {
    return 'sunny'
  }

  if (icon === '01n' || icon === '02n') {
    return 'night'
  }

  return 'default'
}

const JP_MOOD_LABELS: Record<CatWeatherMood, string> = {
  snow: '雪',
  rain: '雨',
  cold: '寒い',
  sunny: '晴れ',
  night: '晴れ（夜）',
  default: 'くもり',
}

export function formatCatWeatherTooltip(
  state: CatWeatherState,
  locale = 'en'
): string {
  const isJp = locale === 'jp' || locale === 'ja'

  if (state.temp === null && !state.description) {
    return isJp ? '猫のマスコット' : 'Cartoon cat mascot'
  }

  if (isJp) {
    const parts = ['新宿']
    if (state.temp !== null) {
      parts.push(`${Math.round(state.temp)}°C`)
    }
    parts.push(JP_MOOD_LABELS[state.mood])
    return parts.join(' · ')
  }

  const parts = ['Shinjuku']
  if (state.temp !== null) {
    parts.push(`${Math.round(state.temp)}°C`)
  }
  if (state.description) {
    parts.push(state.description)
  }
  return parts.join(' · ')
}

const DEFAULT_STATE: CatWeatherState = {
  mood: 'default',
  temp: null,
  description: null,
}

let cachedState: { value: CatWeatherState; fetchedAt: number } | null = null
let inFlightPromise: Promise<CatWeatherState> | null = null

function readSessionCache(
  now: number
): { value: CatWeatherState; fetchedAt: number } | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.sessionStorage.getItem(SESSION_STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as {
      value?: CatWeatherState
      fetchedAt?: number
    }
    if (
      parsed &&
      typeof parsed.fetchedAt === 'number' &&
      now - parsed.fetchedAt < CACHE_TTL_MS &&
      parsed.value &&
      typeof parsed.value.mood === 'string'
    ) {
      return { value: parsed.value, fetchedAt: parsed.fetchedAt }
    }
  } catch {
    // Ignore storage errors (private mode / quota)
  }
  return null
}

function writeSessionCache(entry: {
  value: CatWeatherState
  fetchedAt: number
}): void {
  if (typeof window === 'undefined') return
  try {
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(entry))
  } catch {
    // Ignore storage errors
  }
}

/**
 * Fetches live Shinjuku weather once per 10 minutes (persisted across reloads
 * in sessionStorage) and shares the result across all mounted CatMascot
 * instances (e.g. Navbar + AboutPage).
 */
export function fetchSharedShinjukuWeather(): Promise<CatWeatherState> {
  const now = Date.now()
  if (cachedState && now - cachedState.fetchedAt < CACHE_TTL_MS) {
    return Promise.resolve(cachedState.value)
  }
  const sessionCached = readSessionCache(now)
  if (sessionCached) {
    cachedState = sessionCached
    return Promise.resolve(sessionCached.value)
  }
  if (inFlightPromise) {
    return inFlightPromise
  }

  inFlightPromise = fetch('/api/weather')
    .then(async (res) => {
      if (!res.ok) return DEFAULT_STATE
      const data = (await res.json()) as { current?: CatWeatherInput } | null
      const current = data?.current
      if (!current) return DEFAULT_STATE

      const next: CatWeatherState = {
        mood: resolveCatWeatherMood(current),
        temp:
          typeof current.temp === 'number' && Number.isFinite(current.temp)
            ? current.temp
            : null,
        description:
          typeof current.description === 'string' && current.description.trim()
            ? current.description.trim()
            : null,
      }
      cachedState = { value: next, fetchedAt: Date.now() }
      writeSessionCache(cachedState)
      return next
    })
    .catch(() => DEFAULT_STATE)
    .finally(() => {
      inFlightPromise = null
    })

  return inFlightPromise
}
