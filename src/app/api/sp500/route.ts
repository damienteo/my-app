import { NextResponse } from 'next/server'
import YahooFinance from 'yahoo-finance2'
import { mapYahooChartQuotesToHistorical } from '@/utils/yahoo/toIsoDay'

// Route-level caching: cache the entire response for 5 minutes
// S&P 500 data doesn't need to update every minute
export const revalidate = 300

// Create Yahoo Finance instance (suppress survey notice)
const yahooFinance = new YahooFinance({
  suppressNotices: ['yahooSurvey', 'ripHistorical'],
})

const SP500_SYMBOL = '^GSPC'
const FRED_BASE_URL = 'https://api.stlouisfed.org/fred'
const FRED_SERIES_ID = 'SP500' // FRED series ID for S&P 500

// Helper to get FRED API key
function getFredApiKey(): string {
  return process.env.FRED_API_KEY || process.env.NEXT_PUBLIC_FRED_API_KEY || ''
}

interface FredObservation {
  date: string
  value: string
}

interface FredResponse {
  observations: FredObservation[]
}

interface HistoricalDataPoint {
  date: string
  value: number
}

// Fetch S&P 500 current price from FRED as fallback
async function fetchSP500FromFRED(): Promise<{
  price: number
  change: number
  changePercent: number
} | null> {
  try {
    const apiKey = getFredApiKey()
    if (!apiKey) {
      console.warn('FRED API key not available for S&P 500 fallback')
      return null
    }

    // Fetch last 2 observations to calculate change
    const url = `${FRED_BASE_URL}/series/observations?series_id=${FRED_SERIES_ID}&api_key=${apiKey}&file_type=json&sort_order=desc&limit=2`
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 300 }, // Cache for 5 minutes
    })

    if (!response.ok) {
      console.warn(
        `FRED API error for S&P 500: ${response.status} ${response.statusText}`
      )
      return null
    }

    const data: FredResponse = await response.json()

    if (!data.observations || data.observations.length < 2) {
      console.warn('FRED: Insufficient data points for S&P 500')
      return null
    }

    const current = parseFloat(data.observations[0].value)
    const previous = parseFloat(data.observations[1].value)

    if (isNaN(current) || isNaN(previous) || current === 0 || previous === 0) {
      console.warn('FRED: Invalid S&P 500 data values')
      return null
    }

    const change = current - previous
    const changePercent = (change / previous) * 100

    console.log(
      `S&P 500 fetched from FRED: ${current.toFixed(2)} (${
        change >= 0 ? '+' : ''
      }${change.toFixed(2)}, ${
        changePercent >= 0 ? '+' : ''
      }${changePercent.toFixed(2)}%)`
    )

    return { price: current, change, changePercent }
  } catch (error) {
    console.error('Error fetching S&P 500 from FRED:', error)
    return null
  }
}

// Fetch S&P 500 historical data from FRED as fallback
async function fetchSP500HistoricalFromFRED(
  period: '1week' | '1month' | '3months' | '6months' | '1year'
): Promise<HistoricalDataPoint[]> {
  try {
    const apiKey = getFredApiKey()
    if (!apiKey) {
      console.warn('FRED API key not available for S&P 500 historical fallback')
      return []
    }

    // Calculate date range
    const endDate = new Date()
    const startDate = new Date()

    if (period === '1week') {
      startDate.setDate(startDate.getDate() - 7)
    } else if (period === '1month') {
      startDate.setMonth(startDate.getMonth() - 1)
    } else if (period === '3months') {
      startDate.setMonth(startDate.getMonth() - 3)
    } else if (period === '6months') {
      startDate.setMonth(startDate.getMonth() - 6)
    } else if (period === '1year') {
      startDate.setFullYear(startDate.getFullYear() - 1)
    }

    const startDateStr = startDate.toISOString().split('T')[0]
    const endDateStr = endDate.toISOString().split('T')[0]

    const url = `${FRED_BASE_URL}/series/observations?series_id=${FRED_SERIES_ID}&api_key=${apiKey}&file_type=json&observation_start=${startDateStr}&observation_end=${endDateStr}&sort_order=asc`
    const response = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 300 }, // Cache for 5 minutes
    })

    if (!response.ok) {
      console.warn(
        `FRED API error for S&P 500 historical: ${response.status} ${response.statusText}`
      )
      return []
    }

    const data: FredResponse = await response.json()

    if (!data.observations || data.observations.length === 0) {
      console.warn('FRED: No historical data available for S&P 500')
      return []
    }

    // Convert to our format
    const result = data.observations
      .filter((obs) => obs.value !== '.' && obs.value !== '') // Filter out missing data
      .map((obs) => {
        const value = parseFloat(obs.value)
        if (isNaN(value) || value <= 0) return null
        return {
          date: obs.date,
          value: value,
        }
      })
      .filter(
        (item: HistoricalDataPoint | null): item is HistoricalDataPoint =>
          item !== null
      )
      .sort((a, b) => a.date.localeCompare(b.date))

    console.log(
      `S&P 500 historical data fetched from FRED: ${result.length} data points`
    )
    return result
  } catch (error) {
    console.error('Error fetching S&P 500 historical data from FRED:', error)
    return []
  }
}

