export type NenkinEnrollmentType = 'kosei' | 'kokumin'

export interface NenkinInput {
  /** Current age in years (20–69). */
  currentAge: number
  /** Age when stopping contributions (currentAge–70). */
  retirementAge: number
  /** Past months paid into Kokumin Nenkin only (Category 1 / 3, without Kosei Nenkin). */
  pastKokuminOnlyMonths: number
  /** Past months paid into Kosei Nenkin (Category 2 employee — counts toward both Tier 1 & Tier 2). */
  pastKoseiMonths: number
  /** Historical average annual gross salary (JPY, incl. bonuses) during past Kosei Nenkin months. */
  pastAvgAnnualSalary: number
  /** Future enrollment category from currentAge to retirementAge. */
  futureEnrollment: NenkinEnrollmentType
  /** Current / expected annual gross salary (JPY, incl. bonuses) for future Kosei Nenkin years. */
  futureAnnualSalary: number
  /** Optional annual bonus in JPY (included within futureAnnualSalary; capped separately at ¥1.5M × 2/yr). */
  futureAnnualBonus?: number
  /** Optional annual salary growth rate in % (e.g. 2 for 2%/yr). */
  annualSalaryGrowthPct?: number
  /** Age to start receiving pension benefits (60–75; standard is 65). */
  claimingAge: number
}

export interface NenkinPayoutBreakdown {
  kokuminAnnual: number
  koseiAnnual: number
  totalAnnual: number
  kokuminMonthly: number
  koseiMonthly: number
  totalMonthly: number
}

export interface NenkinClaimingOption {
  age: number
  adjustmentPct: number
  monthlyTotal: number
  annualTotal: number
  cumulativeAt85: number
  cumulativeAt90: number
}

export interface NenkinLumpSumMilestone {
  /** Contribution tenure in years (1, 2, 3, 4, 5+). */
  years: number
  months: number
  isMaxCap: boolean
  /** Estimated employee-side Nenkin contributions paid over this tenure (JPY). */
  estimatedPaidIn: number
  /** Gross statutory Lump-Sum Withdrawal amount (JPY). */
  grossAmount: number
  /** 20.42% withholding tax on Kosei Nenkin (reclaimable via tax rep); ¥0 on Kokumin. */
  withholdingTax: number
  /** Initial deposit received before reclaiming the 20.42% withholding tax. */
  initialNetAmount: number
}

export interface NenkinNetBreakdown {
  grossAnnual: number
  publicPensionDeduction: number
  pensionIncome: number
  nationalHealthInsurance: number
  nursingCareInsurance: number
  incomeTax: number
  residentTax: number
  totalDeductionsAnnual: number
  netAnnual: number
  netMonthly: number
  effectiveDeductionPct: number
}

export interface NenkinResult {
  currentAge: number
  retirementAge: number
  claimingAge: number
  futureEnrollment: NenkinEnrollmentType
  /** Total qualifying months across Kokumin + Kosei Nenkin (eligibility requires >= 120). */
  totalQualifyingMonths: number
  /** Tier 1 payable months (capped at 480). */
  tier1PayableMonths: number
  /** Total Tier 2 Kosei Nenkin months (past + future up to age 70). */
  totalKoseiMonths: number
  isEligible: boolean
  monthsShortOfEligibility: number
  /** Weighted average capped standard monthly remuneration (JPY/mo) across all Kosei months. */
  avgStandardMonthlyRemuneration: number
  /** Benefit amounts at standard claiming age 65 (100%). */
  baseAt65: NenkinPayoutBreakdown
  /** Early (-0.4%/mo) or deferred (+0.7%/mo) adjustment percentage (e.g. -24, 0, +42, +84). */
  adjustmentPct: number
  /** Benefit amounts at the selected claimingAge. */
  adjusted: NenkinPayoutBreakdown
  /** Estimated net take-home pension after Tokyo NHI, Nursing Care, Income & Resident Tax. */
  netTakeHome: NenkinNetBreakdown
  /** Side-by-side comparison for claiming at 60, 65, 70, and 75. */
  claimingComparison: NenkinClaimingOption[]
  /** Foreign-resident Lump-Sum Withdrawal (脱退一時金) estimates at 1–5+ year milestones. */
  lumpSumMilestones: NenkinLumpSumMilestone[]
  /** Estimated past employee-side Nenkin contributions paid so far. */
  estimatedPastContributions: number
  /** Estimated total future employee-side Nenkin contributions until retirementAge. */
  estimatedFutureContributions: number
  /** Estimated total employee-side Nenkin contributions (past + future). */
  estimatedTotalContributions: number
  /** Weighted average monthly employee-side Nenkin contribution across all qualifying months. */
  avgMonthlyContribution: number
  /** Approximate age when cumulative gross payouts surpass total employee-side contributions (null if ineligible or zero contributions). */
  breakEvenAge: number | null
}

