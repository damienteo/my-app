import { ImageResponse } from 'next/og'

export const alt = 'Iron Bastion — 16-Bit Grimdark Run-and-Gun Arcade'
export const size = {
  width: 1200,
  height: 630,
}
export const contentType = 'image/png'

const NOTO_SANS_JP_WOFF =
  'https://cdn.jsdelivr.net/fontsource/fonts/noto-sans-jp@5.2.8/japanese-700-normal.woff'

async function loadNotoSansJp(): Promise<ArrayBuffer | null> {
  try {
    const response = await fetch(NOTO_SANS_JP_WOFF)
    if (!response.ok) return null
    return response.arrayBuffer()
  } catch {
    return null
  }
}

export default async function IronBastionOpenGraphImage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const isJp = locale === 'jp'
  const noto = isJp ? await loadNotoSansJp() : null
  const useJp = isJp && Boolean(noto)

  const badge = useJp
    ? '16ビット横スクロール・アーケード'
    : '16-BIT GRIMDARK RUN-AND-GUN ARCADE'
  const title = useJp ? 'アイアン・バスティオン' : 'IRON BASTION'
  const subtitle = useJp
    ? '全6ミッション・装甲車両・巨大ボス戦・ボスラッシュ'
    : '6 Missions  •  Armored Vehicles  •  6 Boss Fights  •  Boss Rush'

  const missions = [
    'M1 SWARM',
    'M2 FORGE',
    'M3 VOIDSHIP',
    'M4 FOUNDRY',
    'M5 MIRE',
    'M6 BASTION',
  ]

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background:
          'linear-gradient(135deg, #0b090e 0%, #1c1218 52%, #2a1412 100%)',
        color: '#f8fafc',
        padding: '60px 72px',
        fontFamily: useJp ? 'Noto Sans JP' : 'sans-serif',
        position: 'relative',
      }}
    >
      {/* Top hazard accent bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
          }}
        >
          <div
            style={{
              display: 'flex',
              width: 16,
              height: 16,
              background: '#f59e0b',
            }}
          />
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.18em',
              color: '#fbbf24',
            }}
          >
            {badge}
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 22,
            color: '#94a3b8',
            letterSpacing: '0.08em',
          }}
        >
          PLAY IN BROWSER
        </div>
      </div>

      {/* Main Title Block */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 18,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: useJp ? 84 : 96,
            fontWeight: 800,
            lineHeight: 1.05,
            letterSpacing: useJp ? '0.02em' : '-0.03em',
            color: '#ffffff',
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 30,
            color: '#cbd5e1',
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            display: 'flex',
            gap: 12,
            marginTop: 12,
          }}
        >
          {missions.map((label) => (
            <div
              key={label}
              style={{
                display: 'flex',
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid rgba(251, 191, 36, 0.35)',
                background: 'rgba(15, 23, 42, 0.72)',
                color: '#fde68a',
                fontSize: 16,
                fontWeight: 700,
                letterSpacing: '0.08em',
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderTop: '2px solid rgba(251, 191, 36, 0.25)',
          paddingTop: 24,
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 24,
            color: '#94a3b8',
          }}
        >
          www.damienteo.com/{locale}/iron-bastion
        </div>
        <div
          style={{
            display: 'flex',
            padding: '8px 20px',
            borderRadius: 10,
            background: '#dc2626',
            color: '#ffffff',
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.1em',
          }}
        >
          DEPLOY →
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: noto
        ? [
            {
              name: 'Noto Sans JP',
              data: noto,
              style: 'normal',
              weight: 700,
            },
          ]
        : undefined,
    }
  )
}