async function fetchHistoricalData(
  period: '1week' | '1month' | '3months' | '6months' | '1year',
  useFREDFallback = false
): Promise<HistoricalDataPoint[]> {
  // If FRED fallback is requested, try FRED first
  if (useFREDFallback) {
    const fredData = await fetchSP500HistoricalFromFRED(period)
    if (fredData.length > 0) {
      return fredData
    }
    // If FRED fails, still try Yahoo Finance
  }

  try {
    console.log(
      `Fetching S&P 500 historical data from Yahoo Finance, period: ${period}`
    )

    // Calculate date range
    const endDate = new Date()
    const startDate = new Date()

    if (period === '1week') {
      startDate.setDate(startDate.getDate() - 7)
    } else if (period === '1month') {
      startDate.setMonth(startDate.getMonth() - 1)
    } else if (period === '3months') {
      startDate.setMonth(startDate.getMonth() - 3)
    } else if (period === '6months') {
      startDate.setMonth(startDate.getMonth() - 6)
    } else if (period === '1year') {
      startDate.setFullYear(startDate.getFullYear() - 1)
    }

    // Use chart() method (recommended, replaces deprecated historical())
    const chart = await yahooFinance.chart(SP500_SYMBOL, {
      period1: Math.floor(startDate.getTime() / 1000),
      period2: Math.floor(endDate.getTime() / 1000),
      interval: '1d', // Daily interval
    })

    if (
      !chart?.quotes ||
      !Array.isArray(chart.quotes) ||
      chart.quotes.length === 0
    ) {
      console.warn(
        `No historical data available from Yahoo Finance for ${SP500_SYMBOL}`
      )
      // Try FRED fallback if Yahoo Finance has no data
      if (!useFREDFallback) {
        return await fetchSP500HistoricalFromFRED(period)
      }
      return []
    }

    const result = mapYahooChartQuotesToHistorical(chart.quotes)

    console.log(
      `S&P 500 historical data fetched successfully: ${result.length} data points`
    )
    return result
  } catch (error: any) {
    // Handle rate limit errors - try FRED fallback
    const isRateLimit =
      error.message?.includes('429') ||
      error.message?.includes('Too Many Requests') ||
      error.message?.includes('rate limit') ||
      error.message?.includes('crumb')

    if (isRateLimit) {
      console.warn(
        `Rate limit error fetching historical data for ${SP500_SYMBOL}: ${error.message}`
      )
      // Try FRED fallback if we haven't already
      if (!useFREDFallback) {
        console.log('Attempting FRED fallback for historical data')
        return await fetchSP500HistoricalFromFRED(period)
      }
      return []
    }
    // Handle "No data found" errors gracefully
    if (
      error.message?.includes('No data found') ||
      error.message?.includes('delisted')
    ) {
      console.warn(
        `No historical data available for ${SP500_SYMBOL}: ${error.message}`
      )
      // Try FRED fallback if we haven't already
      if (!useFREDFallback) {
        return await fetchSP500HistoricalFromFRED(period)
      }
      return []
    }
    console.error(
      `Error fetching S&P 500 historical data from Yahoo Finance:`,
      error
    )
    // Try FRED fallback as last resort
    if (!useFREDFallback) {
      return await fetchSP500HistoricalFromFRED(period)
    }
    return []
  }
}

