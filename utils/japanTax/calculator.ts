export type JapanTaxYear = 2026 | 2027

export interface JapanTaxInput {
  /** Tax year rules to apply (2026 vs. 2027). Defaults to 2026 when omitted. */
  taxYear?: JapanTaxYear
  /** Annual gross salary in JPY (including bonuses). */
  annualGrossSalary: number
  /** Whether employee is age 40–64 (triggers Nursing Care Insurance / 介護保険). */
  isAge40OrOlder: boolean
  /** Whether claiming the Spouse Deduction (配偶者控除). */
  hasSpouseDeduction: boolean
  /** Number of general dependents age 16+ (扶養親族). */
  dependentsCount: number
  /** Annual iDeCo contribution in JPY (100% deductible). */
  annualIdeco: number
  /** Optional custom employee health insurance rate as a decimal (e.g. 0.0475 for 4.75%). Defaults to Tokyo Kyokai Kenpo (0.04955). */
  healthRateEmployee?: number
  /** Optional annual bonus in JPY (included within annualGrossSalary). Splits monthly base vs. bonus take-home. */
  annualBonus?: number
  /** First calendar year in Japan: ¥0 resident tax billed this year (projected resident tax still used for Furusato Nozei cap). */
  isFirstYearInJapan?: boolean
}

export interface JapanTaxResult {
  taxYear: JapanTaxYear
  annualGrossSalary: number
  annualBaseSalary: number
  annualBonus: number
  isFirstYearInJapan: boolean
  employmentIncomeDeduction: number
  employmentIncome: number
  socialInsurance: {
    health: number
    nursingCare: number
    pension: number
    employment: number
    total: number
  }
  deductions: {
    basicNational: number
    basicResident: number
    spouseNational: number
    spouseResident: number
    dependentsNational: number
    dependentsResident: number
    ideco: number
    totalNational: number
    totalResident: number
  }
  taxableIncomeNational: number
  taxableIncomeResident: number
  marginalIncomeTaxRate: number
  incomeTaxBase: number
  reconstructionSurtax: number
  incomeTaxTotal: number
  residentTaxIncomeLevy: number
  residentTaxPerCapita: number
  residentTaxTotal: number
  projectedNextYearResidentTax: number
  totalDeductions: number
  annualTakeHome: number
  monthlyTakeHome: number
  annualBonusTakeHome: number
  effectiveDeductionRate: number
  furusatoNozei: {
    maxCap: number
    safeTarget: number
    selfBurden: number
    taxCredit: number
    hitFlatCeiling: boolean
  }
}

/**
 * Tokyo Kyokai Kenpo (協会けんぽ) & statutory employee rates (FY2025/2026).
 */
export const JAPAN_TAX_CONSTANTS = {
  healthRateEmployee: 0.04955, // 9.91% / 2 (Tokyo)
  nursingCareRateEmployee: 0.00795, // 1.59% / 2 (age 40-64)
  pensionRateEmployee: 0.0915, // 18.3% / 2
  employmentRateEmployee: 0.005, // 0.50% (FY2026 general business)
  healthAnnualRemunerationCap: 1_390_000 * 12, // ¥16,680,000
  pensionAnnualRemunerationCap: 650_000 * 12, // ¥7,800,000 (2026: ¥650k/mo)
  pensionAnnualRemunerationCap2027: 650_000 * 8 + 680_000 * 4, // ¥7,920,000 (Jan–Aug ¥650k + Sep–Dec ¥680k)
  healthAnnualBonusCap: 5_730_000, // Statutory annual standard bonus cap
  pensionAnnualBonusCap: 1_500_000 * 2, // ¥1.5M/bonus × 2 typical payouts/yr
  idecoMaxAnnual2026: 816_000,
  idecoMaxAnnual2027: 900_000, // Expanded Dec 2026 iDeCo cap (up to ¥75k/mo self-employed, ¥62k/mo employee) & age limit (<70)
  reconstructionSurtaxRate: 0.021, // 2026: 2.1% Reconstruction Surtax; 2027: 1.1% Reconstruction + 1.0% Defense Special Income Tax = 2.1% net
  reconstructionSurtaxRate2027: 0.011,
  defenseSpecialIncomeTaxRate2027: 0.01,
  residentTaxIncomeRate: 0.1,
  residentTaxPerCapita: 5_000, // ¥4,000 local + ¥1,000 forest environment tax
  residentAdjustmentCredit: 2_500, // Standard 調整控除
  furusatoSelfBurden: 2_000,
  furusatoSpecialDeductionCap2027: 1_930_000, // Flat resident tax special deduction ceiling from Jan 1, 2027
} as const

