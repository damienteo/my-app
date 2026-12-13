'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { Section } from '../../common'
import {
  blueButton,
  focusRing,
  periodPillOff,
  periodPillOn,
  surfaceCard,
} from '../../common/classes'
import {
  calculateNenkinForecast,
  type NenkinEnrollmentType,
  type NenkinInput,
  type NenkinResult,
} from '@/utils/nenkin/calculator'

interface UserInputProps {
  setResult: (result: NenkinResult) => void
  onCalculate?: () => void
}

const STORAGE_KEY = 'nenkin-forecast-inputs-v1'

const fieldLabel = 'mb-1 block text-sm font-medium text-gray-300'
const instructionClass = 'mb-4 text-left text-sm leading-relaxed text-gray-300'
const fieldClass =
  'block min-h-11 w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-base text-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:min-h-0 sm:text-sm'
const yenInputClass = `${fieldClass} pl-8 font-mono tabular-nums`

const CLAIMING_PRESETS = [60, 65, 70, 75] as const

function parseYenInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '')
  if (!cleaned) return 0
  const parsed = Number.parseInt(cleaned, 10)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatWithCommas(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return ''
  return Number.parseInt(digits, 10).toLocaleString('en-US')
}

const UserInput: React.FunctionComponent<UserInputProps> = ({
  setResult,
  onCalculate,
}) => {
  const t = useTranslations('NenkinForecastPage.userInput')

  const [currentAge, setCurrentAge] = useState<string>('32')
  const [retirementAge, setRetirementAge] = useState<string>('65')
  const [pastKoseiYears, setPastKoseiYears] = useState<string>('3')
  const [pastKokuminYears, setPastKokuminYears] = useState<string>('0')
  const [pastAvgSalaryStr, setPastAvgSalaryStr] = useState<string>('7,000,000')
  const [futureEnrollment, setFutureEnrollment] =
    useState<NenkinEnrollmentType>('kosei')
  const [futureSalaryStr, setFutureSalaryStr] = useState<string>('8,000,000')
  const [futureBonusStr, setFutureBonusStr] = useState<string>('0')
  const [growthPctStr, setGrowthPctStr] = useState<string>('0')
  const [claimingAge, setClaimingAge] = useState<number>(65)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedStorage = useRef(false)

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>
          if (typeof parsed.currentAge === 'string')
            setCurrentAge(parsed.currentAge)
          if (typeof parsed.retirementAge === 'string')
            setRetirementAge(parsed.retirementAge)
          if (typeof parsed.pastKoseiYears === 'string')
            setPastKoseiYears(parsed.pastKoseiYears)
          if (typeof parsed.pastKokuminYears === 'string')
            setPastKokuminYears(parsed.pastKokuminYears)
          if (typeof parsed.pastAvgSalaryStr === 'string')
            setPastAvgSalaryStr(parsed.pastAvgSalaryStr)
          if (
            parsed.futureEnrollment === 'kosei' ||
            parsed.futureEnrollment === 'kokumin'
          ) {
            setFutureEnrollment(parsed.futureEnrollment)
          }
          if (typeof parsed.futureSalaryStr === 'string')
            setFutureSalaryStr(parsed.futureSalaryStr)
          if (typeof parsed.futureBonusStr === 'string')
            setFutureBonusStr(parsed.futureBonusStr)
          if (typeof parsed.growthPctStr === 'string')
            setGrowthPctStr(parsed.growthPctStr)
          if (
            typeof parsed.claimingAge === 'number' &&
            parsed.claimingAge >= 60 &&
            parsed.claimingAge <= 75
          ) {
            setClaimingAge(parsed.claimingAge)
          }

          // Recompute results from restored sessionStorage so Results stay in sync across locale switches
          const restoredCurAge =
            typeof parsed.currentAge === 'string'
              ? Number.parseInt(parsed.currentAge, 10)
              : 32
          const restoredRetAge =
            typeof parsed.retirementAge === 'string'
              ? Number.parseInt(parsed.retirementAge, 10)
              : 65
          if (
            Number.isFinite(restoredCurAge) &&
            restoredCurAge >= 20 &&
            restoredCurAge <= 69 &&
            Number.isFinite(restoredRetAge) &&
            restoredRetAge >= restoredCurAge &&
            restoredRetAge <= 70
          ) {
            const restoredKoseiYrs =
              typeof parsed.pastKoseiYears === 'string'
                ? Number.parseFloat(parsed.pastKoseiYears) || 0
                : 3
            const restoredKokuminYrs =
              typeof parsed.pastKokuminYears === 'string'
                ? Number.parseFloat(parsed.pastKokuminYears) || 0
                : 0
            setResult(
              calculateNenkinForecast({
                currentAge: restoredCurAge,
                retirementAge: restoredRetAge,
                pastKoseiMonths: Math.max(0, Math.round(restoredKoseiYrs * 12)),
                pastKokuminOnlyMonths: Math.max(
                  0,
                  Math.round(restoredKokuminYrs * 12)
                ),
                pastAvgAnnualSalary: parseYenInput(
                  typeof parsed.pastAvgSalaryStr === 'string'
                    ? parsed.pastAvgSalaryStr
                    : '7,000,000'
                ),
                futureEnrollment:
                  parsed.futureEnrollment === 'kokumin' ? 'kokumin' : 'kosei',
                futureAnnualSalary: parseYenInput(
                  typeof parsed.futureSalaryStr === 'string'
                    ? parsed.futureSalaryStr
                    : '8,000,000'
                ),
                futureAnnualBonus: parseYenInput(
                  typeof parsed.futureBonusStr === 'string'
                    ? parsed.futureBonusStr
                    : '0'
                ),
                annualSalaryGrowthPct:
                  typeof parsed.growthPctStr === 'string'
                    ? Number.parseFloat(parsed.growthPctStr) || 0
                    : 0,
                claimingAge:
                  typeof parsed.claimingAge === 'number' &&
                  parsed.claimingAge >= 60 &&
                  parsed.claimingAge <= 75
                    ? parsed.claimingAge
                    : 65,
              })
            )
          }
        }
      } catch {
        // Ignore unavailable or malformed sessionStorage
      } finally {
        hasLoadedStorage.current = true
      }
    })
    return () => {
      cancelled = true
    }
  }, [setResult])

  useEffect(() => {
    if (!hasLoadedStorage.current) return
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            currentAge,
            retirementAge,
            pastKoseiYears,
            pastKokuminYears,
            pastAvgSalaryStr,
            futureEnrollment,
            futureSalaryStr,
            futureBonusStr,
            growthPctStr,
            claimingAge,
          })
        )
      } catch {
        // Ignore storage quota errors
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [
    currentAge,
    retirementAge,
    pastKoseiYears,
    pastKokuminYears,
    pastAvgSalaryStr,
    futureEnrollment,
    futureSalaryStr,
    futureBonusStr,
    growthPctStr,
    claimingAge,
  ])

  const buildInput = (overrideClaimingAge?: number): NenkinInput | null => {
    const curAge = Number.parseInt(currentAge, 10)
    const retAge = Number.parseInt(retirementAge, 10)
    if (!Number.isFinite(curAge) || curAge < 20 || curAge > 69) {
      setError(t('ageError'))
      return null
    }
    if (!Number.isFinite(retAge) || retAge < curAge || retAge > 70) {
      setError(t('retireAgeError'))
      return null
    }
    setError(null)
    const koseiYrs = Number.parseFloat(pastKoseiYears) || 0
    const kokuminYrs = Number.parseFloat(pastKokuminYears) || 0
    const growth = Number.parseFloat(growthPctStr) || 0
    return {
      currentAge: curAge,
      retirementAge: retAge,
      pastKoseiMonths: Math.max(0, Math.round(koseiYrs * 12)),
      pastKokuminOnlyMonths: Math.max(0, Math.round(kokuminYrs * 12)),
      pastAvgAnnualSalary: parseYenInput(pastAvgSalaryStr),
      futureEnrollment,
      futureAnnualSalary: parseYenInput(futureSalaryStr),
      futureAnnualBonus: parseYenInput(futureBonusStr),
      annualSalaryGrowthPct: growth,
      claimingAge: overrideClaimingAge ?? claimingAge,
    }
  }

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const input = buildInput()
    if (!input) return
    setResult(calculateNenkinForecast(input))
    onCalculate?.()
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`text-left text-gray-300 ${surfaceCard} p-5 sm:p-6`}
    >
      <Section>
        <h2 className="mb-1.5 text-base font-semibold text-ink">
          {t('profileSection')}
        </h2>
        <p className={instructionClass}>{t('profileHelp')}</p>

        <div className="grid grid-cols-2 items-end gap-3">
          <div>
            <label htmlFor="nk-current-age" className={fieldLabel}>
              {t('currentAgeLabel')}
            </label>
            <input
              id="nk-current-age"
              type="number"
              min={20}
              max={69}
              value={currentAge}
              onChange={(e) => setCurrentAge(e.target.value)}
              className={`${fieldClass} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="nk-retire-age" className={fieldLabel}>
              {t('retirementAgeLabel')}
            </label>
            <input
              id="nk-retire-age"
              type="number"
              min={20}
              max={70}
              value={retirementAge}
              onChange={(e) => setRetirementAge(e.target.value)}
              className={`${fieldClass} font-mono tabular-nums`}
            />
          </div>
        </div>
        {error ? <p className="mt-2 text-xs text-down">{error}</p> : null}

        <div className="mt-4">
          <p className={fieldLabel}>{t('claimingAgeLabel')}</p>
          <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
            {CLAIMING_PRESETS.map((age) => (
              <button
                key={age}
                type="button"
                aria-pressed={claimingAge === age}
                onClick={() => {
                  setClaimingAge(age)
                  const input = buildInput(age)
                  if (input) setResult(calculateNenkinForecast(input))
                }}
                className={`rounded-full px-2 py-1.5 font-mono text-xs font-medium whitespace-nowrap transition sm:px-3 sm:py-1 ${
                  claimingAge === age ? periodPillOn : periodPillOff
                } ${focusRing}`}
              >
                {t('ageYears', { age })}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-muted">{t('claimingAgeHint')}</p>
        </div>
      </Section>

      <div className="my-6 border-t border-raised" />

      <Section>
        <h2 className="mb-1.5 text-base font-semibold text-ink">
          {t('pastSection')}
        </h2>
        <p className={instructionClass}>{t('pastHelp')}</p>

        <div className="space-y-4">
          <div className="grid grid-cols-2 items-end gap-3">
            <div>
              <label htmlFor="nk-past-kosei" className={fieldLabel}>
                {t('pastKoseiLabel')}
              </label>
              <input
                id="nk-past-kosei"
                type="number"
                step="0.5"
                min={0}
                max={50}
                value={pastKoseiYears}
                onChange={(e) => setPastKoseiYears(e.target.value)}
                className={`${fieldClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="nk-past-kokumin" className={fieldLabel}>
                {t('pastKokuminLabel')}
              </label>
              <input
                id="nk-past-kokumin"
                type="number"
                step="0.5"
                min={0}
                max={40}
                value={pastKokuminYears}
                onChange={(e) => setPastKokuminYears(e.target.value)}
                className={`${fieldClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="nk-past-salary" className={fieldLabel}>
              {t('pastAvgSalaryLabel')}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
              >
                ¥
              </span>
              <input
                id="nk-past-salary"
                type="text"
                inputMode="numeric"
                value={pastAvgSalaryStr}
                onChange={(e) =>
                  setPastAvgSalaryStr(formatWithCommas(e.target.value))
                }
                placeholder="7,000,000"
                className={yenInputClass}
              />
            </div>
          </div>
        </div>
      </Section>

      <div className="my-6 border-t border-raised" />

      <Section>
        <h2 className="mb-1.5 text-base font-semibold text-ink">
          {t('futureSection')}
        </h2>
        <p className={instructionClass}>{t('futureHelp')}</p>

        <div className="space-y-4">
          <div
            role="group"
            aria-label={t('enrollmentLabel')}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {(['kosei', 'kokumin'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={futureEnrollment === kind}
                onClick={() => setFutureEnrollment(kind)}
                className={`min-h-11 rounded-lg px-3 py-2 text-xs font-semibold transition sm:min-h-0 ${
                  futureEnrollment === kind ? periodPillOn : periodPillOff
                } ${focusRing}`}
              >
                {kind === 'kosei' ? t('koseiOption') : t('kokuminOption')}
              </button>
            ))}
          </div>

          {futureEnrollment === 'kosei' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
              <div>
                <label htmlFor="nk-future-salary" className={fieldLabel}>
                  {t('futureSalaryLabel')}
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
                  >
                    ¥
                  </span>
                  <input
                    id="nk-future-salary"
                    type="text"
                    inputMode="numeric"
                    value={futureSalaryStr}
                    onChange={(e) =>
                      setFutureSalaryStr(formatWithCommas(e.target.value))
                    }
                    placeholder="8,000,000"
                    className={yenInputClass}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="nk-future-bonus" className={fieldLabel}>
                  {t('futureBonusLabel')}
                </label>
                <div className="relative">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
                  >
                    ¥
                  </span>
                  <input
                    id="nk-future-bonus"
                    type="text"
                    inputMode="numeric"
                    value={futureBonusStr}
                    onChange={(e) =>
                      setFutureBonusStr(formatWithCommas(e.target.value))
                    }
                    placeholder="0"
                    className={yenInputClass}
                  />
                </div>
                <p className="mt-1 text-xs text-muted">
                  {t('futureBonusHint')}
                </p>
              </div>

              <div>
                <label htmlFor="nk-growth" className={fieldLabel}>
                  {t('salaryGrowthLabel')}
                </label>
                <div className="relative">
                  <input
                    id="nk-growth"
                    type="number"
                    step="0.5"
                    min={-5}
                    max={15}
                    value={growthPctStr}
                    onChange={(e) => setGrowthPctStr(e.target.value)}
                    className={`${fieldClass} pr-8 font-mono tabular-nums`}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
                  >
                    %
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </Section>

      <div className="mt-6">
        <button
          type="submit"
          className={`min-h-11 w-full rounded-full px-5 py-2.5 text-sm font-medium transition sm:min-h-0 ${blueButton} ${focusRing}`}
        >
          {t('calculate')}
        </button>
      </div>
    </form>
  )
}

export default UserInput