/**
 * Official FY2026 (令和8年度) Japan Pension Service (日本年金機構) parameters.
 */
export const NENKIN_CONSTANTS = {
  /** Full annual Kokumin Nenkin (老齢基礎年金) for 480 months (FY2026, born on/after Apr 2, 1956). */
  kokuminFullAnnual2026: 847_300,
  /** Maximum payable months for Tier 1 Kokumin Nenkin (40 years). */
  kokuminMaxMonths: 480,
  /** Minimum qualifying months required to receive Old-Age Pension (10 years). */
  minQualifyingMonths: 120,
  /** Post-April 2003 Kosei Nenkin (老齢厚生年金) statutory accrual multiplier per month. */
  koseiMultiplier: 5.481 / 1_000,
  /** FY2026 cumulative revaluation / macroeconomic slide factor calibrated to MHLW's published FY2026 model pension (¥96,063/mo Tier 2 at ¥455k/mo × 40 yrs). */
  koseiRevaluationFactor2026: 0.963,
  /** Statutory Standard Monthly Remuneration cap schedule (2025 Pension Reform Act). */
  koseiMonthlyRemunerationCap2026: 650_000,
  koseiMonthlyRemunerationCap2027: 680_000, // From Sep 2027
  koseiMonthlyRemunerationCap2028: 710_000, // From Sep 2028
  koseiMonthlyRemunerationCap2029: 750_000, // From Sep 2029 onward
  /** Typical annual standard bonus cap (¥1.5M/payout × 2 payouts/yr). */
  koseiAnnualBonusCap: 3_000_000,
  /** Combined annual remuneration cap once ¥750k/mo ceiling is fully phased in (2030+). */
  koseiAnnualCombinedCap2030: 750_000 * 12 + 3_000_000,
  /** Employee share of Kosei Nenkin contribution rate (18.3% / 2). */
  koseiEmployeeRate: 0.0915,
  /** FY2026 monthly flat Kokumin Nenkin premium (Category 1 self-employed). */
  kokuminMonthlyPremium2026: 17_920,
  /** Early claiming reduction per month before age 65 (0.4%/mo, max -24% at 60). */
  earlyReductionPerMonth: 0.004,
  /** Deferred claiming increase per month after age 65 (0.7%/mo, max +84% at 75). */
  deferredIncreasePerMonth: 0.007,
  /** Statutory withholding tax rate on Kosei Nenkin Lump-Sum Withdrawal (reclaimable). */
  lumpSumKoseiWithholdingRate: 0.2042,
  /** Maximum countable months for Lump-Sum Withdrawal (60 months / 5 years since Apr 2021). */
  lumpSumMaxMonths: 60,
  standardClaimingAge: 65,
  minClaimingAge: 60,
  maxClaimingAge: 75,
  kokuminMaxAge: 60,
  koseiMaxAge: 70,
} as const

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min
  return Math.max(min, Math.min(max, val))
}

/**
 * Returns the early/deferred claiming adjustment multiplier (e.g. 0.76 at 60, 1.0 at 65, 1.42 at 70, 1.84 at 75).
 */
