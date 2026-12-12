import { NextResponse } from 'next/server'

export const revalidate = 3600 // Revalidate every 1 hour

const CURRENCYAPI_KEY = process.env.CURRENCYAPI_KEY
const FRANKFURTER_BASE = 'https://api.frankfurter.app'
const CACHE_TTL_MS = 60 * 60 * 1000
const FETCH_TIMEOUT_MS = 5000

interface HistoricalDataPoint {
  date: string
  value: number
}

interface ForexHistorical {
  usdToSgd: HistoricalDataPoint[]
  sgdToJpy: HistoricalDataPoint[]
  usdToJpy: HistoricalDataPoint[]
}

interface ForexPayload {
  current: {
    usdToSgd: number
    sgdToJpy: number
    usdToJpy: number
  }
  historical: ForexHistorical
  dataAvailability: {
    firstDate: string
    lastDate: string
    dataPoints: number
    requestedStart: string
    requestedEnd: string
    note: string
  }
}

const forexCache = new Map<string, { expiresAt: number; data: ForexPayload }>()

function computeDateRange(period: string): { start: string; end: string } {
  const endDate = new Date()
  const startDate = new Date()

  if (period === '1week') {
    startDate.setDate(startDate.getDate() - 7)
  } else if (period === '1month') {
    startDate.setMonth(startDate.getMonth() - 1)
  } else if (period === '3months') {
    startDate.setMonth(startDate.getMonth() - 3)
  }

  return {
    start: startDate.toISOString().split('T')[0],
    end: endDate.toISOString().split('T')[0],
  }
}

/** Single-request historical series from Frankfurter (free, no key required). */
async function fetchHistoricalFromFrankfurter(
  start: string,
  end: string
): Promise<ForexHistorical | null> {
  try {
    const url = `${FRANKFURTER_BASE}/${start}..${end}?from=USD&to=SGD,JPY`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 3600 },
    })
    if (!res.ok) return null

    const body = (await res.json()) as {
      rates?: Record<string, { SGD?: number; JPY?: number }>
    }
    if (!body.rates) return null

    const historical: ForexHistorical = {
      usdToSgd: [],
      sgdToJpy: [],
      usdToJpy: [],
    }

    for (const [date, dayRates] of Object.entries(body.rates)) {
      const usdToSgd = dayRates?.SGD ?? 0
      const usdToJpy = dayRates?.JPY ?? 0
      if (usdToSgd > 0 && usdToJpy > 0) {
        historical.usdToSgd.push({ date, value: usdToSgd })
        historical.usdToJpy.push({ date, value: usdToJpy })
        historical.sgdToJpy.push({ date, value: usdToJpy / usdToSgd })
      }
    }

    historical.usdToSgd.sort((a, b) => a.date.localeCompare(b.date))
    historical.sgdToJpy.sort((a, b) => a.date.localeCompare(b.date))
    historical.usdToJpy.sort((a, b) => a.date.localeCompare(b.date))

    return historical.usdToSgd.length > 0 ? historical : null
  } catch {
    return null
  }
}

async function fetchCurrentRates(): Promise<{
  usdToSgd: number
  usdToJpy: number
  sgdToJpy: number
}> {
  try {
    const res = await fetch('https://api.exchangerate-api.com/v4/latest/USD', {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 3600 },
    })
    if (res.ok) {
      const data = (await res.json()) as {
        rates?: { SGD?: number; JPY?: number }
      }
      const usdToSgd = data.rates?.SGD ?? 0
      const usdToJpy = data.rates?.JPY ?? 0
      if (usdToSgd > 0 && usdToJpy > 0) {
        return { usdToSgd, usdToJpy, sgdToJpy: usdToJpy / usdToSgd }
      }
    }
  } catch {
    // Fall through to Frankfurter latest
  }

  const fallback = await fetch(
    `${FRANKFURTER_BASE}/latest?from=USD&to=SGD,JPY`,
    {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      next: { revalidate: 3600 },
    }
  )
  if (!fallback.ok) {
    throw new Error('Failed to fetch current rates')
  }
  const data = (await fallback.json()) as {
    rates?: { SGD?: number; JPY?: number }
  }
  const usdToSgd = data.rates?.SGD ?? 0
  const usdToJpy = data.rates?.JPY ?? 0
  if (usdToSgd <= 0 || usdToJpy <= 0) {
    throw new Error('Invalid forex rate payload')
  }
  return { usdToSgd, usdToJpy, sgdToJpy: usdToJpy / usdToSgd }
}

