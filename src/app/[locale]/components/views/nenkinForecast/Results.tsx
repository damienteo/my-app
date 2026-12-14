'use client'

import React from 'react'
import { useTranslations } from 'next-intl'

import { surfaceCard } from '../../common/classes'
import {
  formatNenkinJpy,
  NENKIN_CONSTANTS,
  type NenkinResult,
} from '@/utils/nenkin/calculator'

interface ResultsProps {
  result: NenkinResult
  onSelectClaimingAge?: (age: number) => void
}

const labelClass = 'text-[11px] font-medium uppercase tracking-wider text-muted'

const Results: React.FunctionComponent<ResultsProps> = ({
  result,
  onSelectClaimingAge,
}) => {
  const t = useTranslations('NenkinForecastPage.results')

  const totalAnnual = result.adjusted.totalAnnual || 1
  const kokuminPct = result.isEligible
    ? (result.adjusted.kokuminAnnual / totalAnnual) * 100
    : 0
  const koseiPct = result.isEligible
    ? (result.adjusted.koseiAnnual / totalAnnual) * 100
    : 0

  const adjustmentLabel =
    result.adjustmentPct === 0
      ? t('standardRate')
      : result.adjustmentPct > 0
        ? `+${result.adjustmentPct}%`
        : `${result.adjustmentPct}%`

  return (
    <div className="space-y-6 text-left">
      {/* Eligibility Warning Banner if < 10 years */}
      {!result.isEligible && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-200">
          <p className="font-semibold">{t('ineligibleTitle')}</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/90">
            {t('ineligibleBody', {
              months: result.totalQualifyingMonths,
              short: result.monthsShortOfEligibility,
            })}
          </p>
        </div>
      )}

      {/* Card 1: Estimated Monthly & Annual Pension */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            {t('summaryTitle', { age: result.claimingAge })}
          </h2>
          <span className="rounded-full bg-raised px-2.5 py-1 font-mono text-xs text-muted">
            {adjustmentLabel}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-accent/10 p-4 ring-1 ring-accent/30">
            <p className={labelClass}>{t('netMonthlyPension')}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent-text sm:text-3xl">
              {formatNenkinJpy(result.netTakeHome.netMonthly)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('netDeductionNote', {
                gross: formatNenkinJpy(result.adjusted.totalMonthly),
                pct: result.netTakeHome.effectiveDeductionPct.toFixed(1),
              })}
            </p>
          </div>

          <div className="rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <p className={labelClass}>{t('annualGrossPension')}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {formatNenkinJpy(result.adjusted.totalAnnual)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('annualNetNote', {
                net: formatNenkinJpy(result.netTakeHome.netAnnual),
                years: (result.totalQualifyingMonths / 12).toFixed(1),
              })}
            </p>
          </div>
        </div>

        {/* Retirement Deductions Breakdown (Tokyo single retiree baseline) */}
        {result.isEligible && result.adjusted.totalAnnual > 0 && (
          <details className="mt-4 rounded-xl bg-canvas/70 px-3.5 py-2.5 text-xs ring-1 ring-raised">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-gray-200">
              <span>
                {t('deductionsSummary', {
                  monthly: formatNenkinJpy(
                    Math.round(result.netTakeHome.totalDeductionsAnnual / 12)
                  ),
                })}
              </span>
              <span className="font-mono text-muted" aria-hidden="true">
                ▾
              </span>
            </summary>
            <dl className="mt-2.5 space-y-1.5 border-t border-raised pt-2.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t('deductionNhi')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -
                  {formatNenkinJpy(
                    Math.round(result.netTakeHome.nationalHealthInsurance / 12)
                  )}
                  /mo
                </dd>
              </div>
              {result.netTakeHome.nursingCareInsurance > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t('deductionNursing')}</dt>
                  <dd className="font-mono tabular-nums text-ink">
                    -
                    {formatNenkinJpy(
                      Math.round(result.netTakeHome.nursingCareInsurance / 12)
                    )}
                    /mo
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t('deductionIncomeTax')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -
                  {formatNenkinJpy(
                    Math.round(result.netTakeHome.incomeTax / 12)
                  )}
                  /mo
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t('deductionResidentTax')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -
                  {formatNenkinJpy(
                    Math.round(result.netTakeHome.residentTax / 12)
                  )}
                  /mo
                </dd>
              </div>
              <p className="pt-1 text-[11px] leading-relaxed text-muted">
                {t('deductionFootnote')}
              </p>
            </dl>
          </details>
        )}

        {/* Visual Stacked Tier Bar */}
        {result.isEligible && result.adjusted.totalAnnual > 0 && (
          <div className="mt-5">
            <div
              className="flex h-3.5 w-full overflow-hidden rounded-full bg-raised"
              role="img"
              aria-label={t('barAriaLabel')}
            >
              <div
                className="bg-up"
                style={{ width: `${kokuminPct}%` }}
                title={`${t('tier1Short')}: ${kokuminPct.toFixed(1)}%`}
              />
              <div
                className="bg-accent"
                style={{ width: `${koseiPct}%` }}
                title={`${t('tier2Short')}: ${koseiPct.toFixed(1)}%`}
              />
            </div>

            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-up" />
                {t('tier1Short')} ({kokuminPct.toFixed(1)}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-accent" />
                {t('tier2Short')} ({koseiPct.toFixed(1)}%)
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Card 2: Tier 1 & Tier 2 Breakdown */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <h2 className="text-lg font-semibold text-ink">
          {t('breakdownTitle')}
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-raised text-[11px] uppercase tracking-wider text-muted">
                <th scope="col" className="py-2 pr-2 font-medium sm:pr-3">
                  {t('colTier')}
                </th>
                <th
                  scope="col"
                  className="py-2 pr-2 text-right font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colMonths')}
                </th>
                <th
                  scope="col"
                  className="py-2 text-right font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colMonthly')}
                </th>
                <th
                  scope="col"
                  className="hidden py-2 text-right font-medium whitespace-nowrap sm:table-cell"
                >
                  {t('colAnnual')}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-ink">
              <tr className="border-b border-raised/70">
                <th
                  scope="row"
                  className="py-2.5 pr-2 text-left font-sans font-medium text-gray-300 sm:pr-3"
                >
                  {t('tier1Name')}
                </th>
                <td className="py-2.5 pr-2 text-right whitespace-nowrap text-muted sm:pr-3">
                  {result.tier1PayableMonths} /{' '}
                  {NENKIN_CONSTANTS.kokuminMaxMonths}
                </td>
                <td className="py-2.5 text-right whitespace-nowrap sm:pr-3">
                  {formatNenkinJpy(result.adjusted.kokuminMonthly)}
                </td>
                <td className="hidden py-2.5 text-right whitespace-nowrap sm:table-cell">
                  {formatNenkinJpy(result.adjusted.kokuminAnnual)}
                </td>
              </tr>
              <tr className="border-b border-raised/70">
                <th
                  scope="row"
                  className="py-2.5 pr-2 text-left font-sans font-medium text-gray-300 sm:pr-3"
                >
                  {t('tier2Name')}
                </th>
                <td className="py-2.5 pr-2 text-right whitespace-nowrap text-muted sm:pr-3">
                  {result.totalKoseiMonths}
                </td>
                <td className="py-2.5 text-right whitespace-nowrap sm:pr-3">
                  {formatNenkinJpy(result.adjusted.koseiMonthly)}
                </td>
                <td className="hidden py-2.5 text-right whitespace-nowrap sm:table-cell">
                  {formatNenkinJpy(result.adjusted.koseiAnnual)}
                </td>
              </tr>
              <tr className="border-t-2 border-raised font-semibold">
                <th
                  scope="row"
                  className="py-2.5 pr-2 text-left font-sans text-ink sm:pr-3"
                >
                  {t('totalRow')}
                </th>
                <td className="py-2.5 pr-2 text-right whitespace-nowrap text-muted sm:pr-3">
                  —
                </td>
                <td className="py-2.5 text-right whitespace-nowrap text-accent-text sm:pr-3">
                  {formatNenkinJpy(result.adjusted.totalMonthly)}
                </td>
                <td className="hidden py-2.5 text-right whitespace-nowrap text-accent-text sm:table-cell">
                  {formatNenkinJpy(result.adjusted.totalAnnual)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl bg-canvas/70 p-3.5 text-xs ring-1 ring-raised sm:grid-cols-2">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{t('avgRemunerationLabel')}</dt>
            <dd className="font-mono font-medium text-ink">
              {formatNenkinJpy(result.avgStandardMonthlyRemuneration)}/mo
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{t('avgMonthlyContributionLabel')}</dt>
            <dd className="font-mono font-medium text-ink">
              {formatNenkinJpy(result.avgMonthlyContribution)}/mo
            </dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-raised/70 pt-2">
            <dt className="text-muted">{t('futureContributionsLabel')}</dt>
            <dd className="font-mono font-medium text-ink">
              {formatNenkinJpy(result.estimatedFutureContributions)}
            </dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-raised/70 pt-2">
            <dt className="text-muted">{t('breakEvenLabel')}</dt>
            <dd className="font-mono font-medium text-ink">
              {result.breakEvenAge !== null
                ? t('breakEvenAgeValue', {
                    age: Math.round(result.breakEvenAge),
                  })
                : '—'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Card 3: Claiming Age Comparison (60 / 65 / 70 / 75) */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <h2 className="text-lg font-semibold text-ink">{t('claimingTitle')}</h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {t('claimingSubtitle')}
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-raised text-[11px] uppercase tracking-wider text-muted">
                <th
                  scope="col"
                  className="py-2 pr-2 font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colStartAge')}
                </th>
                <th
                  scope="col"
                  className="py-2 pr-2 text-right font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colAdj')}
                </th>
                <th
                  scope="col"
                  className="py-2 pr-2 text-right font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colMonthly')}
                </th>
                <th
                  scope="col"
                  className="hidden py-2 pr-3 text-right font-medium whitespace-nowrap sm:table-cell"
                >
                  {t('colCum85')}
                </th>
                <th
                  scope="col"
                  className="py-2 text-right font-medium whitespace-nowrap"
                >
                  {t('colCum90')}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-ink">
              {result.claimingComparison.map((row) => {
                const isSelected = row.age === result.claimingAge
                return (
                  <tr
                    key={row.age}
                    onClick={() => onSelectClaimingAge?.(row.age)}
                    className={`border-b border-raised/70 transition ${
                      onSelectClaimingAge
                        ? 'cursor-pointer hover:bg-raised/40'
                        : ''
                    } ${isSelected ? 'bg-accent/10 font-semibold' : ''}`}
                  >
                    <th
                      scope="row"
                      className="py-2.5 pr-2 text-left font-sans whitespace-nowrap text-gray-200 sm:pr-3"
                    >
                      {onSelectClaimingAge ? (
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={(e) => {
                            e.stopPropagation()
                            onSelectClaimingAge(row.age)
                          }}
                          className="text-left focus:outline-none focus-visible:underline"
                        >
                          {t('ageYears', { age: row.age })}
                        </button>
                      ) : (
                        t('ageYears', { age: row.age })
                      )}
                    </th>
                    <td className="py-2.5 pr-2 text-right whitespace-nowrap text-muted sm:pr-3">
                      {row.adjustmentPct > 0
                        ? `+${row.adjustmentPct}%`
                        : `${row.adjustmentPct}%`}
                    </td>
                    <td className="py-2.5 pr-2 text-right whitespace-nowrap text-accent-text sm:pr-3">
                      {formatNenkinJpy(row.monthlyTotal)}
                    </td>
                    <td className="hidden py-2.5 pr-3 text-right whitespace-nowrap sm:table-cell">
                      {formatNenkinJpy(row.cumulativeAt85)}
                    </td>
                    <td className="py-2.5 text-right whitespace-nowrap">
                      {formatNenkinJpy(row.cumulativeAt90)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </section>
      {/* Card 4: Early Departure — Lump-Sum Withdrawal (脱退一時金) */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <p className={labelClass}>{t('lumpSumBadge')}</p>
        <h2 className="mt-1 text-lg font-semibold text-ink">
          {t('lumpSumTitle')}
        </h2>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {t('lumpSumSubtitle')}
        </p>

        <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl bg-canvas/70 p-3.5 text-xs ring-1 ring-raised sm:grid-cols-2">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{t('paidSoFarLabel')}</dt>
            <dd className="font-mono font-medium text-ink">
              {formatNenkinJpy(result.estimatedPastContributions)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">
              {t('totalPaidLabel', {
                years: (result.totalQualifyingMonths / 12).toFixed(1),
              })}
            </dt>
            <dd className="font-mono font-medium text-ink">
              {formatNenkinJpy(result.estimatedTotalContributions)}
            </dd>
          </div>
        </dl>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-raised text-[11px] uppercase tracking-wider text-muted">
                <th
                  scope="col"
                  className="py-2 pr-2 font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colLeaveAfter')}
                </th>
                <th
                  scope="col"
                  className="py-2 pr-2 text-right font-medium whitespace-nowrap sm:pr-3"
                >
                  {t('colPaidIn')}
                </th>
                <th
                  scope="col"
                  className="hidden py-2 pr-3 text-right font-medium whitespace-nowrap sm:table-cell"
                >
                  {t('colInitialPayout')}
                </th>
                <th
                  scope="col"
                  className="hidden py-2 pr-3 text-right font-medium whitespace-nowrap sm:table-cell"
                >
                  {t('colTaxReclaim')}
                </th>
                <th
                  scope="col"
                  className="py-2 text-right font-medium whitespace-nowrap"
                >
                  {t('colTotalRefund')}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-ink">
              {result.lumpSumMilestones.map((row) => (
                <tr
                  key={row.years}
                  className={`border-b border-raised/70 ${
                    row.isMaxCap ? 'bg-accent/10 font-semibold' : ''
                  }`}
                >
                  <th
                    scope="row"
                    className="py-2.5 pr-2 text-left font-sans whitespace-nowrap text-gray-200 sm:pr-3"
                  >
                    {row.isMaxCap
                      ? t('yearsCap', { years: row.years })
                      : t('yearsLabel', { years: row.years })}
                  </th>
                  <td className="py-2.5 pr-2 text-right whitespace-nowrap text-muted sm:pr-3">
                    {formatNenkinJpy(row.estimatedPaidIn)}
                  </td>
                  <td className="hidden py-2.5 pr-3 text-right whitespace-nowrap sm:table-cell">
                    {formatNenkinJpy(row.initialNetAmount)}
                  </td>
                  <td className="hidden py-2.5 pr-3 text-right whitespace-nowrap text-muted sm:table-cell">
                    {row.withholdingTax > 0
                      ? `+${formatNenkinJpy(row.withholdingTax)}`
                      : '¥0'}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap text-accent-text">
                    {formatNenkinJpy(row.grossAmount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-3 rounded-lg bg-canvas/70 px-3 py-2 text-xs leading-relaxed text-muted ring-1 ring-raised">
          {t('lumpSumNote')}
        </p>
      </section>
    </div>
  )
}

export default Results