export function getClaimingAdjustmentFactor(claimingAge: number): {
  factor: number
  adjustmentPct: number
} {
  const age = Math.round(
    clamp(
      claimingAge,
      NENKIN_CONSTANTS.minClaimingAge,
      NENKIN_CONSTANTS.maxClaimingAge
    )
  )
  const monthDiff = (age - NENKIN_CONSTANTS.standardClaimingAge) * 12
  if (monthDiff < 0) {
    const adjustmentPct =
      Math.round(monthDiff * NENKIN_CONSTANTS.earlyReductionPerMonth * 1000) /
      10
    return {
      factor: Math.round((1 + adjustmentPct / 100) * 10000) / 10000,
      adjustmentPct,
    }
  }
  if (monthDiff > 0) {
    const adjustmentPct =
      Math.round(monthDiff * NENKIN_CONSTANTS.deferredIncreasePerMonth * 1000) /
      10
    return {
      factor: Math.round((1 + adjustmentPct / 100) * 10000) / 10000,
      adjustmentPct,
    }
  }
  return { factor: 1, adjustmentPct: 0 }
}

/**
 * Returns the statutory Kosei Nenkin Standard Monthly Remuneration cap (blended by calendar year)
 * under the 2025 Pension System Reform Act:
 * - <= 2026: ¥650,000/mo
 * - 2027: ¥660,000/mo (Jan–Aug ¥650k + Sep–Dec ¥680k)
 * - 2028: ¥690,000/mo (Jan–Aug ¥680k + Sep–Dec ¥710k)
 * - 2029: ¥723,333/mo (Jan–Aug ¥710k + Sep–Dec ¥750k)
 * - >= 2030: ¥750,000/mo
 */
export function getKoseiMonthlyCapForYear(year: number): number {
  if (year <= 2026) return NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2026
  if (year === 2027) {
    return (
      (NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2026 * 8 +
        NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2027 * 4) /
      12
    )
  }
  if (year === 2028) {
    return (
      (NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2027 * 8 +
        NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2028 * 4) /
      12
    )
  }
  if (year === 2029) {
    return (
      (NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2028 * 8 +
        NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2029 * 4) /
      12
    )
  }
  return NENKIN_CONSTANTS.koseiMonthlyRemunerationCap2029
}

/**
 * Converts an annual gross salary (and optional bonus included within it) into the capped
 * Standard Monthly Remuneration equivalent (平均標準報酬額) per month for a given calendar year.
 * Base monthly salary is capped at the statutory monthly ceiling (¥650k→¥750k/mo);
 * bonuses are capped separately at the statutory bonus ceiling (¥1.5M/payout × 2 = ¥3M/yr).
 */
export function annualSalaryToCappedMonthlyRemuneration(
  annualGrossSalary: number,
  year = 2026,
  annualBonus = 0
): number {
  const gross = Math.max(
    0,
    Number.isFinite(annualGrossSalary) ? annualGrossSalary : 0
  )
  const bonus = Math.max(
    0,
    Math.min(gross, Number.isFinite(annualBonus) ? annualBonus : 0)
  )
  const baseAnnual = Math.max(0, gross - bonus)
  const cappedBaseAnnual = Math.min(
    baseAnnual,
    getKoseiMonthlyCapForYear(year) * 12
  )
  const cappedBonusAnnual = Math.min(
    bonus,
    NENKIN_CONSTANTS.koseiAnnualBonusCap
  )
  return (cappedBaseAnnual + cappedBonusAnnual) / 12
}

/**
 * Statutory Public Pension Income Deduction (公的年金等控除) for pension-only income.
 */
export function calculatePublicPensionDeduction(
  grossAnnual: number,
  claimingAge: number
): number {
  if (grossAnnual <= 0) return 0
  if (claimingAge >= 65) {
    if (grossAnnual < 3_300_000) return Math.min(grossAnnual, 1_100_000)
    if (grossAnnual < 4_100_000) return Math.floor(grossAnnual * 0.25 + 275_000)
    if (grossAnnual < 7_700_000) return Math.floor(grossAnnual * 0.15 + 685_000)
    if (grossAnnual < 10_000_000)
      return Math.floor(grossAnnual * 0.05 + 1_455_000)
    return 1_955_000
  }
  if (grossAnnual < 1_300_000) return Math.min(grossAnnual, 600_000)
  if (grossAnnual < 4_100_000) return Math.floor(grossAnnual * 0.25 + 275_000)
  if (grossAnnual < 7_700_000) return Math.floor(grossAnnual * 0.15 + 685_000)
  if (grossAnnual < 10_000_000)
    return Math.floor(grossAnnual * 0.05 + 1_455_000)
  return 1_955_000
}

