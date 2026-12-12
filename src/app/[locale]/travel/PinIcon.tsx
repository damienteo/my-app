import React from 'react'

import type { TravelPinCategory } from '../../../lib/travel/types'

interface PinIconProps {
  category: TravelPinCategory
  size?: number
  selected?: boolean
  className?: string
}

export const PIN_CATEGORY_GLOW: Record<TravelPinCategory, string> = {
  mountain: 'bg-teal-400/60',
  lake: 'bg-cyan-400/65',
  temple: 'bg-red-500/65',
  museum: 'bg-amber-400/65',
  city: 'bg-[#1761FF]/65',
  nature: 'bg-emerald-400/60',
}

export const PIN_CATEGORY_BORDER: Record<TravelPinCategory, string> = {
  mountain: 'border-teal-300/90',
  lake: 'border-cyan-300/95',
  temple: 'border-red-400/90',
  museum: 'border-amber-300/90',
  city: 'border-blue-400/90',
  nature: 'border-emerald-300/90',
}

/**
 * Crisp 16-bit RPG pixel-art overworld icons (12x12 grid, crispEdges).
 */
const PinIcon: React.FunctionComponent<PinIconProps> = ({
  category,
  size = 18,
  selected = false,
  className,
}) => {
  const outline = selected ? '#fef08a' : '#0b1222'

  switch (category) {
    case 'mountain':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark pixel outline */}
          <path
            d="M5 1h2v1h1v2h1v2h1v2h1v3H1V8h1V6h1V4h1V2h1V1z"
            fill={outline}
          />
          {/* Alpine body */}
          <path d="M5 2h2v2h1v2h1v2h1v2H2V8h1V6h1V4h1V2z" fill="#0d9488" />
          {/* Shaded right slope */}
          <path d="M6 2h1v2h1v2h1v2h1v2H6V2z" fill="#115e59" />
          {/* Snow cap */}
          <path d="M5 2h2v1h1v2H7V4H5v1H4V3h1V2z" fill="#f8fafc" />
        </svg>
      )

    case 'lake':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark pixel teardrop outline */}
          <path
            d="M5 0h2v2h1v1h1v2h1v3H9v2H8v1H4v-1H3V8H2V5h1V3h1V2h1V0z"
            fill={outline}
          />
          {/* Sky-blue water droplet body */}
          <path
            d="M5 1h2v2h1v2h1v3H8v2H4V8H3V5h1V3h1V1z"
            fill="#38bdf8"
          />
          {/* Deeper lake-blue right/bottom shading */}
          <path d="M6 3h1v2h2v3H8v2H5V9h2V7h1V5H6V3z" fill="#0284c7" />
          {/* Glossy highlight pixels */}
          <rect x="4" y="5" width="1" height="2" fill="#e0f2fe" />
          <rect x="5" y="7" width="1" height="1" fill="#bae6fd" />
        </svg>
      )

    case 'temple':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark outline */}
          <path d="M0 1h12v3h-1v1h-1v6H8V6H4v5H2V5H1V4H0V1z" fill={outline} />
          {/* Top kasagi lintel */}
          <rect x="1" y="2" width="10" height="1" fill="#ef4444" />
          <rect x="1" y="1" width="1" height="1" fill="#f87171" />
          <rect x="10" y="1" width="1" height="1" fill="#f87171" />
          {/* Secondary nuki beam */}
          <rect x="2" y="4" width="8" height="1" fill="#dc2626" />
          {/* Pillars */}
          <rect x="3" y="3" width="1" height="7" fill="#ef4444" />
          <rect x="8" y="3" width="1" height="7" fill="#ef4444" />
          {/* Center tablet */}
          <rect x="5" y="3" width="2" height="2" fill="#fbbf24" />
        </svg>
      )

    case 'museum':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark outline */}
          <path
            d="M5 1h2v1h2v1h2v2h-1v4h1v2H1V9h1V5H1V3h2V2h2V1z"
            fill={outline}
          />
          {/* Pediment roof */}
          <path d="M5 2h2v1h2v1H3V3h2V2z" fill="#f59e0b" />
          <rect x="2" y="4" width="8" height="1" fill="#fde68a" />
          {/* Classical columns */}
          <rect x="3" y="5" width="1" height="4" fill="#fef3c7" />
          <rect x="5" y="5" width="2" height="4" fill="#fde68a" />
          <rect x="8" y="5" width="1" height="4" fill="#fef3c7" />
          {/* Base steps */}
          <rect x="2" y="9" width="8" height="1" fill="#d97706" />
        </svg>
      )

    case 'nature':
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark outline */}
          <path
            d="M5 1h2v1h1v2h1v2h1v3H7v2H5V9H2V6h1V4h1V2h1V1z"
            fill={outline}
          />
          {/* Pine canopy */}
          <rect x="5" y="2" width="2" height="2" fill="#4ade80" />
          <rect x="4" y="4" width="4" height="2" fill="#22c55e" />
          <rect x="3" y="6" width="6" height="2" fill="#16a34a" />
          {/* Highlight pixels */}
          <rect x="5" y="2" width="1" height="1" fill="#bbf7d0" />
          <rect x="4" y="4" width="1" height="1" fill="#86efac" />
          {/* Trunk */}
          <rect x="5" y="8" width="2" height="2" fill="#92400e" />
        </svg>
      )

    case 'city':
    default:
      return (
        <svg
          width={size}
          height={size}
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          aria-hidden="true"
          className={className}
        >
          {/* Dark outline */}
          <path d="M1 3h4V1h5v4h1v6H1V3z" fill={outline} />
          {/* Left building */}
          <rect x="2" y="4" width="3" height="6" fill="#3b82f6" />
          {/* Right taller tower */}
          <rect x="6" y="2" width="3" height="8" fill="#1761FF" />
          {/* Side annex */}
          <rect x="9" y="6" width="1" height="4" fill="#60a5fa" />
          {/* Lit windows */}
          <rect x="3" y="5" width="1" height="1" fill="#e0f2fe" />
          <rect x="3" y="7" width="1" height="1" fill="#e0f2fe" />
          <rect x="7" y="3" width="1" height="1" fill="#fef08a" />
          <rect x="7" y="5" width="1" height="1" fill="#e0f2fe" />
          <rect x="7" y="7" width="1" height="1" fill="#e0f2fe" />
        </svg>
      )
  }
}

export default PinIcon
