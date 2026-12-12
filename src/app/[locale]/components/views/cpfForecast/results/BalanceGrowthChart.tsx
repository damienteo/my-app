'use client'

import React, { useMemo } from 'react'
import { useTranslations } from 'next-intl'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  buildYearlyBalanceSeries,
  formatCompactSgd,
} from '../../../../../../../utils/cpf/balanceSeries'
import type { Entry } from '../../../../../../../utils/cpf/types'
import { formatCurrency } from '../../../../../../../utils/utils'
import { surfaceCard } from '../../../common/classes'

interface BalanceGrowthChartProps {
  history: Entry[]
  historyAfterWithdrawalAge: Entry[]
  cohortYear: number
}

const ACCOUNTS = [
  { key: 'ordinaryAccount', color: '#3b82f6' },
  { key: 'specialAccount', color: '#10b981' },
  { key: 'mediSaveAccount', color: '#f59e0b' },
  { key: 'retirementAccount', color: '#8b5cf6' },
] as const

const BalanceGrowthChart: React.FunctionComponent<BalanceGrowthChartProps> = ({
  history,
  historyAfterWithdrawalAge,
  cohortYear,
}) => {
  const t = useTranslations('CPFForecastPage.results.chart')

  const data = useMemo(
    () => buildYearlyBalanceSeries(history, historyAfterWithdrawalAge),
    [history, historyAfterWithdrawalAge]
  )

  if (data.length < 2) {
    return null
  }

  const age55Year = String(cohortYear)
  const age65Year = String(cohortYear + 10)
  const hasAge55Marker = data.some((point) => point.year === age55Year)
  const hasAge65Marker = data.some((point) => point.year === age65Year)

  return (
    <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-ink sm:text-xl">
            {t('title')}
          </h2>
          <p className="mt-0.5 text-xs text-muted">{t('subtitle')}</p>
        </div>
      </div>

      <div className="h-[300px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 20, right: 32, left: 4, bottom: 4 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="var(--color-raised)" />
            <XAxis
              dataKey="year"
              stroke="var(--color-muted)"
              style={{ fontSize: '12px' }}
              minTickGap={24}
            />
            <YAxis
              stroke="var(--color-muted)"
              style={{ fontSize: '12px' }}
              tickFormatter={(value) =>
                typeof value === 'number' ? formatCompactSgd(value) : ''
              }
              width={56}
            />
            <Tooltip
              formatter={(value, name) => [
                typeof value === 'number' ? formatCurrency(value) : '—',
                t(`accounts.${String(name)}`),
              ]}
              labelFormatter={(label) =>
                t('yearLabel', { year: String(label) })
              }
              contentStyle={{
                backgroundColor: 'var(--color-surface)',
                border: '1px solid var(--color-raised)',
                borderRadius: '10px',
                color: 'var(--color-ink)',
                fontSize: '12px',
              }}
            />
            <Legend
              formatter={(value) => t(`accounts.${String(value)}`)}
              wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
            />
            {hasAge55Marker ? (
              <ReferenceLine
                x={age55Year}
                stroke="var(--color-muted)"
                strokeDasharray="4 4"
                label={{
                  value: t('age55'),
                  position: 'top',
                  fill: 'var(--color-muted)',
                  fontSize: 11,
                }}
              />
            ) : null}
            {hasAge65Marker ? (
              <ReferenceLine
                x={age65Year}
                stroke="var(--color-muted)"
                strokeDasharray="4 4"
                label={{
                  value: t('age65'),
                  position: 'top',
                  fill: 'var(--color-muted)',
                  fontSize: 11,
                }}
              />
            ) : null}
            {ACCOUNTS.map(({ key, color }) => (
              <Area
                key={key}
                type="monotone"
                dataKey={key}
                stackId="cpf"
                stroke={color}
                fill={color}
                fillOpacity={0.32}
                strokeWidth={1.75}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  )
}

export default React.memo(BalanceGrowthChart)