const SP500_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
}

async function fetchYahooChart(
  period: '1week' | '1month' | '3months' | '6months' | '1year'
): Promise<{
  currentPrice: number | null
  previousClose: number | null
  historical: HistoricalDataPoint[]
} | null> {
  const endDate = new Date()
  const startDate = new Date()

  if (period === '1week') {
    startDate.setDate(startDate.getDate() - 7)
  } else if (period === '1month') {
    startDate.setMonth(startDate.getMonth() - 1)
  } else if (period === '3months') {
    startDate.setMonth(startDate.getMonth() - 3)
  } else if (period === '6months') {
    startDate.setMonth(startDate.getMonth() - 6)
  } else if (period === '1year') {
    startDate.setFullYear(startDate.getFullYear() - 1)
  }

  const chart = await yahooFinance.chart(SP500_SYMBOL, {
    period1: Math.floor(startDate.getTime() / 1000),
    period2: Math.floor(endDate.getTime() / 1000),
    interval: '1d',
  })

  if (!chart?.quotes || !Array.isArray(chart.quotes)) {
    return null
  }

  const historical = mapYahooChartQuotesToHistorical(chart.quotes)
  const meta = chart.meta as
    { regularMarketPrice?: number; chartPreviousClose?: number } | undefined
  const currentPrice =
    typeof meta?.regularMarketPrice === 'number'
      ? meta.regularMarketPrice
      : (historical[historical.length - 1]?.value ?? null)
  const previousClose =
    typeof meta?.chartPreviousClose === 'number'
      ? meta.chartPreviousClose
      : null

  return { currentPrice, previousClose, historical }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const period = (searchParams.get('period') || '1month') as
    '1week' | '1month' | '3months' | '6months' | '1year'

  try {
    let rateLimited = false
    try {
      const yahoo = await fetchYahooChart(period)
      if (yahoo && yahoo.currentPrice !== null) {
        let change = 0
        let changePercent = 0
        if (yahoo.historical.length > 0) {
          const firstPrice = yahoo.historical[0].value
          change = yahoo.currentPrice - firstPrice
          changePercent = firstPrice > 0 ? (change / firstPrice) * 100 : 0
        } else if (yahoo.previousClose && yahoo.previousClose > 0) {
          change = yahoo.currentPrice - yahoo.previousClose
          changePercent = (change / yahoo.previousClose) * 100
        }

        return NextResponse.json(
          {
            current: {
              price: yahoo.currentPrice,
              change,
              changePercent,
            },
            historical: yahoo.historical,
            period,
            timestamp: new Date().toISOString(),
            source: 'Yahoo Finance',
          },
          { headers: SP500_CACHE_HEADERS }
        )
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : String(error)
      rateLimited =
        message.includes('429') ||
        message.includes('Too Many Requests') ||
        message.includes('rate limit') ||
        message.includes('crumb')
    }

    const [fredData, historical] = await Promise.all([
      fetchSP500FromFRED(),
      fetchSP500HistoricalFromFRED(period),
    ])

    if (fredData) {
      let change = fredData.change
      let changePercent = fredData.changePercent
      if (historical.length > 0) {
        const firstPrice = historical[0].value
        change = fredData.price - firstPrice
        changePercent = firstPrice > 0 ? (change / firstPrice) * 100 : 0
      }

      return NextResponse.json(
        {
          current: {
            price: fredData.price,
            change,
            changePercent,
          },
          historical,
          period,
          timestamp: new Date().toISOString(),
          source: 'FRED',
        },
        { headers: SP500_CACHE_HEADERS }
      )
    }

    if (rateLimited) {
      return NextResponse.json(
        {
          error: 'Rate limit exceeded. Please try again later.',
          rateLimited: true,
        },
        { status: 429 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to fetch S&P 500 current price' },
      { status: 500 }
    )
  } catch (error) {
    console.error('Error fetching S&P 500 data:', error)
    return NextResponse.json(
      { error: 'Failed to fetch S&P 500 data' },
      { status: 500 }
    )
  }
}