/**
 * Estimates net retirement pension take-home (Tokyo 23-ward single retiree baseline)
 * after National Health Insurance (国民健康保険), Nursing Care Insurance (介護保険),
 * National Income Tax (+ 2.1% surtax), and Resident Tax (住民税).
 */
export function estimateNetPension(
  grossAnnual: number,
  claimingAge: number
): NenkinNetBreakdown {
  if (grossAnnual <= 0) {
    return {
      grossAnnual: 0,
      publicPensionDeduction: 0,
      pensionIncome: 0,
      nationalHealthInsurance: 0,
      nursingCareInsurance: 0,
      incomeTax: 0,
      residentTax: 0,
      totalDeductionsAnnual: 0,
      netAnnual: 0,
      netMonthly: 0,
      effectiveDeductionPct: 0,
    }
  }

  const publicPensionDeduction = calculatePublicPensionDeduction(
    grossAnnual,
    claimingAge
  )
  const pensionIncome = Math.max(0, grossAnnual - publicPensionDeduction)

  // Tokyo 23-ward NHI baseline (~10.9% on income above ¥430k + ¥66k flat with 70%/50%/20% statutory low-income reductions, capped at ¥890k/yr)
  const nhiIncomeBase = Math.max(0, pensionIncome - 430_000)
  const nhiFlatBase =
    pensionIncome <= 430_000
      ? Math.round(66_000 * 0.3) // 7割軽減 (70% low-income reduction)
      : pensionIncome <= 735_000
        ? Math.round(66_000 * 0.5) // 5割軽減 (50% reduction)
        : pensionIncome <= 990_000
          ? Math.round(66_000 * 0.8) // 2割軽減 (20% reduction)
          : 66_000
  const nationalHealthInsurance = Math.min(
    890_000,
    Math.round(nhiIncomeBase * 0.109 + nhiFlatBase)
  )

  // Tokyo 23-ward Category 1 Nursing Care Insurance stepped estimate (age 65+)
  let nursingCareInsurance = 0
  if (claimingAge >= 65) {
    if (pensionIncome <= 450_000 && grossAnnual <= 800_000)
      nursingCareInsurance = 24_000 // Stage 1 (non-taxable, <= ¥800k pension)
    else if (pensionIncome <= 450_000)
      nursingCareInsurance = 45_000 // Stages 2–3 (resident-tax exempt)
    else if (pensionIncome <= 1_200_000)
      nursingCareInsurance = 68_000 // Stage 6 (resident-tax payer, low bracket)
    else if (pensionIncome <= 2_100_000) nursingCareInsurance = 92_000
    else if (pensionIncome <= 3_200_000) nursingCareInsurance = 112_000
    else nursingCareInsurance = 135_000
  }

  const socialInsurance = nationalHealthInsurance + nursingCareInsurance

  // National Income Tax (using 2027 NTA basic deduction tiers) + 2.1% surtax
  const basicNational =
    pensionIncome <= 4_890_000
      ? 1_040_000
      : pensionIncome <= 6_550_000
        ? 670_000
        : 620_000
  const taxableNational =
    Math.floor(
      Math.max(0, pensionIncome - socialInsurance - basicNational) / 1_000
    ) * 1_000
  let incomeTaxBase = 0
  if (taxableNational > 0) {
    if (taxableNational <= 1_950_000)
      incomeTaxBase = Math.floor(taxableNational * 0.05)
    else if (taxableNational <= 3_300_000)
      incomeTaxBase = Math.floor(taxableNational * 0.1 - 97_500)
    else if (taxableNational <= 6_950_000)
      incomeTaxBase = Math.floor(taxableNational * 0.2 - 427_500)
    else incomeTaxBase = Math.floor(taxableNational * 0.23 - 636_000)
  }
  const incomeTax = Math.floor(incomeTaxBase * 1.021)

  // Resident Tax (10% - ¥2,500 adjustment credit + ¥5,000 flat; exempt when pensionIncome <= ¥450k)
  const taxableResident =
    pensionIncome <= 450_000
      ? 0
      : Math.floor(
          Math.max(0, pensionIncome - socialInsurance - 430_000) / 1_000
        ) * 1_000
  const residentTax =
    taxableResident > 0
      ? Math.max(0, Math.floor(taxableResident * 0.1) - 2_500) + 5_000
      : 0

  const totalDeductionsAnnual =
    nationalHealthInsurance + nursingCareInsurance + incomeTax + residentTax
  const netAnnual = Math.max(0, grossAnnual - totalDeductionsAnnual)
  const netMonthly = Math.round(netAnnual / 12)
  const effectiveDeductionPct =
    Math.round((totalDeductionsAnnual / grossAnnual) * 1000) / 10

  return {
    grossAnnual,
    publicPensionDeduction,
    pensionIncome,
    nationalHealthInsurance,
    nursingCareInsurance,
    incomeTax,
    residentTax,
    totalDeductionsAnnual,
    netAnnual,
    netMonthly,
    effectiveDeductionPct,
  }
}

