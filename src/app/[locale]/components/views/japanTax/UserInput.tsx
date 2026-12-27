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
  calculateJapanTax,
  type JapanTaxInput,
  type JapanTaxResult,
  type JapanTaxYear,
} from '@/utils/japanTax/calculator'

interface UserInputProps {
  setCalculating: (isCalculating: boolean) => void
  setResult: (result: JapanTaxResult) => void
}

const STORAGE_KEY = 'japan-tax-inputs-v1'
const DEFAULT_HEALTH_RATE_PCT = '4.955'

const HEALTH_RATE_PRESETS = [
  { key: 'healthPresetTokyo', value: '4.955' },
  { key: 'healthPresetIts', value: '4.25' },
] as const

const fieldLabel = 'mb-1 block text-sm font-medium text-gray-300'
const instructionClass = 'mb-4 text-left text-sm leading-relaxed text-gray-300'
const fieldClass =
  'block min-h-11 w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-base text-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:min-h-0 sm:text-sm'
const yenInputClass = `${fieldClass} pl-8 font-mono tabular-nums`

const SALARY_PRESETS = [
  { label: '¥5M', value: 5_000_000 },
  { label: '¥8M', value: 8_000_000 },
  { label: '¥10M', value: 10_000_000 },
  { label: '¥15M', value: 15_000_000 },
] as const

function parseYenInput(raw: string): number {
  const cleaned = raw.replace(/[^0-9]/g, '')
  if (!cleaned) return 0
  const parsed = Number.parseInt(cleaned, 10)
  return Number.isFinite(parsed) ? parsed : 0
}

function formatInputWithCommas(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (!digits) return ''
  return Number.parseInt(digits, 10).toLocaleString('en-US')
}

