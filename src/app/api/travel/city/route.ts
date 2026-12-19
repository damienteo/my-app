import { NextRequest, NextResponse } from 'next/server'

import { getTravelCityMedia } from '../../../../lib/travel/queries'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const countryCode =
    searchParams.get('countryCode')?.trim().toUpperCase() ?? ''
  const city = searchParams.get('city')?.trim() ?? ''

  if (!countryCode || !city || countryCode.length > 4 || city.length > 100) {
    return NextResponse.json(
      { error: 'Valid countryCode and city query parameters are required.' },
      { status: 400 }
    )
  }

  const items = await getTravelCityMedia(countryCode, city)

  return NextResponse.json(
    { items },
    {
      status: 200,
      headers: {
        'Cache-Control':
          'public, max-age=300, s-maxage=86400, stale-while-revalidate=604800',
      },
    }
  )
}