async function fetchHistoricalFromCurrencyApi(
  period: string,
  apiKey: string
): Promise<ForexHistorical> {
  const { start, end } = computeDateRange(period)
  const dates: string[] = []
  const cursor = new Date(start)
  const endObj = new Date(end)

  while (cursor <= endObj) {
    dates.push(cursor.toISOString().split('T')[0])
    cursor.setDate(cursor.getDate() + 1)
  }

  const sampled =
    period === '1week'
      ? dates.reverse()
      : dates.filter((_, idx) => idx % 2 === 0).reverse()

  const historical: ForexHistorical = {
    usdToSgd: [],
    sgdToJpy: [],
    usdToJpy: [],
  }

  let rateLimited = false
  const BATCH_SIZE = 5
  for (let i = 0; i < sampled.length && !rateLimited; i += BATCH_SIZE) {
    const batch = sampled.slice(i, i + BATCH_SIZE)
    await Promise.all(
      batch.map(async (date) => {
        try {
          const url = `https://api.currencyapi.com/v3/historical?apikey=${apiKey}&base_currency=USD&date=${date}&currencies=SGD,JPY`
          const response = await fetch(url, {
            signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
            next: { revalidate: 3600 },
          })

          if (response.ok) {
            const data = (await response.json()) as {
              data?: { SGD?: { value?: number }; JPY?: { value?: number } }
            }
            const usdToSgd = data.data?.SGD?.value ?? 0
            const usdToJpy = data.data?.JPY?.value ?? 0
            if (usdToSgd > 0 && usdToJpy > 0) {
              historical.usdToSgd.push({ date, value: usdToSgd })
              historical.usdToJpy.push({ date, value: usdToJpy })
              historical.sgdToJpy.push({ date, value: usdToJpy / usdToSgd })
            }
          } else if (response.status === 429) {
            rateLimited = true
          }
        } catch {
          // Continue with partial results
        }
      })
    )
  }

  historical.usdToSgd.sort((a, b) => a.date.localeCompare(b.date))
  historical.sgdToJpy.sort((a, b) => a.date.localeCompare(b.date))
  historical.usdToJpy.sort((a, b) => a.date.localeCompare(b.date))
  return historical
}

const FOREX_CACHE_HEADERS = {
  'Cache-Control':
    'public, max-age=300, s-maxage=3600, stale-while-revalidate=7200',
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const period = searchParams.get('period') || '1month'

  const cached = forexCache.get(period)
  if (cached && cached.expiresAt > Date.now()) {
    return NextResponse.json(cached.data, { headers: FOREX_CACHE_HEADERS })
  }

  try {
    const { start, end } = computeDateRange(period)
    const [current, frankfurterHistory] = await Promise.all([
      fetchCurrentRates(),
      fetchHistoricalFromFrankfurter(start, end),
    ])

    let historical: ForexHistorical = frankfurterHistory ?? {
      usdToSgd: [],
      sgdToJpy: [],
      usdToJpy: [],
    }

    if (historical.usdToSgd.length === 0 && CURRENCYAPI_KEY) {
      historical = await fetchHistoricalFromCurrencyApi(period, CURRENCYAPI_KEY)
    }

    const firstDate = historical.usdToSgd[0]?.date || 'N/A'
    const lastDate =
      historical.usdToSgd[historical.usdToSgd.length - 1]?.date || 'N/A'

    const payload: ForexPayload = {
      current,
      historical,
      dataAvailability: {
        firstDate,
        lastDate,
        dataPoints: historical.usdToSgd.length,
        requestedStart: start,
        requestedEnd: end,
        note: 'Historical rates are provided by Frankfurter (ECB) with CurrencyAPI fallback.',
      },
    }

    forexCache.set(period, {
      expiresAt: Date.now() + CACHE_TTL_MS,
      data: payload,
    })

    return NextResponse.json(payload, { headers: FOREX_CACHE_HEADERS })
  } catch {
    if (cached) {
      return NextResponse.json(cached.data, { headers: FOREX_CACHE_HEADERS })
    }
    return NextResponse.json(
      { error: 'Failed to fetch forex data' },
      { status: 500 }
    )
  }
}
