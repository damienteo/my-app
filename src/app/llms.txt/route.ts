import { NextResponse } from 'next/server'
import { SITE_URL } from '@/src/lib/seo'

export const revalidate = 86400

const LLMS_TXT = `# Damien Teo

> A personal corner of the web where I experiment, build small tools, and document parts of my life.

## Key Pages
- [Home (EN)](${SITE_URL}/en): Introduction and overview.
- [Home (JP)](${SITE_URL}/jp): 日本語トップページ。
- [Portfolio](${SITE_URL}/en/portfolio): Selected software & Web3 engineering projects (Live Transcriber, Mashiko Pottery, Payments Agreement, Thunderdome, Budget Planner, Fireman).
- [CPF Forecast](${SITE_URL}/en/cpf-forecast): Singapore CPF account compounding calculator (OA/SA/MA/RA through age 65, stacked balance chart, and CPF LIFE monthly payout estimator).
- [Japan Tax & Furusato Nozei](${SITE_URL}/en/japan-tax): Japan take-home pay calculator (Tokyo Kyokai Kenpo or custom health union rate, NTA income tax brackets, resident tax, base vs. bonus split, first-year toggle, and statutory Furusato Nozei deduction cap).
- [Daily Checks](${SITE_URL}/en/daily-checks): Personal Tokyo morning briefing (Shinjuku weather + 12h rain alert, SGD/USD/JPY forex targets, S&P 500, Gold, Bitcoin).
- [Blog](${SITE_URL}/en/blog): Notes and stories from daily life.
- [RSS Feed](${SITE_URL}/rss.xml): RSS 2.0 feed of published blog posts.

## Tech Stack
- Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS 4, next-intl (EN/JP)
- Supabase (Postgres, Auth with TOTP MFA aal2, Storage)
- On-device Silero VAD WASM + Gemini structured multimodal transcription
`

export async function GET() {
  return new NextResponse(LLMS_TXT, {
    headers: {
      'content-type': 'text/plain; charset=utf-8',
      'cache-control': 'public, s-maxage=86400, stale-while-revalidate=604800',
    },
  })
}
