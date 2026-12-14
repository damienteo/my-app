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
  claimingAge: number
  setClaimingAge: (age: number) => void
}

const STORAGE_KEY = 'nenkin-forecast-inputs-v1'

const fieldLabel = 'mb-1 block text-sm font-medium text-gray-300'
const instructionClass = 'mb-3.5 text-left text-xs leading-relaxed text-muted'
const fieldClass =
  'block min-h-11 w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-base text-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:min-h-0 sm:text-sm'
const yenInputClass = `${fieldClass} pl-8 font-mono tabular-nums`

const CLAIMING_PRESETS = [60, 65, 70, 75] as const
const SALARY_CHIPS = [
  3_000_000, 5_000_000, 7_000_000, 10_000_000, 12_000_000,
] as const

interface FormState {
  currentAge: string
  retirementAge: string
  pastKoseiYears: string
  pastKokuminYears: string
  pastAvgSalaryStr: string
  futureEnrollment: NenkinEnrollmentType
  futureSalaryStr: string
  futureBonusStr: string
  growthPctStr: string
}

const DEFAULT_FORM: FormState = {
  currentAge: '32',
  retirementAge: '65',
  pastKoseiYears: '3',
  pastKokuminYears: '0',
  pastAvgSalaryStr: '7,000,000',
  futureEnrollment: 'kosei',
  futureSalaryStr: '8,000,000',
  futureBonusStr: '0',
  growthPctStr: '0',
}

interface ScenarioPreset {
  id: 'career40' | 'career30' | 'career20' | 'defer70' | 'kokumin'
  form: FormState
  claimingAge: number
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'career40',
    claimingAge: 65,
    form: {
      currentAge: '25',
      retirementAge: '65',
      pastKoseiYears: '0',
      pastKokuminYears: '0',
      pastAvgSalaryStr: '5,000,000',
      futureEnrollment: 'kosei',
      futureSalaryStr: '5,000,000',
      futureBonusStr: '0',
      growthPctStr: '0',
    },
  },
  {
    id: 'career30',
    claimingAge: 65,
    form: {
      currentAge: '35',
      retirementAge: '65',
      pastKoseiYears: '0',
      pastKokuminYears: '0',
      pastAvgSalaryStr: '5,000,000',
      futureEnrollment: 'kosei',
      futureSalaryStr: '5,000,000',
      futureBonusStr: '0',
      growthPctStr: '0',
    },
  },
  {
    id: 'career20',
    claimingAge: 65,
    form: {
      currentAge: '45',
      retirementAge: '65',
      pastKoseiYears: '0',
      pastKokuminYears: '0',
      pastAvgSalaryStr: '5,000,000',
      futureEnrollment: 'kosei',
      futureSalaryStr: '5,000,000',
      futureBonusStr: '0',
      growthPctStr: '0',
    },
  },
  {
    id: 'defer70',
    claimingAge: 70,
    form: {
      currentAge: '32',
      retirementAge: '65',
      pastKoseiYears: '3',
      pastKokuminYears: '0',
      pastAvgSalaryStr: '7,000,000',
      futureEnrollment: 'kosei',
      futureSalaryStr: '8,000,000',
      futureBonusStr: '0',
      growthPctStr: '0',
    },
  },
  {
    id: 'kokumin',
    claimingAge: 65,
    form: {
      currentAge: '20',
      retirementAge: '60',
      pastKoseiYears: '0',
      pastKokuminYears: '0',
      pastAvgSalaryStr: '0',
      futureEnrollment: 'kokumin',
      futureSalaryStr: '0',
      futureBonusStr: '0',
      growthPctStr: '0',
    },
  },
]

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

function buildValidNenkinInput(
  state: FormState,
  claimingAge: number
):
  | { input: NenkinInput; errorKey: null }
  | { input: null; errorKey: 'ageError' | 'retireAgeError' } {
  const curAge = Number.parseInt(state.currentAge, 10)
  const retAge = Number.parseInt(state.retirementAge, 10)
  if (!Number.isFinite(curAge) || curAge < 20 || curAge > 69) {
    return { input: null, errorKey: 'ageError' }
  }
  if (!Number.isFinite(retAge) || retAge < curAge || retAge > 70) {
    return { input: null, errorKey: 'retireAgeError' }
  }
  const koseiYrs = Number.parseFloat(state.pastKoseiYears) || 0
  const kokuminYrs = Number.parseFloat(state.pastKokuminYears) || 0
  const growth = Number.parseFloat(state.growthPctStr) || 0
  return {
    errorKey: null,
    input: {
      currentAge: curAge,
      retirementAge: retAge,
      pastKoseiMonths: Math.max(0, Math.round(koseiYrs * 12)),
      pastKokuminOnlyMonths: Math.max(0, Math.round(kokuminYrs * 12)),
      pastAvgAnnualSalary: parseYenInput(state.pastAvgSalaryStr),
      futureEnrollment: state.futureEnrollment,
      futureAnnualSalary: parseYenInput(state.futureSalaryStr),
      futureAnnualBonus: parseYenInput(state.futureBonusStr),
      annualSalaryGrowthPct: growth,
      claimingAge,
    },
  }
}

