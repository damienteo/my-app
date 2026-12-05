/**
 * Illustrative CPF LIFE monthly payout estimator.
 *
 * Calibrated to CPF Board's published 2026 CPF LIFE Standard Plan reference
 * payouts (male member, payout start age 65):
 * - BRS ($110,200 at 55): ~$950/mo
 * - FRS ($220,400 at 55): ~$1,780/mo
 * - ERS ($440,800 at 55): ~$3,440/mo
 * https://www.cpf.gov.sg/member/retirement-income/monthly-payouts/cpf-life
 *
 * Deferring payout start past age 65 increases monthly payouts by up to 7%
 * per year deferred (up to age 70).
 * https://www.cpf.gov.sg/member/faq/retirement-income/monthly-payouts/cpf-life/how-much-higher-will-my-cpf-life-monthly-payouts-be-if-i-defer-my-payout-start-age
 */

export type CpfLifePlan = 'standard' | 'escalating' | 'basic'

export type CpfLifeStartAge = 65 | 66 | 67 | 68 | 69 | 70

export const CPF_LIFE_MIN_AUTO_ENROL_RA = 60_000
export const DEFAULT_INFLATION_RATE = 0.025
const BAND_HALF_WIDTH = 0.06
const DEFERRAL_RATE_PER_YEAR = 0.07
const ESCALATING_ANNUAL_GROWTH = 0.02

/**
 * Compounds a 2026 age-55 Retirement Sum over 10 years (age 55 to 65) at 4%
 * base + extra interest (2% on first $30k, 1% on next $30k) to obtain its
 * age-65 RA equivalent for calibrating the 2026 payout curve.
 */
function compoundRa55To65(raAt55: number): number {
  let balance = raAt55
  for (let year = 0; year < 10; year += 1) {
    const baseInterest = balance * 0.04
    const highExtra = Math.min(balance, 30_000) * 0.02
    const lowExtra = Math.min(Math.max(0, balance - 30_000), 30_000) * 0.01
    balance += baseInterest + highExtra + lowExtra
  }
  return balance
}

const ANCHOR_BRS_RA65 = compoundRa55To65(110_200)
const ANCHOR_FRS_RA65 = compoundRa55To65(220_400)
const ANCHOR_ERS_RA65 = compoundRa55To65(440_800)

const ANCHOR_POINTS: ReadonlyArray<{ ra65: number; payout: number }> = [
  { ra65: 0, payout: 0 },
  { ra65: ANCHOR_BRS_RA65, payout: 950 },
  { ra65: ANCHOR_FRS_RA65, payout: 1780 },
  { ra65: ANCHOR_ERS_RA65, payout: 3440 },
]

const PLAN_MULTIPLIER: Record<CpfLifePlan, number> = {
  standard: 1.0,
  escalating: 0.8,
  basic: 0.9,
}

function roundToTen(value: number): number {
  return Math.max(0, Math.round(value / 10) * 10)
}

function interpolateBasePayoutAt65(raAt65: number): number {
  if (raAt65 <= 0) return 0

  for (let i = 1; i < ANCHOR_POINTS.length; i += 1) {
    const prev = ANCHOR_POINTS[i - 1]
    const curr = ANCHOR_POINTS[i]
    if (raAt65 <= curr.ra65) {
      const ratio = (raAt65 - prev.ra65) / (curr.ra65 - prev.ra65)
      return prev.payout + ratio * (curr.payout - prev.payout)
    }
  }

  // Above ERS equivalent, extrapolate using the FRS -> ERS marginal rate
  const frs = ANCHOR_POINTS[2]
  const ers = ANCHOR_POINTS[3]
  const marginalSlope = (ers.payout - frs.payout) / (ers.ra65 - frs.ra65)
  return ers.payout + (raAt65 - ers.ra65) * marginalSlope
}

export interface EstimateCpfLifeParams {
  raAt65: number
  plan: CpfLifePlan
  startAge: CpfLifeStartAge
  yearsToAge65: number
  inflationRate?: number
}

export interface PayoutRange {
  low: number
  high: number
}

export interface CpfLifeEstimate {
  belowAutoEnrolThreshold: boolean
  nominal: PayoutRange
  todayDollars: PayoutRange
  yearsToStartAge: number
  escalatingMilestones?: {
    at75: PayoutRange
    at85: PayoutRange
  }
}

export function estimateCpfLifePayout({
  raAt65,
  plan,
  startAge,
  yearsToAge65,
  inflationRate = DEFAULT_INFLATION_RATE,
}: EstimateCpfLifeParams): CpfLifeEstimate {
  const safeRa = Math.max(0, raAt65)
  const deferredYears = Math.max(0, Math.min(5, startAge - 65))
  const totalYearsToStart = Math.max(0, yearsToAge65) + deferredYears
  const belowAutoEnrolThreshold = safeRa < CPF_LIFE_MIN_AUTO_ENROL_RA

  // Compound RA through any deferred years (65 -> startAge) at 4% base
  const raAtStartAge = safeRa * Math.pow(1.04, deferredYears)
  // Base curve is calibrated at age 65; deferral factor covers 65 -> startAge
  const baseAt65 = interpolateBasePayoutAt65(safeRa)
  void raAtStartAge

  const deferralFactor = 1 + deferredYears * DEFERRAL_RATE_PER_YEAR
  const midpoint = baseAt65 * PLAN_MULTIPLIER[plan] * deferralFactor

  const nominalLow = roundToTen(midpoint * (1 - BAND_HALF_WIDTH))
  const nominalHigh = roundToTen(midpoint * (1 + BAND_HALF_WIDTH))

  const inflationDiscount = Math.pow(1 + inflationRate, totalYearsToStart)
  const realLow = roundToTen(nominalLow / inflationDiscount)
  const realHigh = roundToTen(nominalHigh / inflationDiscount)

  let escalatingMilestones: CpfLifeEstimate['escalatingMilestones']
  if (plan === 'escalating') {
    const yearsTo75 = Math.max(0, 75 - startAge)
    const yearsTo85 = Math.max(0, 85 - startAge)
    const factor75 = Math.pow(1 + ESCALATING_ANNUAL_GROWTH, yearsTo75)
    const factor85 = Math.pow(1 + ESCALATING_ANNUAL_GROWTH, yearsTo85)
    escalatingMilestones = {
      at75: {
        low: roundToTen(nominalLow * factor75),
        high: roundToTen(nominalHigh * factor75),
      },
      at85: {
        low: roundToTen(nominalLow * factor85),
        high: roundToTen(nominalHigh * factor85),
      },
    }
  }

  return {
    belowAutoEnrolThreshold,
    nominal: { low: nominalLow, high: nominalHigh },
    todayDollars: { low: realLow, high: realHigh },
    yearsToStartAge: totalYearsToStart,
    ...(escalatingMilestones ? { escalatingMilestones } : {}),
  }
}
