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
 * Compounds a Retirement Account balance for `years` at 4% base + extra
 * interest (2% on first $30k, 1% on next $30k).
 */
function compoundRa(initialBalance: number, years: number): number {
  let balance = initialBalance
  for (let year = 0; year < years; year += 1) {
    const baseInterest = balance * 0.04
    const highExtra = Math.min(balance, 30_000) * 0.02
    const lowExtra = Math.min(Math.max(0, balance - 30_000), 30_000) * 0.01
    balance += baseInterest + highExtra + lowExtra
  }
  return balance
}

const ANCHOR_BRS_RA65 = compoundRa(110_200, 10)
const ANCHOR_FRS_RA65 = compoundRa(220_400, 10)
const ANCHOR_ERS_RA65 = compoundRa(440_800, 10)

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
  /** Approximate age when cumulative payouts surpass the RA principal at payout start. */
  principalBreakEvenAge: number | null
  /** Approximate age when Escalating Plan cumulative payouts overtake Standard Plan. */
  escalatingCrossoverAge: number | null
  escalatingMilestones?: {
    at75: PayoutRange
    at85: PayoutRange
  }
}

function computePrincipalBreakEvenAge(
  raAtStart: number,
  monthlyMidpoint: number,
  plan: CpfLifePlan,
  startAge: number
): number | null {
  if (raAtStart <= 0 || monthlyMidpoint <= 0) return null
  let cumulative = 0
  for (let year = 0; year < 60; year += 1) {
    const annualPayout =
      plan === 'escalating'
        ? monthlyMidpoint * 12 * Math.pow(1 + ESCALATING_ANNUAL_GROWTH, year)
        : monthlyMidpoint * 12
    if (cumulative + annualPayout >= raAtStart) {
      const frac =
        annualPayout > 0 ? (raAtStart - cumulative) / annualPayout : 0
      return Math.round((startAge + year + frac) * 10) / 10
    }
    cumulative += annualPayout
  }
  return null
}

function computeEscalatingCrossoverAge(
  standardMonthlyMidpoint: number,
  startAge: number
): number | null {
  if (standardMonthlyMidpoint <= 0) return null
  const escMonthlyStart = standardMonthlyMidpoint * PLAN_MULTIPLIER.escalating
  let cumStd = 0
  let cumEsc = 0
  for (let year = 0; year < 60; year += 1) {
    const stdAnnual = standardMonthlyMidpoint * 12
    const escAnnual =
      escMonthlyStart * 12 * Math.pow(1 + ESCALATING_ANNUAL_GROWTH, year)
    const prevDiff = cumStd - cumEsc
    const nextDiff = cumStd + stdAnnual - (cumEsc + escAnnual)
    if (year > 0 && nextDiff <= 0) {
      const span = prevDiff - nextDiff
      const frac = span > 0 ? prevDiff / span : 0
      return Math.round((startAge + year + frac) * 10) / 10
    }
    cumStd += stdAnnual
    cumEsc += escAnnual
  }
  return null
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

  // Base curve is calibrated at age 65; CPF's up-to-7%/yr deferral factor
  // accounts for both extra compounding and shorter payout duration (65 -> startAge).
  const baseAt65 = interpolateBasePayoutAt65(safeRa)

  const deferralFactor = 1 + deferredYears * DEFERRAL_RATE_PER_YEAR
  const standardMidpoint = baseAt65 * PLAN_MULTIPLIER.standard * deferralFactor
  const midpoint = baseAt65 * PLAN_MULTIPLIER[plan] * deferralFactor
  const raAtStartAge = compoundRa(safeRa, deferredYears)
  const principalBreakEvenAge = belowAutoEnrolThreshold
    ? null
    : computePrincipalBreakEvenAge(raAtStartAge, midpoint, plan, startAge)
  const escalatingCrossoverAge = belowAutoEnrolThreshold
    ? null
    : computeEscalatingCrossoverAge(standardMidpoint, startAge)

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
    principalBreakEvenAge,
    escalatingCrossoverAge,
    ...(escalatingMilestones ? { escalatingMilestones } : {}),
  }
}
