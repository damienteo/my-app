import {
  calculateSgLifeExpectancy,
  classifySgBmi,
  type SgLifeExpectancyInput,
} from '../calculator'
import { SINGSTAT_HISTORY } from '../singstatData'

const BASE_INPUT: SgLifeExpectancyInput = {
  currentAge: 0,
  sex: 'total',
  useLifestyleModifiers: false,
  smoking: 'never',
  exercise: 'moderate',
  bmi: 'normal',
  hasHypertension: false,
  hasDiabetes: false,
  includeLongevityTrend: false,
}

describe('calculateSgLifeExpectancy', () => {
  it('matches official SingStat M810501 (2025) life expectancies at birth and age 65', () => {
    const total0 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 0,
      sex: 'total',
    })
    const male0 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 0,
      sex: 'male',
    })
    const female0 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 0,
      sex: 'female',
    })

    expect(total0.baseline.expectedTotalAge).toBe(83.9)
    expect(male0.baseline.expectedTotalAge).toBe(81.8)
    expect(female0.baseline.expectedTotalAge).toBe(86.0)

    const total65 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 65,
      sex: 'total',
    })
    const male65 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 65,
      sex: 'male',
    })
    const female65 = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 65,
      sex: 'female',
    })

    expect(total65.baseline.remainingYears).toBe(21.6)
    expect(male65.baseline.remainingYears).toBe(19.9)
    expect(female65.baseline.remainingYears).toBe(23.1)
  })

  it('produces monotonically decreasing survival curves starting at 100%', () => {
    const res = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 35,
      sex: 'male',
    })

    expect(res.survivalCurve[0]).toEqual({
      age: 35,
      baselinePct: 100,
      adjustedPct: 100,
    })
    for (let i = 1; i < res.survivalCurve.length; i += 1) {
      expect(res.survivalCurve[i].baselinePct).toBeLessThanOrEqual(
        res.survivalCurve[i - 1].baselinePct
      )
    }
    expect(res.deltaYears).toBe(0)
    expect(res.milestones.map((m) => m.age)).toEqual([75, 80, 85, 90, 95, 100])
  })

  it('adjusts lifespan directionally for smoking, exercise, chronic conditions, and longevity trend', () => {
    const healthy = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 35,
      sex: 'male',
      useLifestyleModifiers: true,
      smoking: 'never',
      exercise: 'active',
      bmi: 'normal',
    })
    expect(healthy.deltaYears).toBeGreaterThan(1)
    expect(healthy.adjusted.expectedTotalAge).toBeGreaterThan(
      healthy.baseline.expectedTotalAge
    )

    const highRisk = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 35,
      sex: 'male',
      useLifestyleModifiers: true,
      smoking: 'current',
      exercise: 'sedentary',
      bmi: 'obese',
      hasDiabetes: true,
    })
    expect(highRisk.deltaYears).toBeLessThan(-5)
    expect(highRisk.adjusted.expectedTotalAge).toBeLessThan(
      highRisk.baseline.expectedTotalAge
    )

    const withTrend = calculateSgLifeExpectancy({
      ...BASE_INPUT,
      currentAge: 35,
      sex: 'female',
      includeLongevityTrend: true,
    })
    expect(withTrend.adjusted.expectedTotalAge).toBeGreaterThan(
      withTrend.baseline.expectedTotalAge
    )
  })

  it('includes the full 1957–2025 SingStat historical series', () => {
    expect(SINGSTAT_HISTORY.length).toBeGreaterThanOrEqual(50)
    expect(SINGSTAT_HISTORY[0].year).toBe(1957)
    expect(SINGSTAT_HISTORY[SINGSTAT_HISTORY.length - 1].year).toBe(2025)
  })

  it('classifies BMI using Singapore HPB Asian thresholds (18.5 / 23.0 / 27.5)', () => {
    expect(classifySgBmi(170, 50)).toEqual({
      bmi: 17.3,
      category: 'underweight',
    })
    expect(classifySgBmi(170, 63)).toEqual({ bmi: 21.8, category: 'normal' })
    expect(classifySgBmi(170, 72)).toEqual({
      bmi: 24.9,
      category: 'overweight',
    })
    expect(classifySgBmi(170, 82)).toEqual({ bmi: 28.4, category: 'obese' })
    expect(classifySgBmi(0, 70)).toBeNull()
  })
})
