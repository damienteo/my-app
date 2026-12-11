'use client'

import React, { useState } from 'react'
import { useTranslations } from 'next-intl'
import { primaryPill, surfaceCard } from '../../common/classes'
import { formatJpy, type JapanTaxResult } from '@/utils/japanTax/calculator'

interface ResultsProps {
  result: JapanTaxResult
}

const labelClass = 'text-[11px] font-medium uppercase tracking-wider text-muted'

const Results: React.FunctionComponent<ResultsProps> = ({ result }) => {
  const t = useTranslations('JapanTaxPage.results')
  const [showTaxableDetail, setShowTaxableDetail] = useState(false)

  const gross = result.annualGrossSalary || 1
  const takeHomePct = (result.annualTakeHome / gross) * 100
  const socialPct = (result.socialInsurance.total / gross) * 100
  const incomeTaxPct = (result.incomeTaxTotal / gross) * 100
  const residentTaxPct = (result.residentTaxTotal / gross) * 100

  const breakdownRows = [
    {
      label: t('rows.health'),
      annual: result.socialInsurance.health,
    },
    ...(result.socialInsurance.nursingCare > 0
      ? [
          {
            label: t('rows.nursingCare'),
            annual: result.socialInsurance.nursingCare,
          },
        ]
      : []),
    {
      label: t('rows.pension'),
      annual: result.socialInsurance.pension,
    },
    {
      label: t('rows.employment'),
      annual: result.socialInsurance.employment,
    },
    {
      label: t('rows.incomeTax'),
      annual: result.incomeTaxTotal,
    },
    {
      label: t('rows.residentTax'),
      annual: result.residentTaxTotal,
    },
  ]

  return (
    <div className="space-y-6 text-left">
      {/* Card 1: Take-Home Pay Summary & Breakdown Bar */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-ink">
            {t('takeHomeTitle')}
          </h2>
          <span className="rounded-full bg-raised px-2.5 py-1 font-mono text-xs text-muted">
            {t('marginalBracket', {
              rate: Math.round(result.marginalIncomeTaxRate * 100),
            })}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <p className={labelClass}>{t('annualTakeHome')}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {formatJpy(result.annualTakeHome)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('ofGross', {
                pct: takeHomePct.toFixed(1),
                gross: formatJpy(result.annualGrossSalary),
              })}
            </p>
          </div>

          <div className="rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <p className={labelClass}>
              {result.annualBonus > 0
                ? t('monthlyBaseTakeHome')
                : t('monthlyTakeHome')}
            </p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {formatJpy(result.monthlyTakeHome)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('effectiveDeduction', {
                pct: result.effectiveDeductionRate.toFixed(1),
              })}
            </p>
          </div>
        </div>

        {result.annualBonus > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas/70 px-4 py-3 ring-1 ring-raised">
            <span className={labelClass}>{t('annualBonusTakeHome')}</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-ink">
              {formatJpy(result.annualBonusTakeHome)}{' '}
              <span className="font-normal text-muted">
                ({t('ofBonusGross', { gross: formatJpy(result.annualBonus) })})
              </span>
            </span>
          </div>
        )}

        {result.isFirstYearInJapan && (
          <p className="mt-3 rounded-lg bg-accent/10 px-3 py-2 text-xs text-accent-text ring-1 ring-accent/25">
            {t('firstYearBanner', {
              nextYear: formatJpy(result.projectedNextYearResidentTax),
            })}
          </p>
        )}

        {/* Visual Horizontal Stacked Bar */}
        <div className="mt-5">
          <div
            className="flex h-3.5 w-full overflow-hidden rounded-full bg-raised"
            role="img"
            aria-label={t('barAriaLabel')}
          >
            <div
              className="bg-up"
              style={{ width: `${takeHomePct}%` }}
              title={`${t('legend.takeHome')}: ${takeHomePct.toFixed(1)}%`}
            />
            <div
              className="bg-accent"
              style={{ width: `${socialPct}%` }}
              title={`${t('legend.social')}: ${socialPct.toFixed(1)}%`}
            />
            <div
              className="bg-amber-400"
              style={{ width: `${incomeTaxPct}%` }}
              title={`${t('legend.incomeTax')}: ${incomeTaxPct.toFixed(1)}%`}
            />
            <div
              className="bg-violet-400"
              style={{ width: `${residentTaxPct}%` }}
              title={`${t('legend.residentTax')}: ${residentTaxPct.toFixed(1)}%`}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-up" />
              {t('legend.takeHome')} ({takeHomePct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-accent" />
              {t('legend.social')} ({socialPct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
              {t('legend.incomeTax')} ({incomeTaxPct.toFixed(1)}%)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-violet-400" />
              {t('legend.residentTax')} ({residentTaxPct.toFixed(1)}%)
            </span>
          </div>
        </div>
      </section>

      {/* Card 2: Furusato Nozei Deduction Cap */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <p className={labelClass}>{t('furusatoBadge')}</p>
        <h2 className="mt-1 text-lg font-semibold text-ink">
          {t('furusatoTitle')}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">
          {t('furusatoSubtitle')}
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-accent/10 p-4 ring-1 ring-accent/30">
            <p className={labelClass}>{t('furusatoMaxCap')}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-accent-text sm:text-3xl">
              {formatJpy(result.furusatoNozei.maxCap)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {t('furusatoCreditNote', {
                credit: formatJpy(result.furusatoNozei.taxCredit),
                burden: formatJpy(result.furusatoNozei.selfBurden),
              })}
            </p>
          </div>

          <div className="rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <p className={labelClass}>{t('furusatoSafeTarget')}</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink sm:text-3xl">
              {formatJpy(result.furusatoNozei.safeTarget)}
            </p>
            <p className="mt-1 text-xs text-muted">{t('furusatoSafeHint')}</p>
          </div>
        </div>
      </section>

      {/* Card 3: Detailed Deductions Table + Taxable Income Toggle */}
      <section className={`${surfaceCard} p-5 text-gray-300 sm:p-6`}>
        <h2 className="text-lg font-semibold text-ink">
          {t('breakdownTitle')}
        </h2>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[18rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-raised text-[11px] uppercase tracking-wider text-muted">
                <th scope="col" className="py-2 pr-3 font-medium">
                  {t('colItem')}
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-medium">
                  {t('colAnnual')}
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  {t('colMonthly')}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-ink">
              {breakdownRows.map((row) => (
                <tr key={row.label} className="border-b border-raised/70">
                  <th
                    scope="row"
                    className="py-2.5 pr-3 text-left font-sans font-medium text-gray-300"
                  >
                    {row.label}
                  </th>
                  <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                    {formatJpy(row.annual)}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap text-muted">
                    {formatJpy(row.annual / 12)}
                  </td>
                </tr>
              ))}
              <tr className="border-t-2 border-raised font-semibold">
                <th
                  scope="row"
                  className="py-2.5 pr-3 text-left font-sans text-ink"
                >
                  {t('rows.totalDeductions')}
                </th>
                <td className="py-2.5 pr-3 text-right whitespace-nowrap text-down">
                  {formatJpy(result.totalDeductions)}
                </td>
                <td className="py-2.5 text-right whitespace-nowrap text-down">
                  {formatJpy(result.totalDeductions / 12)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-5 text-center">
          <button
            type="button"
            className={primaryPill}
            onClick={() => setShowTaxableDetail((open) => !open)}
          >
            {showTaxableDetail ? t('hideTaxableCalc') : t('showTaxableCalc')}
          </button>
        </div>

        {showTaxableDetail && (
          <div className="mt-5 rounded-xl bg-canvas/70 p-4 ring-1 ring-raised">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{t('calc.gross')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  {formatJpy(result.annualGrossSalary)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{t('calc.employmentDeduction')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -{formatJpy(result.employmentIncomeDeduction)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-raised pt-2">
                <dt className="font-medium text-gray-200">
                  {t('calc.employmentIncome')}
                </dt>
                <dd className="font-mono font-medium tabular-nums text-ink">
                  {formatJpy(result.employmentIncome)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{t('calc.socialDeduction')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -{formatJpy(result.socialInsurance.total)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-muted">{t('calc.personalNational')}</dt>
                <dd className="font-mono tabular-nums text-ink">
                  -
                  {formatJpy(
                    result.deductions.totalNational -
                      result.socialInsurance.total
                  )}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-t border-raised pt-2">
                <dt className="font-medium text-gray-200">
                  {t('calc.taxableNational')}
                </dt>
                <dd className="font-mono font-medium tabular-nums text-ink">
                  {formatJpy(result.taxableIncomeNational)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="font-medium text-gray-200">
                  {t('calc.taxableResident')}
                </dt>
                <dd className="font-mono font-medium tabular-nums text-ink">
                  {formatJpy(result.taxableIncomeResident)}
                </dd>
              </div>
            </dl>
          </div>
        )}
      </section>
    </div>
  )
}

export default Results
