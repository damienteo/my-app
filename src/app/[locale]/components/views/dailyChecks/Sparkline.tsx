import React from 'react'
import type { ChartPoint } from './priceSeries'

type SparklineProps = {
  data: readonly ChartPoint[]
  stroke: string
  width?: number
  height?: number
  className?: string
}

/** Lightweight inline SVG sparkline for compact asset and forex cards. */
const Sparkline: React.FC<SparklineProps> = ({
  data,
  stroke,
  width = 112,
  height = 36,
  className = 'h-9 w-full',
}) => {
  if (data.length < 2) return null

  let min = data[0].value
  let max = data[0].value
  for (const point of data) {
    if (point.value < min) min = point.value
    if (point.value > max) max = point.value
  }

  const range = max - min || 1
  const pad = 3
  const path = data
    .map((point, index) => {
      const x = (index / (data.length - 1)) * width
      const y =
        height - pad - ((point.value - min) / range) * (height - pad * 2)
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible ${className}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path
        d={path}
        fill="none"
        stroke={stroke}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export default React.memo(Sparkline)
