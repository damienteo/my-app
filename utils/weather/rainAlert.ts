export interface OpenWeatherForecastSlot {
  dt: number
  pop?: number
}

export interface RainAlertSummary {
  maxPopPercent: number
  firstLikelyTime: string | null
  umbrellaRecommended: boolean
}

const DEFAULT_RAIN_THRESHOLD = 0.4

function formatTokyoHour(unixSeconds: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(unixSeconds * 1000))
}

/**
 * Summarizes precipitation probability over the next 12 hours (up to 4 three-hour
 * OpenWeather forecast slots) for Shinjuku, Tokyo.
 */
export function summarizeNext12hRain(
  slots: readonly OpenWeatherForecastSlot[] | null | undefined,
  threshold = DEFAULT_RAIN_THRESHOLD
): RainAlertSummary {
  if (!slots || slots.length === 0) {
    return {
      maxPopPercent: 0,
      firstLikelyTime: null,
      umbrellaRecommended: false,
    }
  }

  const next12h = slots.slice(0, 4)
  let maxPop = 0
  let firstLikelyDt: number | null = null

  for (const slot of next12h) {
    const pop =
      typeof slot.pop === 'number' && Number.isFinite(slot.pop)
        ? Math.max(0, Math.min(1, slot.pop))
        : 0

    if (pop > maxPop) {
      maxPop = pop
    }
    if (firstLikelyDt === null && pop >= threshold) {
      firstLikelyDt = slot.dt
    }
  }

  const maxPopPercent = Math.round(maxPop * 100)
  return {
    maxPopPercent,
    firstLikelyTime:
      firstLikelyDt !== null ? formatTokyoHour(firstLikelyDt) : null,
    umbrellaRecommended: maxPopPercent >= Math.round(threshold * 100),
  }
}