/**
 * Estimates Foreign-Resident Lump-Sum Withdrawal (脱退一時金) amounts at 1, 2, 3, 4, and 5+ years
 * (capped at 60 months per Japan Pension Service rules).
 */
export function calculateLumpSumMilestones(
  avgMonthlyRemuneration: number,
  enrollment: NenkinEnrollmentType
): NenkinLumpSumMilestone[] {
  const milestones = [
    { years: 1, months: 12, koseiRate: 1.1, isMaxCap: false },
    { years: 2, months: 24, koseiRate: 2.2, isMaxCap: false },
    { years: 3, months: 36, koseiRate: 3.3, isMaxCap: false },
    { years: 4, months: 48, koseiRate: 4.4, isMaxCap: false },
    { years: 5, months: 60, koseiRate: 5.5, isMaxCap: true },
  ] as const

  return milestones.map((m) => {
    if (enrollment === 'kosei') {
      const estimatedPaidIn = Math.round(
        avgMonthlyRemuneration * m.months * NENKIN_CONSTANTS.koseiEmployeeRate
      )
      const grossAmount = Math.round(avgMonthlyRemuneration * m.koseiRate)
      const withholdingTax = Math.floor(
        grossAmount * NENKIN_CONSTANTS.lumpSumKoseiWithholdingRate
      )
      return {
        years: m.years,
        months: m.months,
        isMaxCap: m.isMaxCap,
        estimatedPaidIn,
        grossAmount,
        withholdingTax,
        initialNetAmount: Math.max(0, grossAmount - withholdingTax),
      }
    }
    // Kokumin Nenkin Category 1 lump-sum: 0.5 × monthly premium × months (tax-free)
    const estimatedPaidIn = Math.round(
      NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * m.months
    )
    const grossAmount = Math.round(
      NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 0.5 * m.months
    )
    return {
      years: m.years,
      months: m.months,
      isMaxCap: m.isMaxCap,
      estimatedPaidIn,
      grossAmount,
      withholdingTax: 0,
      initialNetAmount: grossAmount,
    }
  })
}

/**
 * Estimates Tier 1 (Kokumin Nenkin) and Tier 2 (Kosei Nenkin) Japanese public pension payouts.
 */