const UserInput: React.FunctionComponent<UserInputProps> = ({
  setCalculating,
  setResult,
}) => {
  const t = useTranslations('JapanTaxPage.userInput')

  const [taxYear, setTaxYear] = useState<JapanTaxYear>(2027)
  const [salaryStr, setSalaryStr] = useState<string>('8,000,000')
  const [bonusStr, setBonusStr] = useState<string>('0')
  const [isFirstYearInJapan, setIsFirstYearInJapan] = useState<boolean>(false)
  const [isAge40OrOlder, setIsAge40OrOlder] = useState<boolean>(false)
  const [hasSpouseDeduction, setHasSpouseDeduction] = useState<boolean>(false)
  const [dependentsCount, setDependentsCount] = useState<number>(0)
  const [idecoStr, setIdecoStr] = useState<string>('0')
  const [healthRatePctStr, setHealthRatePctStr] = useState<string>(
    DEFAULT_HEALTH_RATE_PCT
  )
  const [error, setError] = useState<string | null>(null)
  const hasLoadedStorage = useRef(false)

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as {
            taxYear?: JapanTaxYear
            salaryStr?: string
            bonusStr?: string
            isFirstYearInJapan?: boolean
            isAge40OrOlder?: boolean
            hasSpouseDeduction?: boolean
            dependentsCount?: number
            idecoStr?: string
            healthRatePctStr?: string
          }
          if (parsed.taxYear === 2026 || parsed.taxYear === 2027) {
            setTaxYear(parsed.taxYear)
          }
          if (typeof parsed.salaryStr === 'string') {
            setSalaryStr(parsed.salaryStr)
          }
          if (typeof parsed.bonusStr === 'string') {
            setBonusStr(parsed.bonusStr)
          }
          if (typeof parsed.isFirstYearInJapan === 'boolean') {
            setIsFirstYearInJapan(parsed.isFirstYearInJapan)
          }
          if (typeof parsed.isAge40OrOlder === 'boolean') {
            setIsAge40OrOlder(parsed.isAge40OrOlder)
          }
          if (typeof parsed.hasSpouseDeduction === 'boolean') {
            setHasSpouseDeduction(parsed.hasSpouseDeduction)
          }
          if (
            typeof parsed.dependentsCount === 'number' &&
            Number.isFinite(parsed.dependentsCount)
          ) {
            setDependentsCount(
              Math.max(0, Math.min(6, Math.floor(parsed.dependentsCount)))
            )
          }
          if (typeof parsed.idecoStr === 'string') {
            setIdecoStr(parsed.idecoStr)
          }
          if (typeof parsed.healthRatePctStr === 'string') {
            setHealthRatePctStr(parsed.healthRatePctStr)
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
  }, [])

  useEffect(() => {
    if (!hasLoadedStorage.current) return
    const timer = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            taxYear,
            salaryStr,
            bonusStr,
            isFirstYearInJapan,
            isAge40OrOlder,
            hasSpouseDeduction,
            dependentsCount,
            idecoStr,
            healthRatePctStr,
          })
        )
      } catch {
        // Ignore storage quota errors
      }
    }, 250)
    return () => window.clearTimeout(timer)
  }, [
    taxYear,
    salaryStr,
    bonusStr,
    isFirstYearInJapan,
    isAge40OrOlder,
    hasSpouseDeduction,
    dependentsCount,
    idecoStr,
    healthRatePctStr,
  ])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const annualGrossSalary = parseYenInput(salaryStr)
    if (annualGrossSalary <= 0) {
      setError(t('salaryError'))
      return
    }

    const parsedHealthPct = Number.parseFloat(healthRatePctStr)
    const healthRateEmployee =
      Number.isFinite(parsedHealthPct) && parsedHealthPct >= 0
        ? parsedHealthPct / 100
        : undefined

    setError(null)
    const input: JapanTaxInput = {
      taxYear,
      annualGrossSalary,
      annualBonus: parseYenInput(bonusStr),
      isFirstYearInJapan,
      isAge40OrOlder,
      hasSpouseDeduction,
      dependentsCount,
      annualIdeco: parseYenInput(idecoStr),
      healthRateEmployee,
    }

    setResult(calculateJapanTax(input))
    setCalculating(true)
  }

  const currentSalaryNum = parseYenInput(salaryStr)

  return (
    <form
      onSubmit={handleSubmit}
      className={`text-left text-gray-300 ${surfaceCard} p-5 sm:p-6`}
    >
      <Section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">
            {t('incomeSection')}
          </h2>
          <div
            role="group"
            aria-label={t('taxYearLabel')}
            className="inline-flex rounded-lg border border-raised bg-canvas p-0.5"
          >
            {([2026, 2027] as const).map((yr) => (
              <button
                key={yr}
                type="button"
                aria-pressed={taxYear === yr}
                onClick={() => {
                  setTaxYear(yr)
                  const parsedHealthPct = Number.parseFloat(healthRatePctStr)
                  const healthRateEmployee =
                    Number.isFinite(parsedHealthPct) && parsedHealthPct >= 0
                      ? parsedHealthPct / 100
                      : undefined
                  const gross = parseYenInput(salaryStr)
                  if (gross > 0) {
                    setResult(
                      calculateJapanTax({
                        taxYear: yr,
                        annualGrossSalary: gross,
                        annualBonus: parseYenInput(bonusStr),
                        isFirstYearInJapan,
                        isAge40OrOlder,
                        hasSpouseDeduction,
                        dependentsCount,
                        annualIdeco: parseYenInput(idecoStr),
                        healthRateEmployee,
                      })
                    )
                  }
                }}
                className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${focusRing} ${
                  taxYear === yr ? periodPillOn : periodPillOff
                }`}
              >
                {yr}
              </button>
            ))}
          </div>
        </div>
        <p className={instructionClass}>{t('incomeHelp')}</p>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div>
            <label htmlFor="jp-annual-salary" className={fieldLabel}>
              {t('annualSalaryLabel')}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
              >
                ¥
              </span>
              <input
                id="jp-annual-salary"
                type="text"
                inputMode="numeric"
                value={salaryStr}
                onChange={(e) =>
                  setSalaryStr(formatInputWithCommas(e.target.value))
                }
                placeholder="8,000,000"
                className={yenInputClass}
              />
            </div>
            {error ? <p className="mt-1.5 text-xs text-down">{error}</p> : null}
            <div className="mt-2.5 flex flex-wrap gap-2">
              {SALARY_PRESETS.map((preset) => {
                const active = currentSalaryNum === preset.value
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      setSalaryStr(preset.value.toLocaleString('en-US'))
                      setError(null)
                    }}
                    className={`rounded-full px-3 py-1 font-mono text-xs font-medium transition ${
                      active ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div>
            <label htmlFor="jp-annual-bonus" className={fieldLabel}>
              {t('annualBonusLabel')}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
              >
                ¥
              </span>
              <input
                id="jp-annual-bonus"
                type="text"
                inputMode="numeric"
                value={bonusStr}
                onChange={(e) =>
                  setBonusStr(formatInputWithCommas(e.target.value))
                }
                placeholder="0"
                className={yenInputClass}
              />
            </div>
            <p className="mt-1 text-xs text-muted">{t('annualBonusHint')}</p>
          </div>
        </div>
      </Section>

      <div className="my-6 border-t border-raised" />

      <Section>
        <h2 className="mb-1.5 text-base font-semibold text-ink">
          {t('deductionsSection')}
        </h2>
        <p className={instructionClass}>{t('deductionsHelp')}</p>

        <div className="space-y-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-200 sm:min-h-0">
            <input
              type="checkbox"
              checked={isFirstYearInJapan}
              onChange={(e) => setIsFirstYearInJapan(e.target.checked)}
              className="h-4 w-4 rounded border-gray-600 bg-gray-800 accent-accent"
            />
            <span>{t('firstYearLabel')}</span>
          </label>
          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-200 sm:min-h-0">
            <input
              type="checkbox"
              checked={isAge40OrOlder}
              onChange={(e) => setIsAge40OrOlder(e.target.checked)}
              className="h-4 w-4 rounded border-gray-600 bg-gray-800 accent-accent"
            />
            <span>{t('age40Label')}</span>
          </label>

          <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-gray-200 sm:min-h-0">
            <input
              type="checkbox"
              checked={hasSpouseDeduction}
              onChange={(e) => setHasSpouseDeduction(e.target.checked)}
              className="h-4 w-4 rounded border-gray-600 bg-gray-800 accent-accent"
            />
            <span>{t('spouseLabel')}</span>
          </label>

          <div>
            <label htmlFor="jp-dependents" className={fieldLabel}>
              {t('dependentsLabel')}
            </label>
            <div className="relative">
              <select
                id="jp-dependents"
                value={dependentsCount}
                onChange={(e) => setDependentsCount(Number(e.target.value))}
                className={`${fieldClass} appearance-none pr-9 font-mono tabular-nums`}
              >
                {[0, 1, 2, 3, 4, 5, 6].map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
              >
                <path
                  fillRule="evenodd"
                  d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          </div>

          <div>
            <label htmlFor="jp-ideco" className={fieldLabel}>
              {t('idecoLabel')}
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
              >
                ¥
              </span>
              <input
                id="jp-ideco"
                type="text"
                inputMode="numeric"
                value={idecoStr}
                onChange={(e) =>
                  setIdecoStr(formatInputWithCommas(e.target.value))
                }
                placeholder="0"
                className={yenInputClass}
              />
            </div>
            <p className="mt-1 text-xs text-muted">
              {taxYear >= 2027 ? t('idecoHint2027') : t('idecoHint')}
            </p>
          </div>

          <div>
            <label htmlFor="jp-health-rate" className={fieldLabel}>
              {t('healthRateLabel')}
            </label>
            <div className="relative">
              <input
                id="jp-health-rate"
                type="number"
                inputMode="decimal"
                step="0.005"
                min="0"
                max="15"
                value={healthRatePctStr}
                onChange={(e) => setHealthRatePctStr(e.target.value)}
                placeholder={DEFAULT_HEALTH_RATE_PCT}
                className={`${fieldClass} pr-8 font-mono tabular-nums`}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-sm text-muted"
              >
                %
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {HEALTH_RATE_PRESETS.map((preset) => {
                const active = healthRatePctStr === preset.value
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setHealthRatePctStr(preset.value)}
                    className={`rounded-full px-3 py-1 font-mono text-xs font-medium transition ${
                      active ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    {t(preset.key)}
                  </button>
                )
              })}
            </div>
            <p className="mt-1.5 text-xs text-muted">{t('healthRateHint')}</p>
          </div>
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