export const INCOME_TAX_BRACKETS = [
  { max: 1_950_000, rate: 0.05, deduction: 0 },
  { max: 3_300_000, rate: 0.1, deduction: 97_500 },
  { max: 6_950_000, rate: 0.2, deduction: 427_500 },
  { max: 9_000_000, rate: 0.23, deduction: 636_000 },
  { max: 18_000_000, rate: 0.33, deduction: 1_536_000 },
  { max: 40_000_000, rate: 0.4, deduction: 2_796_000 },
  { max: Number.POSITIVE_INFINITY, rate: 0.45, deduction: 4_796_000 },
] as const

/**
 * Employment Income Deduction (給与所得控除) using NTA brackets.
 * 2026 uses the ¥650,000 minimum floor (up to ¥1.9M gross);
 * 2027 reflects the FY2026 tax reform ¥740,000 minimum floor (up to ¥2.2M gross).
 */
export function calculateEmploymentIncomeDeduction(
  gross: number,
  taxYear: JapanTaxYear = 2026
): number {
  if (gross <= 0) return 0
  if (taxYear >= 2027) {
    if (gross <= 2_200_000) return Math.min(gross, 740_000)
  } else if (gross <= 1_900_000) {
    return Math.min(gross, 650_000)
  }
  if (gross <= 3_600_000) return Math.floor(gross * 0.3 + 80_000)
  if (gross <= 6_600_000) return Math.floor(gross * 0.2 + 440_000)
  if (gross <= 8_500_000) return Math.floor(gross * 0.1 + 1_100_000)
  return 1_950_000
}

function getBasicDeductions(
  employmentIncome: number,
  taxYear: JapanTaxYear
): {
  national: number
  resident: number
} {
  const resident =
    employmentIncome <= 24_000_000
      ? 430_000
      : employmentIncome <= 24_500_000
        ? 290_000
        : employmentIncome <= 25_000_000
          ? 150_000
          : 0

  if (taxYear >= 2027) {
    // FY2026 tax reform inflation-adjusted NTA national basic deduction (基礎控除) tiers
    // Combined with the ¥740k min employment deduction, creates the ¥1.78M tax-free threshold.
    let national = 0
    if (employmentIncome <= 4_890_000) national = 1_040_000
    else if (employmentIncome <= 6_550_000) national = 670_000
    else if (employmentIncome <= 23_500_000) national = 620_000
    else if (employmentIncome <= 24_000_000) national = 480_000
    else if (employmentIncome <= 24_500_000) national = 320_000
    else if (employmentIncome <= 25_000_000) national = 160_000
    return { national, resident }
  }

  if (employmentIncome <= 24_000_000) {
    return { national: 480_000, resident }
  }
  if (employmentIncome <= 24_500_000) {
    return { national: 320_000, resident }
  }
  if (employmentIncome <= 25_000_000) {
    return { national: 160_000, resident }
  }
  return { national: 0, resident }
}

function getSpouseDeductions(
  employmentIncome: number,
  hasSpouseDeduction: boolean
): { national: number; resident: number } {
  if (!hasSpouseDeduction || employmentIncome > 10_000_000) {
    return { national: 0, resident: 0 }
  }
  if (employmentIncome <= 9_000_000) {
    return { national: 380_000, resident: 330_000 }
  }
  if (employmentIncome <= 9_500_000) {
    return { national: 260_000, resident: 220_000 }
  }
  return { national: 130_000, resident: 110_000 }
}