const UserInput: React.FunctionComponent<UserInputProps> = ({
  setResult,
  onCalculate,
  claimingAge,
  setClaimingAge,
}) => {
  const t = useTranslations('NenkinForecastPage.userInput')

  const [form, setForm] = useState<FormState>(DEFAULT_FORM)
  const [error, setError] = useState<string | null>(null)
  const hasLoadedStorage = useRef(false)

  const updateField = <K extends keyof FormState>(
    key: K,
    value: FormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  // Restore saved form state from sessionStorage once on mount
  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as Record<string, unknown>
          const restored: FormState = {
            currentAge:
              typeof parsed.currentAge === 'string'
                ? parsed.currentAge
                : DEFAULT_FORM.currentAge,
            retirementAge:
              typeof parsed.retirementAge === 'string'
                ? parsed.retirementAge
                : DEFAULT_FORM.retirementAge,
            pastKoseiYears:
              typeof parsed.pastKoseiYears === 'string'
                ? parsed.pastKoseiYears
                : DEFAULT_FORM.pastKoseiYears,
            pastKokuminYears:
              typeof parsed.pastKokuminYears === 'string'
                ? parsed.pastKokuminYears
                : DEFAULT_FORM.pastKokuminYears,
            pastAvgSalaryStr:
              typeof parsed.pastAvgSalaryStr === 'string'
                ? parsed.pastAvgSalaryStr
                : DEFAULT_FORM.pastAvgSalaryStr,
            futureEnrollment:
              parsed.futureEnrollment === 'kokumin' ? 'kokumin' : 'kosei',
            futureSalaryStr:
              typeof parsed.futureSalaryStr === 'string'
                ? parsed.futureSalaryStr
                : DEFAULT_FORM.futureSalaryStr,
            futureBonusStr:
              typeof parsed.futureBonusStr === 'string'
                ? parsed.futureBonusStr
                : DEFAULT_FORM.futureBonusStr,
            growthPctStr:
              typeof parsed.growthPctStr === 'string'
                ? parsed.growthPctStr
                : DEFAULT_FORM.growthPctStr,
          }
          setForm(restored)
          if (
            typeof parsed.claimingAge === 'number' &&
            parsed.claimingAge >= 60 &&
            parsed.claimingAge <= 75
          ) {
            setClaimingAge(parsed.claimingAge)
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
  }, [setClaimingAge])

  // Live auto-recalculation + sessionStorage persistence on any input change
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const built = buildValidNenkinInput(form, claimingAge)
      if (built.input) {
        setError(null)
        setResult(calculateNenkinForecast(built.input))
      } else {
        setError(t(built.errorKey))
      }

      if (hasLoadedStorage.current) {
        try {
          window.sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ ...form, claimingAge })
          )
        } catch {
          // Ignore storage quota errors
        }
      }
    }, 120)
    return () => window.clearTimeout(timer)
  }, [form, claimingAge, setResult, t])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const built = buildValidNenkinInput(form, claimingAge)
    if (!built.input) {
      setError(t(built.errorKey))
      return
    }
    setError(null)
    setResult(calculateNenkinForecast(built.input))
    onCalculate?.()
  }

  const handleReset = () => {
    setForm(DEFAULT_FORM)
    setClaimingAge(65)
    setError(null)
  }

  const pastKoseiNum = Number.parseFloat(form.pastKoseiYears) || 0
  const futureSalaryNum = parseYenInput(form.futureSalaryStr)
  const futureBonusNum = parseYenInput(form.futureBonusStr)
  const showBaseCapHint =
    form.futureEnrollment === 'kosei' &&
    futureSalaryNum - futureBonusNum > 7_800_000 &&
    futureBonusNum === 0
  const hasAdvancedValues =
    futureBonusNum > 0 || (Number.parseFloat(form.growthPctStr) || 0) !== 0

  return (
    <form
      onSubmit={handleSubmit}
      className={`text-left text-gray-300 ${surfaceCard} p-5 sm:p-6`}
    >
      {/* Scenario Presets + Reset */}
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {t('presetsLabel')}
          </span>
          <button
            type="button"
            onClick={handleReset}
            className={`rounded px-1.5 py-0.5 text-xs text-muted transition hover:text-ink ${focusRing}`}
          >
            {t('resetButton')}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                setForm(preset.form)
                setClaimingAge(preset.claimingAge)
              }}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${periodPillOff} ${focusRing}`}
            >
              {t(`preset_${preset.id}`)}
            </button>
          ))}
        </div>
      </div>

      <Section>
        <h2 className="mb-1 text-base font-semibold text-ink">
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
              value={form.currentAge}
              onChange={(e) => updateField('currentAge', e.target.value)}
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
              value={form.retirementAge}
              onChange={(e) => updateField('retirementAge', e.target.value)}
              className={`${fieldClass} font-mono tabular-nums`}
            />
          </div>
        </div>
        {error ? <p className="mt-2 text-xs text-down">{error}</p> : null}

        <div className="mt-3.5">
          <p className={fieldLabel}>{t('claimingAgeLabel')}</p>
          <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap sm:gap-2">
            {CLAIMING_PRESETS.map((age) => (
              <button
                key={age}
                type="button"
                aria-pressed={claimingAge === age}
                onClick={() => setClaimingAge(age)}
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

      <div className="my-5 border-t border-raised" />

      <Section>
        <h2 className="mb-1 text-base font-semibold text-ink">
          {t('pastSection')}
        </h2>
        <p className={instructionClass}>{t('pastHelp')}</p>

        <div className="space-y-3.5">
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
                value={form.pastKoseiYears}
                onChange={(e) => updateField('pastKoseiYears', e.target.value)}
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
                value={form.pastKokuminYears}
                onChange={(e) =>
                  updateField('pastKokuminYears', e.target.value)
                }
                className={`${fieldClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          {pastKoseiNum > 0 && (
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
                  value={form.pastAvgSalaryStr}
                  onChange={(e) =>
                    updateField(
                      'pastAvgSalaryStr',
                      formatWithCommas(e.target.value)
                    )
                  }
                  placeholder="7,000,000"
                  className={yenInputClass}
                />
              </div>
            </div>
          )}
        </div>
      </Section>

      <div className="my-5 border-t border-raised" />

      <Section>
        <h2 className="mb-1 text-base font-semibold text-ink">
          {t('futureSection')}
        </h2>
        <p className={instructionClass}>{t('futureHelp')}</p>

        <div className="space-y-3.5">
          <div
            role="group"
            aria-label={t('enrollmentLabel')}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {(['kosei', 'kokumin'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                aria-pressed={form.futureEnrollment === kind}
                onClick={() => updateField('futureEnrollment', kind)}
                className={`min-h-11 rounded-lg px-3 py-2 text-xs font-semibold transition sm:min-h-0 ${
                  form.futureEnrollment === kind ? periodPillOn : periodPillOff
                } ${focusRing}`}
              >
                {kind === 'kosei' ? t('koseiOption') : t('kokuminOption')}
              </button>
            ))}
          </div>

          {form.futureEnrollment === 'kosei' && (
            <div className="space-y-3.5">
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
                    value={form.futureSalaryStr}
                    onChange={(e) =>
                      updateField(
                        'futureSalaryStr',
                        formatWithCommas(e.target.value)
                      )
                    }
                    placeholder="8,000,000"
                    className={yenInputClass}
                  />
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {SALARY_CHIPS.map((amt) => {
                    const isActive = futureSalaryNum === amt
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() =>
                          updateField(
                            'futureSalaryStr',
                            amt.toLocaleString('en-US')
                          )
                        }
                        className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium transition ${
                          isActive ? periodPillOn : periodPillOff
                        } ${focusRing}`}
                      >
                        ¥{amt / 1_000_000}M
                      </button>
                    )
                  })}
                </div>
                {showBaseCapHint && (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-amber-300/90">
                    {t('baseCapHint')}
                  </p>
                )}
              </div>

              <details
                open={hasAdvancedValues || undefined}
                className="group rounded-lg bg-canvas/50 px-3 py-2.5 ring-1 ring-raised"
              >
                <summary className="cursor-pointer select-none text-xs font-medium text-muted transition hover:text-ink">
                  {t('advancedSummary')}
                </summary>
                <div className="mt-3 space-y-3">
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
                        value={form.futureBonusStr}
                        onChange={(e) =>
                          updateField(
                            'futureBonusStr',
                            formatWithCommas(e.target.value)
                          )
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
                        value={form.growthPctStr}
                        onChange={(e) =>
                          updateField('growthPctStr', e.target.value)
                        }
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
              </details>
            </div>
          )}
        </div>
      </Section>

      <div className="mt-5 lg:hidden">
        <button
          type="submit"
          className={`min-h-11 w-full rounded-full px-5 py-2.5 text-sm font-medium transition sm:min-h-0 ${blueButton} ${focusRing}`}
        >
          {t('viewResults')}
        </button>
      </div>
    </form>
  )
}

export default UserInput
