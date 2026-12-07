import { ImageResponse } from 'next/og'

export const size = {
  width: 64,
  height: 64,
}

export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0A0A0B',
        borderRadius: 14,
      }}
    >
      <svg
        width="58"
        height="58"
        viewBox="0 0 120 120"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Cat head + ears */}
        <path
          d="M36 36 L25 14 Q23 10 21 15 L17 42 C10 56 10 80 18 94 C26 106 42 110 60 110 C78 110 94 106 102 94 C110 80 110 56 103 42 L99 15 Q97 10 95 14 L84 36 C71 32 49 32 36 36 Z"
          fill="#b5aa9c"
          stroke="#1e1c1a"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        {/* Forehead stripes */}
        <path
          d="M50 35 L51 45 M60 33 L60 46 M70 35 L69 45"
          stroke="#5c5349"
          strokeWidth="5"
          strokeLinecap="round"
        />
        {/* Eyes */}
        <circle
          cx="40"
          cy="66"
          r="12"
          fill="#ffffff"
          stroke="#1e1c1a"
          strokeWidth="4"
        />
        <circle cx="40" cy="66" r="7.5" fill="#1e1c1a" />
        <circle
          cx="80"
          cy="66"
          r="12"
          fill="#ffffff"
          stroke="#1e1c1a"
          strokeWidth="4"
        />
        <circle cx="80" cy="66" r="7.5" fill="#1e1c1a" />
        {/* Nose & :3 mouth */}
        <path d="M56 75 Q60 73 64 75 L60 79 Z" fill="#1e1c1a" />
        <path
          d="M50 82 Q55 87 60 81 Q65 87 70 82"
          fill="none"
          stroke="#1e1c1a"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Short dark whiskers inside cheeks */}
        <line
          x1="28"
          y1="72"
          x2="18"
          y2="70"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <line
          x1="28"
          y1="80"
          x2="19"
          y2="82"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <line
          x1="92"
          y1="72"
          x2="102"
          y2="70"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <line
          x1="92"
          y1="80"
          x2="101"
          y2="82"
          stroke="#1e1c1a"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      </svg>
    </div>,
    {
      ...size,
    }
  )
}