export function calculateNenkinForecast(rawInput: NenkinInput): NenkinResult {
  const currentAge = Math.round(clamp(rawInput.currentAge, 20, 69))
  const retirementAge = Math.round(
    clamp(rawInput.retirementAge, currentAge, NENKIN_CONSTANTS.koseiMaxAge)
  )
  const claimingAge = Math.round(
    clamp(
      rawInput.claimingAge,
      NENKIN_CONSTANTS.minClaimingAge,
      NENKIN_CONSTANTS.maxClaimingAge
    )
  )

  const maxPastMonths = Math.max(0, (currentAge - 20) * 12)
  const pastKoseiMonths = Math.round(
    clamp(rawInput.pastKoseiMonths, 0, Math.min(600, maxPastMonths + 120))
  )
  const pastKokuminOnlyMonths = Math.round(
    clamp(rawInput.pastKokuminOnlyMonths, 0, NENKIN_CONSTANTS.kokuminMaxMonths)
  )
  const pastAvgAnnualSalary = Math.max(
    0,
    Number.isFinite(rawInput.pastAvgAnnualSalary)
      ? rawInput.pastAvgAnnualSalary
      : 0
  )
  const futureAnnualSalary = Math.max(
    0,
    Number.isFinite(rawInput.futureAnnualSalary)
      ? rawInput.futureAnnualSalary
      : 0
  )
  const futureAnnualBonus = Math.max(
    0,
    Math.min(
      futureAnnualSalary,
      typeof rawInput.futureAnnualBonus === 'number' &&
        Number.isFinite(rawInput.futureAnnualBonus)
        ? rawInput.futureAnnualBonus
        : 0
    )
  )
  const growthRate = clamp(rawInput.annualSalaryGrowthPct ?? 0, -5, 15) / 100
  const futureEnrollment: NenkinEnrollmentType =
    rawInput.futureEnrollment === 'kokumin' ? 'kokumin' : 'kosei'

  // Simulate future contribution years from currentAge to retirementAge
  let futureKokuminOnlyMonths = 0
  let futureKoseiMonths = 0
  let futureKoseiWeightedRemuneration = 0
  let estimatedFutureContributions = 0

  const baseYear = 2026
  const yearsRemaining = Math.max(0, retirementAge - currentAge)
  for (let y = 0; y < yearsRemaining; y++) {
    const age = currentAge + y
    const calendarYear = baseYear + y
    if (futureEnrollment === 'kosei') {
      if (age < NENKIN_CONSTANTS.koseiMaxAge) {
        const growthFactor = Math.pow(1 + growthRate, y)
        const projectedSalary = futureAnnualSalary * growthFactor
        const projectedBonus = futureAnnualBonus * growthFactor
        const cappedMonthly = annualSalaryToCappedMonthlyRemuneration(
          projectedSalary,
          calendarYear,
          projectedBonus
        )
        futureKoseiMonths += 12
        futureKoseiWeightedRemuneration += cappedMonthly * 12
        estimatedFutureContributions += Math.round(
          cappedMonthly * 12 * NENKIN_CONSTANTS.koseiEmployeeRate
        )
      }
    } else if (age < NENKIN_CONSTANTS.kokuminMaxAge) {
      futureKokuminOnlyMonths += 12
      estimatedFutureContributions +=
        NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 12
    }
  }

  const totalKoseiMonths = pastKoseiMonths + futureKoseiMonths
  const totalQualifyingMonths =
    pastKokuminOnlyMonths + futureKokuminOnlyMonths + totalKoseiMonths
  const tier1PayableMonths = Math.min(
    NENKIN_CONSTANTS.kokuminMaxMonths,
    totalQualifyingMonths
  )

  const isEligible =
    totalQualifyingMonths >= NENKIN_CONSTANTS.minQualifyingMonths
  const monthsShortOfEligibility = Math.max(
    0,
    NENKIN_CONSTANTS.minQualifyingMonths - totalQualifyingMonths
  )

  // Weighted average standard monthly remuneration across past + future Kosei months
  const pastCappedMonthly =
    annualSalaryToCappedMonthlyRemuneration(pastAvgAnnualSalary)
  const estimatedPastContributions = Math.round(
    pastCappedMonthly * pastKoseiMonths * NENKIN_CONSTANTS.koseiEmployeeRate +
      pastKokuminOnlyMonths * NENKIN_CONSTANTS.kokuminMonthlyPremium2026
  )
  const estimatedTotalContributions =
    estimatedPastContributions + estimatedFutureContributions
  const avgMonthlyContribution =
    totalQualifyingMonths > 0
      ? Math.round(estimatedTotalContributions / totalQualifyingMonths)
      : 0
  const totalWeightedRemuneration =
    pastCappedMonthly * pastKoseiMonths + futureKoseiWeightedRemuneration
  const avgStandardMonthlyRemuneration =
    totalKoseiMonths > 0
      ? Math.round(totalWeightedRemuneration / totalKoseiMonths)
      : 0

  // Base annual benefits at Age 65 (100%)
  const kokuminAnnual65 = isEligible
    ? Math.round(
        NENKIN_CONSTANTS.kokuminFullAnnual2026 *
          (tier1PayableMonths / NENKIN_CONSTANTS.kokuminMaxMonths)
      )
    : 0

  const koseiAnnual65 = isEligible
    ? Math.round(
        avgStandardMonthlyRemuneration *
          NENKIN_CONSTANTS.koseiMultiplier *
          NENKIN_CONSTANTS.koseiRevaluationFactor2026 *
          totalKoseiMonths
      )
    : 0

  const totalAnnual65 = kokuminAnnual65 + koseiAnnual65
  const kokuminMonthly65 = Math.round(kokuminAnnual65 / 12)
  const koseiMonthly65 = Math.round(koseiAnnual65 / 12)
  const baseAt65: NenkinPayoutBreakdown = {
    kokuminAnnual: kokuminAnnual65,
    koseiAnnual: koseiAnnual65,
    totalAnnual: totalAnnual65,
    kokuminMonthly: kokuminMonthly65,
    koseiMonthly: koseiMonthly65,
    totalMonthly: kokuminMonthly65 + koseiMonthly65,
  }

  const { factor, adjustmentPct } = getClaimingAdjustmentFactor(claimingAge)
  const adjustedKokuminAnnual = Math.round(kokuminAnnual65 * factor)
  const adjustedKoseiAnnual = Math.round(koseiAnnual65 * factor)
  const adjustedTotalAnnual = adjustedKokuminAnnual + adjustedKoseiAnnual
  const adjustedKokuminMonthly = Math.round(adjustedKokuminAnnual / 12)
  const adjustedKoseiMonthly = Math.round(adjustedKoseiAnnual / 12)
  const adjusted: NenkinPayoutBreakdown = {
    kokuminAnnual: adjustedKokuminAnnual,
    koseiAnnual: adjustedKoseiAnnual,
    totalAnnual: adjustedTotalAnnual,
    kokuminMonthly: adjustedKokuminMonthly,
    koseiMonthly: adjustedKoseiMonthly,
    totalMonthly: adjustedKokuminMonthly + adjustedKoseiMonthly,
  }

  const netTakeHome = estimateNetPension(adjustedTotalAnnual, claimingAge)

  const breakEvenAge =
    isEligible && adjustedTotalAnnual > 0 && estimatedTotalContributions > 0
      ? Math.round(
          (claimingAge + estimatedTotalContributions / adjustedTotalAnnual) * 10
        ) / 10
      : null

  const claimingComparison: NenkinClaimingOption[] = [60, 65, 70, 75].map(
    (age) => {
      const opt = getClaimingAdjustmentFactor(age)
      const annual = Math.round(totalAnnual65 * opt.factor)
      return {
        age,
        adjustmentPct: opt.adjustmentPct,
        annualTotal: annual,
        monthlyTotal: Math.round(annual / 12),
        cumulativeAt85: annual * Math.max(0, 85 - age),
        cumulativeAt90: annual * Math.max(0, 90 - age),
      }
    }
  )

  const lumpSumRefMonthly =
    avgStandardMonthlyRemuneration > 0
      ? avgStandardMonthlyRemuneration
      : annualSalaryToCappedMonthlyRemuneration(
          futureAnnualSalary,
          baseYear,
          futureAnnualBonus
        )
  const lumpSumMilestones = calculateLumpSumMilestones(
    lumpSumRefMonthly,
    totalKoseiMonths > 0 || futureEnrollment === 'kosei' ? 'kosei' : 'kokumin'
  )

  return {
    currentAge,
    retirementAge,
    claimingAge,
    futureEnrollment,
    totalQualifyingMonths,
    tier1PayableMonths,
    totalKoseiMonths,
    isEligible,
    monthsShortOfEligibility,
    avgStandardMonthlyRemuneration,
    baseAt65,
    adjustmentPct,
    adjusted,
    netTakeHome,
    claimingComparison,
    lumpSumMilestones,
    estimatedPastContributions,
    estimatedFutureContributions,
    estimatedTotalContributions,
    avgMonthlyContribution,
    breakEvenAge,
  }
}

export function formatNenkinJpy(amount: number): string {
  return `¥${Math.round(amount).toLocaleString('en-US')}`
}
