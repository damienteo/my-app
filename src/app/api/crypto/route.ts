import { NextResponse } from 'next/server'

export const revalidate = 1800 // Cache for 30 minutes

const COINGECKO_BASE = 'https://api.coingecko.com/api/v3'
const COINCAP_BASE = 'https://api.coincap.io/v2'

interface HistoricalDataPoint {
  date: string
  value: number
}

interface CoinCapHistoryItem {
  time: number
  priceUsd: string
}

type CryptoId = 'bitcoin'
type CoinCapId = 'bitcoin'
type CryptoPeriod = '1week' | '1month' | '3months' | '6months' | '1year'

// CoinGecko ID to CoinCap ID mapping
const COINCAP_ID_MAP: Record<CryptoId, CoinCapId> = {
  bitcoin: 'bitcoin',
}

async function fetchCryptoFromCoinGecko(cryptoId: CryptoId): Promise<{
  price: number
  change: number
  changePercent: number
} | null> {
  try {
    const url = `${COINGECKO_BASE}/simple/price?ids=${cryptoId}&vs_currencies=usd&include_24hr_change=true`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    })

    if (res.ok) {
      const data = (await res.json()) as Record<
        string,
        { usd?: number; usd_24h_change?: number }
      >
      const crypto = data[cryptoId]
      if (crypto?.usd) {
        return {
          price: crypto.usd,
          change: crypto.usd_24h_change ?? 0,
          changePercent: crypto.usd_24h_change ?? 0,
        }
      }
    }
  } catch {
    // Fall through to CoinCap fallback
  }
  return null
}

async function fetchCryptoFromCoinCap(cryptoId: CryptoId): Promise<{
  price: number
  change: number
  changePercent: number
} | null> {
  try {
    const coinCapId = COINCAP_ID_MAP[cryptoId]
    const url = `${COINCAP_BASE}/assets/${coinCapId}`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    })

    if (res.ok) {
      const data = (await res.json()) as {
        data?: { priceUsd?: string; changePercent24Hr?: string }
      }
      const crypto = data.data
      if (crypto?.priceUsd) {
        const price = parseFloat(crypto.priceUsd)
        const change24h = parseFloat(crypto.changePercent24Hr ?? '0')
        return {
          price,
          change: (price * change24h) / 100,
          changePercent: change24h,
        }
      }
    }
  } catch {
    // Return null so caller handles failure
  }
  return null
}

async function fetchHistoricalFromCoinGecko(
  cryptoId: CryptoId,
  period: CryptoPeriod
): Promise<HistoricalDataPoint[]> {
  try {
    const days =
      period === '1week'
        ? 7
        : period === '1month'
          ? 30
          : period === '3months'
            ? 90
            : period === '6months'
              ? 180
              : 365

    const url = `${COINGECKO_BASE}/coins/${cryptoId}/market_chart?vs_currency=usd&days=${days}&interval=daily`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    })

    if (res.ok) {
      const data = (await res.json()) as { prices?: [number, number][] }
      if (Array.isArray(data.prices)) {
        return data.prices.map(([timestamp, price]) => ({
          date: new Date(timestamp).toISOString().split('T')[0],
          value: price,
        }))
      }
    }
  } catch {
    // Fall through to CoinCap historical fallback
  }
  return []
}

async function fetchHistoricalFromCoinCap(
  cryptoId: CryptoId,
  period: CryptoPeriod
): Promise<HistoricalDataPoint[]> {
  try {
    const coinCapId = COINCAP_ID_MAP[cryptoId]
    // Snap to start of UTC hour so Next.js Data Cache (`revalidate: 300`) hits cleanly.
    const endDate = new Date()
    endDate.setUTCMinutes(0, 0, 0)
    const startDate = new Date(endDate)
    if (period === '1week') startDate.setUTCDate(startDate.getUTCDate() - 7)
    else if (period === '1month')
      startDate.setUTCMonth(startDate.getUTCMonth() - 1)
    else if (period === '3months')
      startDate.setUTCMonth(startDate.getUTCMonth() - 3)
    else if (period === '6months')
      startDate.setUTCMonth(startDate.getUTCMonth() - 6)
    else if (period === '1year')
      startDate.setUTCFullYear(startDate.getUTCFullYear() - 1)

    const url = `${COINCAP_BASE}/assets/${coinCapId}/history?interval=d1&start=${startDate.getTime()}&end=${endDate.getTime()}`
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 1800 },
    })

    if (res.ok) {
      const data = (await res.json()) as { data?: CoinCapHistoryItem[] }
      if (Array.isArray(data.data)) {
        return data.data
          .map((item) => ({
            date: new Date(item.time).toISOString().split('T')[0],
            value: parseFloat(item.priceUsd),
          }))
          .filter((d) => !isNaN(d.value) && d.value > 0)
          .sort((a, b) => a.date.localeCompare(b.date))
      }
    }
  } catch {
    // Return empty array when fallback fails
  }
  return []
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const crypto = (searchParams.get('crypto') || 'bitcoin') as CryptoId
  const period = (searchParams.get('period') || '1month') as CryptoPeriod

  if (crypto !== 'bitcoin') {
    return NextResponse.json(
      { error: 'Invalid crypto parameter. Use "bitcoin"' },
      { status: 400 }
    )
  }

  try {
    const [cryptoData, historical] = await Promise.all([
      fetchCryptoFromCoinGecko(crypto).then(
        (res) => res ?? fetchCryptoFromCoinCap(crypto)
      ),
      fetchHistoricalFromCoinGecko(crypto, period).then((res) =>
        res.length > 0 ? res : fetchHistoricalFromCoinCap(crypto, period)
      ),
    ])

    if (!cryptoData) {
      return NextResponse.json(
        { error: `Failed to fetch ${crypto} price from available APIs` },
        { status: 500 }
      )
    }

    let change = cryptoData.change
    let changePercent = cryptoData.changePercent
    if (historical.length > 0) {
      const firstPrice = historical[0].value
      change = cryptoData.price - firstPrice
      changePercent = firstPrice > 0 ? (change / firstPrice) * 100 : 0
    }

    return NextResponse.json(
      {
        current: {
          price: cryptoData.price,
          change,
          changePercent,
        },
        historical,
        period,
        timestamp: new Date().toISOString(),
        source: 'CoinGecko / CoinCap',
      },
      {
        headers: {
          'Cache-Control':
            'public, max-age=300, s-maxage=1800, stale-while-revalidate=1800',
        },
      }
    )
  } catch {
    return NextResponse.json(
      { error: `Failed to fetch ${crypto} data` },
      { status: 500 }
    )
  }
}