function roundDownToThousand(amount: number): number {
  if (amount <= 0) return 0
  return Math.floor(amount / 1_000) * 1_000
}

/**
 * Estimates annual/monthly Japan take-home pay, social insurance, income tax,
 * resident tax, and the statutory Furusato Nozei (ふるさと納税) deduction cap.
 */
export function calculateJapanTax(rawInput: JapanTaxInput): JapanTaxResult {
  const taxYear: JapanTaxYear = rawInput.taxYear === 2027 ? 2027 : 2026
  const maxIdecoCap =
    taxYear >= 2027
      ? JAPAN_TAX_CONSTANTS.idecoMaxAnnual2027
      : JAPAN_TAX_CONSTANTS.idecoMaxAnnual2026
  const pensionAnnualCap =
    taxYear >= 2027
      ? JAPAN_TAX_CONSTANTS.pensionAnnualRemunerationCap2027
      : JAPAN_TAX_CONSTANTS.pensionAnnualRemunerationCap

  const annualGrossSalary = Math.max(
    0,
    Math.round(
      Number.isFinite(rawInput.annualGrossSalary)
        ? rawInput.annualGrossSalary
        : 0
    )
  )
  const dependentsCount = Math.max(
    0,
    Math.min(
      10,
      Math.floor(
        Number.isFinite(rawInput.dependentsCount) ? rawInput.dependentsCount : 0
      )
    )
  )
  const annualIdeco = Math.max(
    0,
    Math.min(
      maxIdecoCap,
      Math.round(
        Number.isFinite(rawInput.annualIdeco) ? rawInput.annualIdeco : 0
      )
    )
  )

  const annualBonus = Math.max(
    0,
    Math.min(
      annualGrossSalary,
      Math.round(
        typeof rawInput.annualBonus === 'number' &&
          Number.isFinite(rawInput.annualBonus)
          ? rawInput.annualBonus
          : 0
      )
    )
  )
  const annualBaseSalary = Math.max(0, annualGrossSalary - annualBonus)
  const isFirstYearInJapan = Boolean(rawInput.isFirstYearInJapan)

  const employmentIncomeDeduction = calculateEmploymentIncomeDeduction(
    annualGrossSalary,
    taxYear
  )
  const employmentIncome = Math.max(
    0,
    annualGrossSalary - employmentIncomeDeduction
  )

  // Social Insurance (Employee Share) — Base Salary + Bonus with statutory caps
  const effectiveHealthRate =
    typeof rawInput.healthRateEmployee === 'number' &&
    Number.isFinite(rawInput.healthRateEmployee)
      ? Math.max(0, Math.min(0.15, rawInput.healthRateEmployee))
      : JAPAN_TAX_CONSTANTS.healthRateEmployee

  const baseHealthRemuneration = Math.min(
    annualBaseSalary,
    JAPAN_TAX_CONSTANTS.healthAnnualRemunerationCap
  )
  const bonusHealthRemuneration = Math.min(
    annualBonus,
    JAPAN_TAX_CONSTANTS.healthAnnualBonusCap
  )
  const basePensionRemuneration = Math.min(annualBaseSalary, pensionAnnualCap)
  const bonusPensionRemuneration = Math.min(
    annualBonus,
    JAPAN_TAX_CONSTANTS.pensionAnnualBonusCap
  )

  const baseHealth = Math.round(baseHealthRemuneration * effectiveHealthRate)
  const bonusHealth = Math.round(bonusHealthRemuneration * effectiveHealthRate)
  const health = baseHealth + bonusHealth

  const baseNursingCare = rawInput.isAge40OrOlder
    ? Math.round(
        baseHealthRemuneration * JAPAN_TAX_CONSTANTS.nursingCareRateEmployee
      )
    : 0
  const bonusNursingCare = rawInput.isAge40OrOlder
    ? Math.round(
        bonusHealthRemuneration * JAPAN_TAX_CONSTANTS.nursingCareRateEmployee
      )
    : 0
  const nursingCare = baseNursingCare + bonusNursingCare

  const basePension = Math.round(
    basePensionRemuneration * JAPAN_TAX_CONSTANTS.pensionRateEmployee
  )
  const bonusPension = Math.round(
    bonusPensionRemuneration * JAPAN_TAX_CONSTANTS.pensionRateEmployee
  )
  const pension = basePension + bonusPension

  const baseEmployment = Math.round(
    annualBaseSalary * JAPAN_TAX_CONSTANTS.employmentRateEmployee
  )
  const bonusEmployment = Math.round(
    annualBonus * JAPAN_TAX_CONSTANTS.employmentRateEmployee
  )
  const employment = baseEmployment + bonusEmployment

  const baseSocialInsuranceTotal =
    baseHealth + baseNursingCare + basePension + baseEmployment
  const bonusSocialInsuranceTotal =
    bonusHealth + bonusNursingCare + bonusPension + bonusEmployment
  const socialInsuranceTotal =
    baseSocialInsuranceTotal + bonusSocialInsuranceTotal

  // Personal & Optional Deductions
  const basic = getBasicDeductions(employmentIncome, taxYear)
  const spouse = getSpouseDeductions(
    employmentIncome,
    rawInput.hasSpouseDeduction
  )
  const dependentsNational = dependentsCount * 380_000
  const dependentsResident = dependentsCount * 330_000

  const totalNationalDeductions =
    socialInsuranceTotal +
    basic.national +
    spouse.national +
    dependentsNational +
    annualIdeco

  const totalResidentDeductions =
    socialInsuranceTotal +
    basic.resident +
    spouse.resident +
    dependentsResident +
    annualIdeco

  const taxableIncomeNational = roundDownToThousand(
    employmentIncome - totalNationalDeductions
  )
  const taxableIncomeResident = roundDownToThousand(
    employmentIncome - totalResidentDeductions
  )

  // National Income Tax + 2.1% Reconstruction Surtax
  const bracket =
    INCOME_TAX_BRACKETS.find((b) => taxableIncomeNational <= b.max) ??
    INCOME_TAX_BRACKETS[INCOME_TAX_BRACKETS.length - 1]
  const marginalIncomeTaxRate = taxableIncomeNational > 0 ? bracket.rate : 0
  const incomeTaxBase =
    taxableIncomeNational > 0
      ? Math.max(
          0,
          Math.floor(taxableIncomeNational * bracket.rate - bracket.deduction)
        )
      : 0
  const reconstructionSurtax = Math.floor(
    incomeTaxBase * JAPAN_TAX_CONSTANTS.reconstructionSurtaxRate
  )
  const incomeTaxTotal = incomeTaxBase + reconstructionSurtax

  // Resident Tax (10% Income Levy - ¥2,500 adjustment credit + ¥5,000 flat)
  const residentTaxIncomeLevy =
    taxableIncomeResident > 0
      ? Math.max(
          0,
          Math.floor(
            taxableIncomeResident * JAPAN_TAX_CONSTANTS.residentTaxIncomeRate
          ) - JAPAN_TAX_CONSTANTS.residentAdjustmentCredit
        )
      : 0
  const residentTaxPerCapita =
    taxableIncomeResident > 0 ? JAPAN_TAX_CONSTANTS.residentTaxPerCapita : 0
  const projectedNextYearResidentTax =
    residentTaxIncomeLevy + residentTaxPerCapita
  const residentTaxTotal = isFirstYearInJapan ? 0 : projectedNextYearResidentTax

  const totalDeductions =
    socialInsuranceTotal + incomeTaxTotal + residentTaxTotal
  const annualTakeHome = Math.max(0, annualGrossSalary - totalDeductions)

  // Split monthly base paycheck vs. annual bonus take-home when bonus > 0
  let monthlyTakeHome = Math.round(annualTakeHome / 12)
  let annualBonusTakeHome = 0
  if (annualBonus > 0 && annualGrossSalary > 0) {
    const bonusShare = annualBonus / annualGrossSalary
    const bonusIncomeTaxShare = Math.round(incomeTaxTotal * bonusShare)
    annualBonusTakeHome = Math.max(
      0,
      annualBonus - bonusSocialInsuranceTotal - bonusIncomeTaxShare
    )
    const annualBaseTakeHome = Math.max(0, annualTakeHome - annualBonusTakeHome)
    monthlyTakeHome = Math.round(annualBaseTakeHome / 12)
  }

  const effectiveDeductionRate =
    annualGrossSalary > 0 ? (totalDeductions / annualGrossSalary) * 100 : 0

  // Statutory Furusato Nozei Cap
  // Max special deduction = 20% of Resident Tax Income Levy (capped at ¥1,930,000 from Jan 1, 2027)
  // Cap = specialDeductionCap / (0.90 - marginalRate * 1.021) + 2,000
  let furusatoMaxCap = 0
  let hitFlatCeiling = false
  if (residentTaxIncomeLevy > 0) {
    const denominator =
      0.9 -
      marginalIncomeTaxRate * (1 + JAPAN_TAX_CONSTANTS.reconstructionSurtaxRate)
    if (denominator > 0) {
      const uncappedSpecialDeduction = residentTaxIncomeLevy * 0.2
      const specialDeductionCap =
        taxYear >= 2027
          ? Math.min(
              uncappedSpecialDeduction,
              JAPAN_TAX_CONSTANTS.furusatoSpecialDeductionCap2027
            )
          : uncappedSpecialDeduction
      hitFlatCeiling =
        taxYear >= 2027 &&
        uncappedSpecialDeduction >
          JAPAN_TAX_CONSTANTS.furusatoSpecialDeductionCap2027
      const rawCap =
        specialDeductionCap / denominator +
        JAPAN_TAX_CONSTANTS.furusatoSelfBurden
      furusatoMaxCap = roundDownToThousand(rawCap)
    }
  }
  const furusatoSafeTarget =
    furusatoMaxCap > JAPAN_TAX_CONSTANTS.furusatoSelfBurden
      ? roundDownToThousand(furusatoMaxCap * 0.95)
      : 0
  const furusatoSelfBurden =
    furusatoMaxCap > JAPAN_TAX_CONSTANTS.furusatoSelfBurden
      ? JAPAN_TAX_CONSTANTS.furusatoSelfBurden
      : 0
  const furusatoTaxCredit = Math.max(0, furusatoMaxCap - furusatoSelfBurden)

  return {
    taxYear,
    annualGrossSalary,
    annualBaseSalary,
    annualBonus,
    isFirstYearInJapan,
    employmentIncomeDeduction,
    employmentIncome,
    socialInsurance: {
      health,
      nursingCare,
      pension,
      employment,
      total: socialInsuranceTotal,
    },
    deductions: {
      basicNational: basic.national,
      basicResident: basic.resident,
      spouseNational: spouse.national,
      spouseResident: spouse.resident,
      dependentsNational,
      dependentsResident,
      ideco: annualIdeco,
      totalNational: totalNationalDeductions,
      totalResident: totalResidentDeductions,
    },
    taxableIncomeNational,
    taxableIncomeResident,
    marginalIncomeTaxRate,
    incomeTaxBase,
    reconstructionSurtax,
    incomeTaxTotal,
    residentTaxIncomeLevy,
    residentTaxPerCapita,
    residentTaxTotal,
    projectedNextYearResidentTax,
    totalDeductions,
    annualTakeHome,
    monthlyTakeHome,
    annualBonusTakeHome,
    effectiveDeductionRate,
    furusatoNozei: {
      maxCap: furusatoMaxCap,
      safeTarget: furusatoSafeTarget,
      selfBurden: furusatoSelfBurden,
      taxCredit: furusatoTaxCredit,
      hitFlatCeiling,
    },
  }
}

export function formatJpy(amount: number): string {
  const rounded = Math.round(amount)
  return `¥${rounded.toLocaleString('en-US')}`
}
