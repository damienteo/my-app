export const PRICE_PERIODS = [
  '1week',
  '1month',
  '3months',
  '6months',
  '1year',
] as const

export type PricePeriod = (typeof PRICE_PERIODS)[number]

export type ChartPoint = {
  date: string
  value: number
}

export type PriceSeriesId = 'sp500' | 'gold' | 'bitcoin'

export type PriceSeriesConfig = {
  id: PriceSeriesId
  symbol: string
  accentColor: string
  url: (period: PricePeriod) => string
  /** Shown when the request fails, before the translated fallback. */
  fetchError: string
  /** Crypto prices are in dollars. The index and gold are not. */
  withDollar: boolean
}

export const priceSeries: PriceSeriesConfig[] = [
  {
    id: 'sp500',
    symbol: 'SPX',
    accentColor: 'var(--color-accent)',
    url: (period) => `/api/sp500?period=${period}`,
    fetchError: 'Failed to fetch S&P 500 data',
    withDollar: false,
  },
  {
    id: 'gold',
    symbol: 'XAU',
    accentColor: '#eab308',
    url: (period) => `/api/gold?period=${period}`,
    fetchError: 'Failed to fetch gold data',
    withDollar: false,
  },
  {
    id: 'bitcoin',
    symbol: 'BTC',
    accentColor: '#fb923c',
    url: (period) => `/api/crypto?crypto=bitcoin&period=${period}`,
    fetchError: 'Failed to fetch Bitcoin data',
    withDollar: true,
  },
]

export function formatChartDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  })
}

export function formatFixed(value: number, digits = 2): string {
  return value.toFixed(digits)
}

/** Y-axis range with a little air above and below the series. */
export function chartDomain(
  data: readonly ChartPoint[],
  paddingRatio = 0.1
): [number, number] {
  if (data.length === 0) return [0, 100]

  let min = data[0].value
  let max = data[0].value
  for (const point of data) {
    if (point.value < min) min = point.value
    if (point.value > max) max = point.value
  }

  const padding = (max - min) * paddingRatio
  return [min - padding, max + padding]
}

export function isRateLimitError(message: string): boolean {
  return message.toLowerCase().includes('rate limit') || message.includes('429')
}

export function formatMoney(value: number, withDollar: boolean): string {
  const sign = value < 0 ? '-' : ''
  const formatted = Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return `${sign}${withDollar ? '$' : ''}${formatted}`
}

/**
 * Format signed monetary deltas with explicit `+` / `-` before any currency
 * symbol (e.g. `+$12.00`, `-$16,733.41`).
 */
export function formatSignedMoney(value: number, withDollar: boolean): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${formatMoney(value, withDollar)}`
}

export function formatSignedPercent(value: number): string {
  const sign = value >= 0 ? '+' : ''
  return `${sign}${formatFixed(value)}%`
}

export function applyLatestPrice<
  T extends {
    current: { price: number; change: number; changePercent: number }
    historical: ChartPoint[]
    timestamp?: string
  },
>(data: T, latest?: { price: number; timestamp: number }): T {
  if (!latest) return data
  const dataTs = data.timestamp ? Date.parse(data.timestamp) : 0
  if (Number.isFinite(dataTs) && dataTs >= latest.timestamp) {
    return data
  }

  let change = data.current.change
  let changePercent = data.current.changePercent
  if (data.historical.length > 0) {
    const firstPrice = data.historical[0].value
    change = latest.price - firstPrice
    changePercent = firstPrice > 0 ? (change / firstPrice) * 100 : 0
  }

  return {
    ...data,
    current: {
      price: latest.price,
      change,
      changePercent,
    },
    timestamp: new Date(latest.timestamp).toISOString(),
  }
}
