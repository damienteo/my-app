'use client'

import React, { useEffect, useRef, useState } from 'react'
import { useTranslations } from 'next-intl'

import { Section } from '../../common'
import {
  focusRing,
  periodPillOff,
  periodPillOn,
  surfaceCard,
} from '../../common/classes'
import {
  calculateSgLifeExpectancy,
  classifySgBmi,
  type BmiCategory,
  type ExerciseLevel,
  type SgLifeExpectancyInput,
  type SgLifeExpectancyResult,
  type SgSex,
  type SmokingStatus,
} from '@/utils/sgLifeExpectancy/calculator'

interface UserInputProps {
  setResult: (result: SgLifeExpectancyResult) => void
}

const STORAGE_KEY = 'sg-life-expectancy-inputs-v1'

const fieldLabel = 'mb-1 block text-sm font-medium text-gray-300'
const instructionClass = 'mb-3.5 text-left text-xs leading-relaxed text-muted'
const fieldClass =
  'block min-h-11 w-full rounded-md border border-gray-600 bg-gray-800 px-3 py-2 text-base text-gray-200 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500 sm:min-h-0 sm:text-sm'

const DEFAULT_INPUT: SgLifeExpectancyInput = {
  currentAge: 32,
  sex: 'male',
  useLifestyleModifiers: false,
  smoking: 'never',
  exercise: 'moderate',
  bmi: 'normal',
  hasHypertension: false,
  hasDiabetes: false,
  includeLongevityTrend: false,
}

interface PresetItem {
  id: 'male35' | 'female35' | 'retire65' | 'healthy35'
  input: SgLifeExpectancyInput
}

const PRESETS: PresetItem[] = [
  {
    id: 'male35',
    input: { ...DEFAULT_INPUT, currentAge: 35, sex: 'male' },
  },
  {
    id: 'female35',
    input: { ...DEFAULT_INPUT, currentAge: 35, sex: 'female' },
  },
  {
    id: 'retire65',
    input: { ...DEFAULT_INPUT, currentAge: 65, sex: 'total' },
  },
  {
    id: 'healthy35',
    input: {
      ...DEFAULT_INPUT,
      currentAge: 35,
      sex: 'male',
      useLifestyleModifiers: true,
      smoking: 'never',
      exercise: 'active',
      bmi: 'normal',
      includeLongevityTrend: true,
    },
  },
]

