import {
  SG_HALE_RATIO,
  SINGSTAT_DATA_YEAR,
  SINGSTAT_MX_2025,
} from './singstatData'

export type SgSex = 'male' | 'female' | 'total'
export type SmokingStatus = 'never' | 'former' | 'current'
export type ExerciseLevel = 'sedentary' | 'moderate' | 'active'
export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese'

export interface SgLifeExpectancyInput {
  /** Current age in years (0–99). */
  currentAge: number
  /** Resident sex category from SingStat Complete Life Tables. */
  sex: SgSex
  /** Whether to apply optional lifestyle & health hazard-ratio modifiers. */
  useLifestyleModifiers: boolean
  smoking: SmokingStatus
  exercise: ExerciseLevel
  bmi: BmiCategory
  hasHypertension: boolean
  hasDiabetes: boolean
  /** Optional conservative cohort longevity improvement (~1.0%/yr mortality decline). */
  includeLongevityTrend: boolean
}

export interface SurvivalPoint {
  age: number
  baselinePct: number
  adjustedPct: number
}

export interface MilestoneProbability {
  age: number
  baselinePct: number
  adjustedPct: number
}

export interface LifeTableSummary {
  remainingYears: number
  expectedTotalAge: number
  healthyTotalAge: number
  lateLifeCareYears: number
  medianAge: number
  /** Age 75% of peers survive to (earlier quartile). */
  p75SurvivalAge: number
  /** Age 25% of peers survive to (1-in-4 longevity planning horizon). */
  p25SurvivalAge: number
}

export interface SgLifeExpectancyResult {
  dataYear: number
  currentAge: number
  sex: SgSex
  useLifestyleModifiers: boolean
  includeLongevityTrend: boolean
  combinedHazardRatio: number
  baseline: LifeTableSummary
  adjusted: LifeTableSummary
  deltaYears: number
  survivalCurve: SurvivalPoint[]
  milestones: MilestoneProbability[]
}

/**
 * Evidence-based relative hazard ratio multipliers calibrated around Singapore's
 * population average (1.0 = population baseline).
 */
export const LIFESTYLE_HAZARD_RATIOS = {
  smoking: {
    never: 0.92,
    former: 1.12,
    current: 1.85,
  },
  exercise: {
    sedentary: 1.18,
    moderate: 0.92,
    active: 0.8,
  },
  bmi: {
    underweight: 1.22,
    normal: 0.96,
    overweight: 1.06,
    obese: 1.32,
  },
  hypertension: 1.25,
  diabetes: 1.55,
} as const

const MAX_TABLE_AGE = 110
const ANNUAL_MORTALITY_IMPROVEMENT = 0.01 // 1%/yr conservative cohort improvement
const MAX_IMPROVEMENT_YEARS = 30
const MILESTONE_AGES = [75, 80, 85, 90, 95, 100] as const

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min
  return Math.max(min, Math.min(max, val))
}

function round1(val: number): number {
  return Math.round(val * 10) / 10
}

/**
 * Computes BMI and classifies it using Singapore Health Promotion Board (HPB)
 * Asian BMI risk thresholds:
 * - Underweight: < 18.5
 * - Normal (Low Risk): 18.5 – 22.9
 * - Overweight (Moderate Risk): 23.0 – 27.4
 * - Obese (High Risk): >= 27.5
 */
export function classifySgBmi(
  heightCm: number,
  weightKg: number
): { bmi: number; category: BmiCategory } | null {
  if (
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm < 80 ||
    heightCm > 250 ||
    weightKg < 20 ||
    weightKg > 300
  ) {
    return null
  }
  const heightM = heightCm / 100
  const bmi = round1(weightKg / (heightM * heightM))
  let category: BmiCategory = 'normal'
  if (bmi < 18.5) category = 'underweight'
  else if (bmi < 23.0) category = 'normal'
  else if (bmi < 27.5) category = 'overweight'
  else category = 'obese'
  return { bmi, category }
}

export function computeHazardRatio(input: SgLifeExpectancyInput): number {
  if (!input.useLifestyleModifiers) return 1
  let hr =
    LIFESTYLE_HAZARD_RATIOS.smoking[input.smoking] *
    LIFESTYLE_HAZARD_RATIOS.exercise[input.exercise] *
    LIFESTYLE_HAZARD_RATIOS.bmi[input.bmi]
  if (input.hasHypertension) hr *= LIFESTYLE_HAZARD_RATIOS.hypertension
  if (input.hasDiabetes) hr *= LIFESTYLE_HAZARD_RATIOS.diabetes
  return Math.round(clamp(hr, 0.45, 4.0) * 1000) / 1000
}

