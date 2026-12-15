'use client'

import React, { useMemo, useState } from 'react'
import Link from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { ExternalLink, InfoPopup, Paragraph } from '../../../common'
import { focusRing, periodPillOff, periodPillOn } from '../../../common/classes'

import {
  type CpfLifePlan,
  type CpfLifeStartAge,
  estimateCpfLifePayout,
} from '../../../../../../../utils/cpf/cpfLife'
import { FutureValues } from '../../../../../../../utils/cpf/types'
import {
  getYearsAndMonths,
  formatCurrency,
} from '../../../../../../../utils/utils'
import { payoutAge } from '../../../../../../../constants'

interface PayoutAgeInfoProps {
  futureValues: FutureValues
}

const PLANS: ReadonlyArray<CpfLifePlan> = ['standard', 'escalating', 'basic']
const START_AGES: ReadonlyArray<CpfLifeStartAge> = [65, 66, 67, 68, 69, 70]

const formatWholeSgd = (amount: number) =>
  formatCurrency(amount).replace(/\.00$/, '')

const PayoutAgeInfo: React.FunctionComponent<PayoutAgeInfoProps> = (props) => {
  const t = useTranslations('CPFForecastPage.results.payoutAge')
  const locale = useLocale()
  const compactTime = locale === 'jp'
  const { futureValues } = props
  const { comparisonValues } = futureValues

  const [plan, setPlan] = useState<CpfLifePlan>('standard')
  const [startAge, setStartAge] = useState<CpfLifeStartAge>(65)

  const yearsToAge65 = Math.max(
    0,
    (futureValues.monthsTillWithdrawal + 120) / 12
  )
  const lifeEstimate = useMemo(
    () =>
      estimateCpfLifePayout({
        raAt65: futureValues.retirementAccount,
        plan,
        startAge,
        yearsToAge65,
      }),
    [futureValues.retirementAccount, plan, startAge, yearsToAge65]
  )
  const payoutYear = futureValues.cohortYear + 10 + (startAge - 65)

  const comparisonSum = comparisonValues
    ? comparisonValues.ordinaryAccount +
      comparisonValues.specialAccount +
      comparisonValues.retirementAccount -
      (futureValues.ordinaryAccount +
        futureValues.specialAccount +
        futureValues.retirementAccount)
    : 0

  return (
    <>
      <Paragraph className="my-6 text-gray-300">
        {t('inTime', {
          time: getYearsAndMonths(
            futureValues.monthsTillWithdrawal + 120,
            (key: string) => t(`time.${key}`),
            compactTime
          ),
          age: payoutAge,
          ordinaryAmount: formatCurrency(futureValues.ordinaryAccount),
          specialAmount: formatCurrency(futureValues.specialAccount),
          retirementAmount: formatCurrency(futureValues.retirementAccount),
          mediSaveAmount: formatCurrency(futureValues.mediSaveAccount),
        })}
        <InfoPopup title={t('title')}>
          <Paragraph className="text-sm my-6 text-gray-300">
            {t('retirementAccountText')}{' '}
            <ExternalLink
              url="https://www.cpf.gov.sg/member/retirement-income/milestones/reaching-age-55"
              label={t('retirementAccount')}
            />
            . {t('payouts')}{' '}
            <ExternalLink
              url="https://www.cpf.gov.sg/member/retirement-income/monthly-payouts/cpf-life"
              label={t('monthlyPayouts')}
            />{' '}
            {t('fromAge65')}
          </Paragraph>
          <Paragraph className="text-sm my-6 text-gray-300">
            {t('frsAssumption')}{' '}
            <ExternalLink
              url="https://www.cpf.gov.sg/members/FAQ/schemes/retirement/retirement-sum-scheme/FAQDetails?category=Retirement&group=Retirement+Sum+Scheme&ajfaqid=2190584&folderid=18088"
              label={t('historicalTrends')}
            />
            {t('frsNote')}
          </Paragraph>
        </InfoPopup>
      </Paragraph>
      {comparisonValues && (
        <Paragraph className="my-6 text-gray-300">
          {t('comparison.withoutHousing')}{' '}
          <span className="bg-gray-700 text-blue-200 px-1 rounded">
            {formatCurrency(comparisonValues.ordinaryAccount)}
          </span>{' '}
          {t('comparison.inOrdinaryAccount')}{' '}
          <span className="bg-gray-700 text-blue-200 px-1 rounded">
            {formatCurrency(comparisonValues.specialAccount)}
          </span>{' '}
          {t('comparison.inSpecialAccount')}{' '}
          <span className="bg-gray-700 text-blue-200 px-1 rounded">
            {formatCurrency(comparisonValues.retirementAccount)}
          </span>{' '}
          {t('comparison.inRetirementAccount')}{' '}
          <span className="bg-gray-700 text-blue-200 px-1 rounded">
            {formatCurrency(Math.abs(comparisonSum))}
          </span>{' '}
          {comparisonSum >= 0 ? t('comparison.more') : t('comparison.less')}{' '}
          {t('comparison.thanSum')}
        </Paragraph>
      )}

      <div className="my-6 rounded-2xl border border-raised bg-canvas/70 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted">
              {t('life.eyebrow')}
            </p>
            <h3 className="mt-0.5 text-base font-semibold text-ink sm:text-lg">
              {t('life.title')}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label={t('life.planLabel')}
              className="inline-flex rounded-full bg-surface p-0.5 ring-1 ring-raised"
            >
              {PLANS.map((option) => {
                const selected = plan === option
                return (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPlan(option)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                      selected ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    {t(`life.plans.${option}`)}
                  </button>
                )
              })}
            </div>

            <div
              role="group"
              aria-label={t('life.startAgeLabel')}
              className="inline-flex items-center rounded-full bg-surface p-0.5 ring-1 ring-raised"
            >
              <span className="px-2 text-[11px] text-muted">
                {t('life.startAgeLabel')}
              </span>
              {START_AGES.map((ageOption) => {
                const selected = startAge === ageOption
                return (
                  <button
                    key={ageOption}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setStartAge(ageOption)}
                    className={`rounded-full px-2 py-1 font-mono text-xs font-medium transition ${
                      selected ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    {ageOption}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        {lifeEstimate.belowAutoEnrolThreshold ? (
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {t('life.belowThreshold', {
              amount: formatWholeSgd(futureValues.retirementAccount),
            })}
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            <p className="font-mono text-2xl font-bold tabular-nums text-ink sm:text-3xl">
              {t('life.rangePerMonth', {
                low: formatWholeSgd(lifeEstimate.nominal.low),
                high: formatWholeSgd(lifeEstimate.nominal.high),
              })}
            </p>
            <p className="text-xs text-muted">
              {t('life.nominalContext', {
                year: payoutYear,
                age: startAge,
                plan: t(`life.plans.${plan}`),
              })}
            </p>
            <p className="text-sm text-gray-300">
              {t('life.todayDollars', {
                low: formatWholeSgd(lifeEstimate.todayDollars.low),
                high: formatWholeSgd(lifeEstimate.todayDollars.high),
              })}
            </p>
            <p className="text-xs text-muted">
              {t(`life.planDescriptions.${plan}`)}
            </p>
            {lifeEstimate.escalatingMilestones ? (
              <p className="text-xs font-mono tabular-nums text-accent-text">
                {t('life.escalatingMilestones', {
                  low75: formatWholeSgd(
                    lifeEstimate.escalatingMilestones.at75.low
                  ),
                  high75: formatWholeSgd(
                    lifeEstimate.escalatingMilestones.at75.high
                  ),
                  low85: formatWholeSgd(
                    lifeEstimate.escalatingMilestones.at85.low
                  ),
                  high85: formatWholeSgd(
                    lifeEstimate.escalatingMilestones.at85.high
                  ),
                })}
              </p>
            ) : null}

            {lifeEstimate.principalBreakEvenAge !== null &&
              lifeEstimate.escalatingCrossoverAge !== null && (
                <div className="pt-2">
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-2 rounded-xl bg-surface/80 p-3 text-xs ring-1 ring-raised sm:grid-cols-2">
                    <div>
                      <dt className="text-muted">
                        {t('life.principalBreakEvenLabel')}
                      </dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-ink">
                        {t('life.ageApprox', {
                          age: Math.round(lifeEstimate.principalBreakEvenAge),
                        })}
                      </dd>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {t('life.principalBreakEvenHint')}
                      </p>
                    </div>
                    <div>
                      <dt className="text-muted">
                        {t('life.escalatingCrossoverLabel')}
                      </dt>
                      <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-accent-text">
                        {t('life.ageApprox', {
                          age: Math.round(lifeEstimate.escalatingCrossoverAge),
                        })}
                      </dd>
                      <p className="mt-0.5 text-[11px] text-muted">
                        {t('life.escalatingCrossoverHint')}
                      </p>
                    </div>
                  </dl>
                  <p className="mt-2 text-xs text-muted">
                    <Link
                      href={`/${locale}/sg-life-expectancy`}
                      className={`font-medium text-accent-text underline-offset-2 hover:underline ${focusRing}`}
                    >
                      {t('life.lifeExpectancyLink', {
                        age: Math.round(lifeEstimate.escalatingCrossoverAge),
                      })}
                    </Link>
                  </p>
                </div>
              )}
          </div>
        )}

        <p className="mt-3 border-t border-raised pt-3 text-xs leading-relaxed text-muted">
          {t('life.disclaimer')}{' '}
          <ExternalLink
            url="https://www.cpf.gov.sg/member/tools-and-services/calculators/cpf-life-estimator"
            label={t('life.officialEstimator')}
          />
          .
        </p>
      </div>
    </>
  )
}

export default PayoutAgeInfo
