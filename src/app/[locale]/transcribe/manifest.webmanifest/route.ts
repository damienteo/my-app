import { NextResponse } from 'next/server'

export async function GET(
  _request: Request,
  context: { params: Promise<{ locale: string }> }
) {
  const { locale } = await context.params
  const safeLocale = locale === 'jp' ? 'jp' : 'en'
  const startUrl = `/${safeLocale}/transcribe`

  const manifest = {
    name: safeLocale === 'jp' ? '日本語ライブ練習' : 'Japanese Live Practice',
    short_name: safeLocale === 'jp' ? '日本語練習' : 'JP Practice',
    description:
      'Private live Japanese speech transcription, romaji, and English translation.',
    start_url: startUrl,
    scope: startUrl,
    display: 'standalone',
    background_color: '#0A0A0B',
    theme_color: '#0A0A0B',
    icons: [
      {
        src: '/apple-icon',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  }

  return NextResponse.json(manifest, {
    headers: {
      'content-type': 'application/manifest+json; charset=utf-8',
      'cache-control': 'public, max-age=3600',
    },
  })
}