const UserInput: React.FunctionComponent<UserInputProps> = ({ setResult }) => {
  const t = useTranslations('SgLifeExpectancyPage.userInput')

  const [input, setInput] = useState<SgLifeExpectancyInput>(DEFAULT_INPUT)
  const [ageStr, setAgeStr] = useState<string>(String(DEFAULT_INPUT.currentAge))
  const [heightCmStr, setHeightCmStr] = useState<string>('')
  const [weightKgStr, setWeightKgStr] = useState<string>('')
  const [error, setError] = useState<string | null>(null)
  const hasLoadedStorage = useRef(false)

  const computedBmi = classifySgBmi(
    Number.parseFloat(heightCmStr),
    Number.parseFloat(weightKgStr)
  )

  const handleHeightWeightChange = (nextHeight: string, nextWeight: string) => {
    setHeightCmStr(nextHeight)
    setWeightKgStr(nextWeight)
    const res = classifySgBmi(
      Number.parseFloat(nextHeight),
      Number.parseFloat(nextWeight)
    )
    if (res) {
      setInput((prev) => ({ ...prev, bmi: res.category }))
    }
  }

  useEffect(() => {
    let cancelled = false
    void Promise.resolve().then(() => {
      if (cancelled) return
      try {
        const raw = window.sessionStorage.getItem(STORAGE_KEY)
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<SgLifeExpectancyInput>
          const restored: SgLifeExpectancyInput = {
            currentAge:
              typeof parsed.currentAge === 'number' &&
              parsed.currentAge >= 0 &&
              parsed.currentAge <= 99
                ? parsed.currentAge
                : DEFAULT_INPUT.currentAge,
            sex:
              parsed.sex === 'male' ||
              parsed.sex === 'female' ||
              parsed.sex === 'total'
                ? parsed.sex
                : DEFAULT_INPUT.sex,
            useLifestyleModifiers: Boolean(parsed.useLifestyleModifiers),
            smoking:
              parsed.smoking === 'never' ||
              parsed.smoking === 'former' ||
              parsed.smoking === 'current'
                ? parsed.smoking
                : DEFAULT_INPUT.smoking,
            exercise:
              parsed.exercise === 'sedentary' ||
              parsed.exercise === 'moderate' ||
              parsed.exercise === 'active'
                ? parsed.exercise
                : DEFAULT_INPUT.exercise,
            bmi:
              parsed.bmi === 'underweight' ||
              parsed.bmi === 'normal' ||
              parsed.bmi === 'overweight' ||
              parsed.bmi === 'obese'
                ? parsed.bmi
                : DEFAULT_INPUT.bmi,
            hasHypertension: Boolean(parsed.hasHypertension),
            hasDiabetes: Boolean(parsed.hasDiabetes),
            includeLongevityTrend: Boolean(parsed.includeLongevityTrend),
          }
          setInput(restored)
          setAgeStr(String(restored.currentAge))
        }
      } catch {
        // Ignore storage errors
      } finally {
        hasLoadedStorage.current = true
      }
    })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const parsedAge = Number.parseInt(ageStr, 10)
      if (!Number.isFinite(parsedAge) || parsedAge < 0 || parsedAge > 99) {
        setError(t('ageError'))
        return
      }
      setError(null)
      const nextInput: SgLifeExpectancyInput = {
        ...input,
        currentAge: parsedAge,
      }
      setResult(calculateSgLifeExpectancy(nextInput))

      if (hasLoadedStorage.current) {
        try {
          window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(nextInput))
        } catch {
          // Ignore quota errors
        }
      }
    }, 100)
    return () => window.clearTimeout(timer)
  }, [ageStr, input, setResult, t])

  const applyPreset = (preset: SgLifeExpectancyInput) => {
    setInput(preset)
    setAgeStr(String(preset.currentAge))
    setError(null)
  }

  return (
    <form
      onSubmit={(e) => e.preventDefault()}
      className={`text-left text-gray-300 ${surfaceCard} p-5 sm:p-6`}
    >
      {/* Quick Presets + Reset */}
      <div className="mb-5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
            {t('presetsLabel')}
          </span>
          <button
            type="button"
            onClick={() => applyPreset(DEFAULT_INPUT)}
            className={`rounded px-1.5 py-0.5 text-xs text-muted transition hover:text-ink ${focusRing}`}
          >
            {t('resetButton')}
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset.input)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${periodPillOff} ${focusRing}`}
            >
              {t(`preset_${preset.id}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Section A: Official Baseline */}
      <Section>
        <h2 className="mb-1 text-base font-semibold text-ink">
          {t('baselineSection')}
        </h2>
        <p className={instructionClass}>{t('baselineHelp')}</p>

        <div className="space-y-4">
          <div>
            <label htmlFor="sg-le-age" className={fieldLabel}>
              {t('currentAgeLabel')}
            </label>
            <input
              id="sg-le-age"
              type="number"
              min={0}
              max={99}
              value={ageStr}
              onChange={(e) => setAgeStr(e.target.value)}
              className={`${fieldClass} font-mono tabular-nums`}
            />
            {error && <p className="mt-1.5 text-xs text-down">{error}</p>}
          </div>

          <div>
            <p className={fieldLabel}>{t('sexLabel')}</p>
            <div
              role="group"
              aria-label={t('sexLabel')}
              className="grid grid-cols-3 gap-1.5"
            >
              {(['male', 'female', 'total'] as SgSex[]).map((sex) => (
                <button
                  key={sex}
                  type="button"
                  aria-pressed={input.sex === sex}
                  onClick={() => setInput((prev) => ({ ...prev, sex }))}
                  className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-semibold transition sm:min-h-0 ${
                    input.sex === sex ? periodPillOn : periodPillOff
                  } ${focusRing}`}
                >
                  {t(`sex_${sex}`)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Section>

      <div className="my-5 border-t border-raised" />

      {/* Section B: Optional Lifestyle & Health Modifiers */}
      <Section>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">
            {t('lifestyleSection')}
          </h2>
          <button
            type="button"
            role="switch"
            aria-checked={input.useLifestyleModifiers}
            onClick={() =>
              setInput((prev) => ({
                ...prev,
                useLifestyleModifiers: !prev.useLifestyleModifiers,
              }))
            }
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              input.useLifestyleModifiers ? periodPillOn : periodPillOff
            } ${focusRing}`}
          >
            {input.useLifestyleModifiers ? t('toggleOn') : t('toggleOff')}
          </button>
        </div>
        <p className={instructionClass}>{t('lifestyleHelp')}</p>

        {input.useLifestyleModifiers && (
          <div className="space-y-4">
            <div>
              <p className={fieldLabel}>{t('smokingLabel')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['never', 'former', 'current'] as SmokingStatus[]).map(
                  (s) => (
                    <button
                      key={s}
                      type="button"
                      aria-pressed={input.smoking === s}
                      onClick={() =>
                        setInput((prev) => ({ ...prev, smoking: s }))
                      }
                      className={`min-h-10 rounded-lg px-2 py-1.5 text-xs font-medium transition sm:min-h-0 ${
                        input.smoking === s ? periodPillOn : periodPillOff
                      } ${focusRing}`}
                    >
                      {t(`smoking_${s}`)}
                    </button>
                  )
                )}
              </div>
              <p className="mt-1 text-[11px] text-muted">{t('smokingNphs')}</p>
            </div>

            <div>
              <p className={fieldLabel}>{t('exerciseLabel')}</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['sedentary', 'moderate', 'active'] as ExerciseLevel[]).map(
                  (ex) => (
                    <button
                      key={ex}
                      type="button"
                      aria-pressed={input.exercise === ex}
                      onClick={() =>
                        setInput((prev) => ({ ...prev, exercise: ex }))
                      }
                      className={`min-h-11 rounded-lg px-2 py-1.5 text-center transition sm:min-h-0 ${
                        input.exercise === ex ? periodPillOn : periodPillOff
                      } ${focusRing}`}
                    >
                      <span className="block text-xs font-medium">
                        {t(`exercise_${ex}`)}
                      </span>
                      <span className="mt-0.5 block font-mono text-[10px] opacity-80">
                        {t(`exercise_${ex}_sub`)}
                      </span>
                    </button>
                  )
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                {t('exerciseHint')}
              </p>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-gray-300">
                  {t('bmiLabel')}
                </p>
                {computedBmi && (
                  <span className="rounded bg-accent/15 px-1.5 py-0.5 font-mono text-[11px] text-accent-text">
                    BMI {computedBmi.bmi.toFixed(1)}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
                {(
                  [
                    'underweight',
                    'normal',
                    'overweight',
                    'obese',
                  ] as BmiCategory[]
                ).map((b) => (
                  <button
                    key={b}
                    type="button"
                    aria-pressed={input.bmi === b}
                    onClick={() => {
                      setHeightCmStr('')
                      setWeightKgStr('')
                      setInput((prev) => ({ ...prev, bmi: b }))
                    }}
                    className={`min-h-11 rounded-lg px-2 py-1.5 text-center transition sm:min-h-0 ${
                      input.bmi === b ? periodPillOn : periodPillOff
                    } ${focusRing}`}
                  >
                    <span className="block text-xs font-medium">
                      {t(`bmi_${b}`)}
                    </span>
                    <span className="mt-0.5 block font-mono text-[10px] opacity-80">
                      {t(`bmi_${b}_range`)}
                    </span>
                  </button>
                ))}
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-lg bg-canvas/50 p-2.5 ring-1 ring-raised">
                <div>
                  <label
                    htmlFor="sg-le-height"
                    className="mb-1 block text-[11px] text-muted"
                  >
                    {t('heightLabel')}
                  </label>
                  <input
                    id="sg-le-height"
                    type="number"
                    min={80}
                    max={250}
                    placeholder="170"
                    value={heightCmStr}
                    onChange={(e) =>
                      handleHeightWeightChange(e.target.value, weightKgStr)
                    }
                    className={`${fieldClass} py-1.5 font-mono text-xs tabular-nums`}
                  />
                </div>
                <div>
                  <label
                    htmlFor="sg-le-weight"
                    className="mb-1 block text-[11px] text-muted"
                  >
                    {t('weightLabel')}
                  </label>
                  <input
                    id="sg-le-weight"
                    type="number"
                    min={20}
                    max={300}
                    placeholder="65"
                    value={weightKgStr}
                    onChange={(e) =>
                      handleHeightWeightChange(heightCmStr, e.target.value)
                    }
                    className={`${fieldClass} py-1.5 font-mono text-xs tabular-nums`}
                  />
                </div>
              </div>
              <p className="mt-1 text-[11px] text-muted">{t('bmiHpbNote')}</p>
            </div>

            <div>
              <p className={fieldLabel}>{t('conditionsLabel')}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-gray-200">
                  <input
                    type="checkbox"
                    checked={input.hasHypertension}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        hasHypertension: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-gray-600 bg-gray-800 accent-blue-500"
                  />
                  {t('hypertension')}
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-gray-200">
                  <input
                    type="checkbox"
                    checked={input.hasDiabetes}
                    onChange={(e) =>
                      setInput((prev) => ({
                        ...prev,
                        hasDiabetes: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-gray-600 bg-gray-800 accent-blue-500"
                  />
                  {t('diabetes')}
                </label>
              </div>
              <p className="mt-1.5 text-[11px] text-muted">
                {t('conditionsNphs')}
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 rounded-lg bg-canvas/50 p-3 ring-1 ring-raised">
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-gray-200">
            <input
              type="checkbox"
              checked={input.includeLongevityTrend}
              onChange={(e) =>
                setInput((prev) => ({
                  ...prev,
                  includeLongevityTrend: e.target.checked,
                }))
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-gray-600 bg-gray-800 accent-blue-500"
            />
            <span>
              <span className="font-medium text-ink">
                {t('longevityTrendLabel')}
              </span>
              <span className="mt-0.5 block text-[11px] leading-relaxed text-muted">
                {t('longevityTrendHint')}
              </span>
            </span>
          </label>
        </div>
      </Section>
    </form>
  )
}

export default UserInput
