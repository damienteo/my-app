'use client'

import React, { useId } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type PricePoint = {
  date: string
  value: number
}

type PriceLineChartProps = {
  data: PricePoint[]
  formatDate: (date: string) => string
  formatValue: (value: number) => string
  domain: [number, number]
  stroke?: string
}

const PriceLineChart: React.FunctionComponent<PriceLineChartProps> = ({
  data,
  formatDate,
  formatValue,
  domain,
  stroke = 'var(--color-accent)',
}) => {
  const rawId = useId()
  const gradientId = `area-${rawId.replace(/:/g, '')}`

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data} margin={{ top: 4, right: 8, bottom: 0, left: 4 }}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.22} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-raised)" />
        <XAxis
          dataKey="date"
          tickFormatter={formatDate}
          stroke="var(--color-muted)"
          style={{ fontSize: '12px' }}
          angle={-45}
          textAnchor="end"
          height={80}
        />
        <YAxis
          width={84}
          stroke="var(--color-muted)"
          style={{ fontSize: '12px' }}
          tickFormatter={(value) => formatValue(value)}
          domain={domain}
        />
        <Tooltip
          formatter={(value) =>
            typeof value === 'number' ? formatValue(value) : 'N/A'
          }
          labelFormatter={(label) =>
            formatDate(typeof label === 'string' ? label : '')
          }
          contentStyle={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-raised)',
            borderRadius: '8px',
            color: 'var(--color-ink)',
          }}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={stroke}
          strokeWidth={2}
          fill={`url(#${gradientId})`}
          dot={false}
          isAnimationActive={false}
          activeDot={{ r: 4, strokeWidth: 0, fill: stroke }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export default React.memo(PriceLineChart)
