'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  focusRing,
  periodPillOff,
  periodPillOn,
  surfaceCard,
} from '../../common/classes'
import type { SgLifeExpectancyResult } from '@/utils/sgLifeExpectancy/calculator'
import {
  SG_ELDERLY_INDICATORS,
  SG_LEADING_CAUSES_2025,
  SINGSTAT_HISTORY,
} from '@/utils/sgLifeExpectancy/singstatData'

interface ResultsProps {
  result: SgLifeExpectancyResult
}

const labelClass = 'text-[11px] font-medium uppercase tracking-wider text-muted'

const Results: React.FunctionComponent<ResultsProps> = ({ result }) => {
  const t = useTranslations('SgLifeExpectancyPage.results')
  const locale = useLocale()
  const [historyMode, setHistoryMode] = useState<'birth' | 'age65'>('birth')

  const isAdjusted =
    result.useLifestyleModifiers || result.includeLongevityTrend
  const active = isAdjusted ? result.adjusted : result.baseline

  const totalBarAge = Math.max(
    100,
    active.p25SurvivalAge,
    active.expectedTotalAge
  )
  const livedPct = Math.min(100, (result.currentAge / totalBarAge) * 100)
  const healthyRemPct = Math.max(
    0,
    ((active.healthyTotalAge - result.currentAge) / totalBarAge) * 100
  )
  const lateLifePct = Math.max(
    0,
    ((active.expectedTotalAge - active.healthyTotalAge) / totalBarAge) * 100
  )

  const milestone90 = result.milestones.find((m) => m.age === 90)
  const chance90 = milestone90
    ? Math.round(isAdjusted ? milestone90.adjustedPct : milestone90.baselinePct)
    : null

  return (
    <div className="space-y-6 text-left">
      {/* Card 1: Headline Lifespan Summary */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            {t('summaryTitle', { age: result.currentAge })}
          </h2>
          {isAdjusted ? (
            <span
              className={`rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${
                result.deltaYears > 0
                  ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                  : result.deltaYears < 0
                    ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                    : 'bg-canvas text-muted ring-1 ring-raised'
              }`}
            >
              {result.deltaYears > 0
                ? `+${result.deltaYears}`
                : result.deltaYears}{' '}
              {t('vsBaseline')}
            </span>
          ) : (
            <span className="rounded-full bg-canvas px-2.5 py-0.5 font-mono text-xs text-muted ring-1 ring-raised">
              {t('officialBadge', { year: result.dataYear })}
            </span>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-accent/10 p-4 ring-1 ring-accent/30">
            <p className={labelClass}>{t('expectedAgeLabel')}</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-accent-text">
              {t('ageValue', { age: active.expectedTotalAge.toFixed(1) })}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('remainingNote', {
                years: active.remainingYears.toFixed(1),
                median: active.medianAge.toFixed(1),
              })}
            </p>
          </div>

          <div className="rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <p className={labelClass}>{t('healthyYearsLabel')}</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-ink">
              {t('ageValue', { age: active.healthyTotalAge.toFixed(1) })}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('lateLifeNote', {
                years: active.lateLifeCareYears.toFixed(1),
              })}
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted/90">
              {t('haleExplainer')}
            </p>
          </div>
        </div>

        {/* Stacked Life Progress Bar */}
        <div className="mt-5">
          <div
            role="img"
            aria-label={t('barAriaLabel')}
            className="flex h-3 w-full overflow-hidden rounded-full bg-canvas ring-1 ring-raised"
          >
            {livedPct > 0 && (
              <div
                style={{ width: `${livedPct}%` }}
                className="bg-slate-500/80"
                title={t('barLived', { age: result.currentAge })}
              />
            )}
            {healthyRemPct > 0 && (
              <div
                style={{ width: `${healthyRemPct}%` }}
                className="bg-emerald-500/85"
                title={t('barHealthy', {
                  age: active.healthyTotalAge.toFixed(1),
                })}
              />
            )}
            {lateLifePct > 0 && (
              <div
                style={{ width: `${lateLifePct}%` }}
                className="bg-blue-500/85"
                title={t('barLateLife', {
                  years: active.lateLifeCareYears.toFixed(1),
                })}
              />
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-slate-500" />
              {t('legendLived', { age: result.currentAge })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {t('legendHealthy', { age: active.healthyTotalAge.toFixed(1) })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-500" />
              {t('legendLateLife', {
                years: active.lateLifeCareYears.toFixed(1),
              })}
            </span>
          </div>
        </div>

        {/* Quartile planning strip */}
        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl bg-canvas/70 p-3.5 text-xs ring-1 ring-raised sm:grid-cols-3">
          <div className="flex justify-between gap-2 sm:block">
            <dt className="text-muted">{t('p75Label')}</dt>
            <dd className="font-mono font-medium text-ink sm:mt-0.5">
              {t('ageValue', { age: active.p75SurvivalAge.toFixed(1) })}
            </dd>
          </div>
          <div className="flex justify-between gap-2 sm:block">
            <dt className="text-muted">{t('medianLabel')}</dt>
            <dd className="font-mono font-medium text-ink sm:mt-0.5">
              {t('ageValue', { age: active.medianAge.toFixed(1) })}
            </dd>
          </div>
          <div className="flex justify-between gap-2 sm:block">
            <dt className="text-muted">{t('p25Label')}</dt>
            <dd className="font-mono font-semibold text-accent-text sm:mt-0.5">
              {t('ageValue', { age: active.p25SurvivalAge.toFixed(1) })}
            </dd>
          </div>
        </dl>
      </section>

      {/* Card 2: Survival Probability Curve */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {t('survivalChartTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {t('survivalChartSubtitle')}
            </p>
          </div>
        </div>

        <div className="mt-4 h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={result.survivalCurve}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <defs>
                <linearGradient id="sgSurvivalFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis
                dataKey="age"
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#374151' }}
              />
              <YAxis
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#374151' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1222',
                  borderColor: '#374151',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                labelFormatter={(age) => t('ageValue', { age: String(age) })}
                formatter={(value, name) => [
                  `${Number(value).toFixed(1)}%`,
                  name === 'adjustedPct'
                    ? t('legendAdjustedCurve')
                    : t('legendBaselineCurve'),
                ]}
              />
              {result.currentAge < 65 && (
                <ReferenceLine
                  x={65}
                  stroke="#64748b"
                  strokeDasharray="4 4"
                  label={{
                    value: 'CPF 65',
                    position: 'insideTopRight',
                    fill: '#94a3b8',
                    fontSize: 10,
                  }}
                />
              )}
              <ReferenceLine
                x={Math.round(active.medianAge)}
                stroke="#10b981"
                strokeDasharray="4 4"
                label={{
                  value: '50%',
                  position: 'insideTopRight',
                  fill: '#34d399',
                  fontSize: 10,
                }}
              />
              {isAdjusted && (
                <Area
                  type="monotone"
                  dataKey="baselinePct"
                  stroke="#94a3b8"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  fill="none"
                  isAnimationActive={false}
                />
              )}
              <Area
                type="monotone"
                dataKey={isAdjusted ? 'adjustedPct' : 'baselinePct'}
                stroke="#3b82f6"
                strokeWidth={2.2}
                fill="url(#sgSurvivalFill)"
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-blue-500" />
            {isAdjusted ? t('legendAdjustedCurve') : t('legendBaselineCurve')}
          </span>
          {isAdjusted && (
            <span className="inline-flex items-center gap-1.5">
              <span className="h-0.5 w-4 border-t border-dashed border-slate-400" />
              {t('legendBaselineCurve')}
            </span>
          )}
        </div>
      </section>

      {/* Card 3: Milestone Survival Grid + CPF LIFE Tie-In */}
      {result.milestones.length > 0 && (
        <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
          <h2 className="text-lg font-semibold text-ink">
            {t('milestonesTitle')}
          </h2>
          <p className="mt-0.5 text-xs text-muted">{t('milestonesSubtitle')}</p>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {result.milestones.map((m) => {
              const pct = isAdjusted ? m.adjustedPct : m.baselinePct
              return (
                <div
                  key={m.age}
                  className="rounded-xl bg-canvas/70 p-3 ring-1 ring-raised"
                >
                  <p className="text-xs text-muted">
                    {t('reachAge', { age: m.age })}
                  </p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink">
                    {pct.toFixed(0)}%
                  </p>
                  {isAdjusted && (
                    <p className="mt-0.5 font-mono text-[10px] text-muted">
                      {t('baselineSmall', { pct: m.baselinePct.toFixed(0) })}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          {chance90 !== null && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-accent/10 px-4 py-3 text-xs ring-1 ring-accent/30">
              <span className="text-gray-200">
                {t('cpfTieInText', { pct: chance90 })}
              </span>
              <Link
                href={`/${locale}/cpf-forecast`}
                className={`font-semibold text-accent-text underline-offset-2 hover:underline ${focusRing}`}
              >
                {t('cpfTieInLink')}
              </Link>
            </div>
          )}
        </section>
      )}

      {/* Card 4: Singapore Historical Life Expectancy Trend (1957–2025) */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {t('historyTitle')}
            </h2>
            <p className="mt-0.5 text-xs text-muted">{t('historySubtitle')}</p>
          </div>
          <div className="flex gap-1.5">
            {(['birth', 'age65'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={historyMode === mode}
                onClick={() => setHistoryMode(mode)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                  historyMode === mode ? periodPillOn : periodPillOff
                } ${focusRing}`}
              >
                {mode === 'birth' ? t('historyAtBirth') : t('historyAt65')}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 h-60 w-full sm:h-64">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={[...SINGSTAT_HISTORY]}
              margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
              <XAxis
                dataKey="year"
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#374151' }}
              />
              <YAxis
                domain={historyMode === 'birth' ? [55, 90] : [5, 26]}
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#374151' }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0b1222',
                  borderColor: '#374151',
                  borderRadius: '0.5rem',
                  fontSize: '12px',
                }}
                formatter={(value, name) => {
                  const label =
                    name === 'femaleBirth' || name === 'female65'
                      ? t('seriesFemale')
                      : name === 'maleBirth' || name === 'male65'
                        ? t('seriesMale')
                        : t('seriesOverall')
                  return [`${Number(value).toFixed(1)} yrs`, label]
                }}
              />
              <Line
                type="monotone"
                dataKey={historyMode === 'birth' ? 'femaleBirth' : 'female65'}
                stroke="#f472b6"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={historyMode === 'birth' ? 'totalBirth' : 'total65'}
                stroke="#94a3b8"
                strokeWidth={1.5}
                strokeDasharray="4 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey={historyMode === 'birth' ? 'maleBirth' : 'male65'}
                stroke="#60a5fa"
                strokeWidth={2}
                dot={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-pink-400" />
            {t('seriesFemale')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 bg-blue-400" />
            {t('seriesMale')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 border-t border-dashed border-slate-400" />
            {t('seriesOverall')}
          </span>
        </div>
      </section>

      {/* Card 5: Leading Causes of Death in Singapore (2025) */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <h2 className="text-lg font-semibold text-ink">{t('causesTitle')}</h2>
        <p className="mt-0.5 text-xs text-muted">{t('causesSubtitle')}</p>

        <div className="mt-4 space-y-2.5">
          {SG_LEADING_CAUSES_2025.map((item) => (
            <div key={item.id}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                <span className="font-medium text-gray-200">
                  {t(`cause_${item.id}`)}
                </span>
                <span className="font-mono tabular-nums text-muted">
                  {item.pct.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-canvas ring-1 ring-raised/70">
                <div
                  style={{ width: `${Math.min(100, (item.pct / 30) * 100)}%` }}
                  className={`h-full rounded-full ${
                    item.id === 'other' ? 'bg-slate-500/70' : 'bg-blue-500/80'
                  }`}
                />
              </div>
            </div>
          ))}
        </div>

        <p className="mt-3.5 rounded-lg bg-canvas/70 px-3 py-2 text-xs leading-relaxed text-muted ring-1 ring-raised">
          {t('causesNote')}
        </p>
      </section>

      {/* Card 6: Singapore Ageing Snapshot (SingStat M810611) */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <h2 className="text-lg font-semibold text-ink">{t('ageingTitle')}</h2>
        <p className="mt-0.5 text-xs text-muted">{t('ageingSubtitle')}</p>

        <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-canvas/70 p-3.5 ring-1 ring-raised">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">
              {t('ageingShareLabel')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent-text">
              {SG_ELDERLY_INDICATORS.elderlySharePct2026}%
            </dd>
            <p className="mt-0.5 text-[11px] text-muted">
              {t('ageingShareSub', {
                y65: SG_ELDERLY_INDICATORS.age65to74Pct2026,
                y75: SG_ELDERLY_INDICATORS.age75PlusPct2026,
              })}
            </p>
          </div>
          <div className="rounded-xl bg-canvas/70 p-3.5 ring-1 ring-raised">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">
              {t('ageingWorkLabel')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {SG_ELDERLY_INDICATORS.labourForcePct2025}%
            </dd>
            <p className="mt-0.5 text-[11px] text-muted">
              {t('ageingWorkSub')}
            </p>
          </div>
          <div className="rounded-xl bg-canvas/70 p-3.5 ring-1 ring-raised">
            <dt className="text-[11px] font-medium uppercase tracking-wider text-muted">
              {t('ageingAloneLabel')}
            </dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              {SG_ELDERLY_INDICATORS.livingAloneCount2025.toLocaleString(
                'en-US'
              )}
            </dd>
            <p className="mt-0.5 text-[11px] text-muted">
              {t('ageingAloneSub')}
            </p>
          </div>
        </dl>

        <p className="mt-3.5 rounded-lg bg-canvas/70 px-3 py-2 text-xs leading-relaxed text-muted ring-1 ring-raised">
          {t('ageingNote')}
        </p>
      </section>
    </div>
  )
}

export default Results