function interpolateCrossingAge(
  survByAge: Array<{ age: number; survival: number }>,
  threshold: number
): number {
  for (let i = 1; i < survByAge.length; i += 1) {
    const prev = survByAge[i - 1]
    const curr = survByAge[i]
    if (curr.survival <= threshold) {
      const span = prev.survival - curr.survival
      const frac = span > 0 ? (prev.survival - threshold) / span : 0
      return round1(prev.age + frac)
    }
  }
  return survByAge[survByAge.length - 1]?.age ?? MAX_TABLE_AGE
}

function buildCohortMetrics(
  baseMx: readonly number[],
  currentAge: number,
  sex: SgSex,
  hazardRatio: number,
  includeLongevityTrend: boolean
): {
  summary: LifeTableSummary
  survByAge: Array<{ age: number; survival: number }>
} {
  const survByAge: Array<{ age: number; survival: number }> = [
    { age: currentAge, survival: 1 },
  ]
  let lx = 1
  let remainingYears = 0

  for (let age = currentAge; age <= MAX_TABLE_AGE; age += 1) {
    const yearsAhead = Math.min(MAX_IMPROVEMENT_YEARS, age - currentAge)
    const trendFactor = includeLongevityTrend
      ? Math.pow(1 - ANNUAL_MORTALITY_IMPROVEMENT, yearsAhead)
      : 1
    const mx = Math.max(
      0,
      (baseMx[age] ?? baseMx[MAX_TABLE_AGE]) * hazardRatio * trendFactor
    )
    const qx = age === MAX_TABLE_AGE ? 1 : 1 - Math.exp(-mx)
    const ax = age === 0 ? 0.1 : 0.5
    remainingYears += lx * (1 - qx + ax * qx)
    lx *= 1 - qx
    if (age + 1 <= MAX_TABLE_AGE) {
      survByAge.push({ age: age + 1, survival: Math.max(0, lx) })
    }
  }

  const expectedTotalAge = round1(currentAge + remainingYears)
  const haleRatio = SG_HALE_RATIO[sex]
  // Healthy lifespan scales proportionally, floored at currentAge
  const healthyTotalAge = round1(
    Math.max(
      currentAge,
      Math.min(expectedTotalAge, expectedTotalAge * haleRatio)
    )
  )
  const lateLifeCareYears = round1(
    Math.max(0, expectedTotalAge - healthyTotalAge)
  )

  return {
    survByAge,
    summary: {
      remainingYears: round1(remainingYears),
      expectedTotalAge,
      healthyTotalAge,
      lateLifeCareYears,
      medianAge: interpolateCrossingAge(survByAge, 0.5),
      p75SurvivalAge: interpolateCrossingAge(survByAge, 0.75),
      p25SurvivalAge: interpolateCrossingAge(survByAge, 0.25),
    },
  }
}

export function calculateSgLifeExpectancy(
  rawInput: SgLifeExpectancyInput
): SgLifeExpectancyResult {
  const currentAge = Math.round(clamp(rawInput.currentAge, 0, 99))
  const sex: SgSex =
    rawInput.sex === 'male' || rawInput.sex === 'female'
      ? rawInput.sex
      : 'total'
  const baseMx = SINGSTAT_MX_2025[sex]

  const combinedHazardRatio = computeHazardRatio({
    ...rawInput,
    currentAge,
    sex,
  })

  const baselineCohort = buildCohortMetrics(baseMx, currentAge, sex, 1, false)
  const adjustedCohort = buildCohortMetrics(
    baseMx,
    currentAge,
    sex,
    combinedHazardRatio,
    rawInput.includeLongevityTrend
  )

  const baseMap = new Map(
    baselineCohort.survByAge.map((p) => [p.age, p.survival])
  )
  const adjMap = new Map(
    adjustedCohort.survByAge.map((p) => [p.age, p.survival])
  )

  const chartEndAge = Math.max(100, currentAge + 1)
  const survivalCurve: SurvivalPoint[] = []
  for (let age = currentAge; age <= chartEndAge; age += 1) {
    survivalCurve.push({
      age,
      baselinePct: round1((baseMap.get(age) ?? 0) * 100),
      adjustedPct: round1((adjMap.get(age) ?? 0) * 100),
    })
  }

  const milestones: MilestoneProbability[] = MILESTONE_AGES.filter(
    (age) => age > currentAge
  ).map((age) => ({
    age,
    baselinePct: round1((baseMap.get(age) ?? 0) * 100),
    adjustedPct: round1((adjMap.get(age) ?? 0) * 100),
  }))

  const deltaYears = round1(
    adjustedCohort.summary.expectedTotalAge -
      baselineCohort.summary.expectedTotalAge
  )

  return {
    dataYear: SINGSTAT_DATA_YEAR,
    currentAge,
    sex,
    useLifestyleModifiers: rawInput.useLifestyleModifiers,
    includeLongevityTrend: rawInput.includeLongevityTrend,
    combinedHazardRatio,
    baseline: baselineCohort.summary,
    adjusted: adjustedCohort.summary,
    deltaYears,
    survivalCurve,
    milestones,
  }
}
