export interface JapanTaxInput {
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
}

export interface JapanTaxResult {
  annualGrossSalary: number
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
  totalDeductions: number
  annualTakeHome: number
  monthlyTakeHome: number
  effectiveDeductionRate: number
  furusatoNozei: {
    maxCap: number
    safeTarget: number
    selfBurden: number
    taxCredit: number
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
  pensionAnnualRemunerationCap: 650_000 * 12, // ¥7,800,000
  reconstructionSurtaxRate: 0.021,
  residentTaxIncomeRate: 0.1,
  residentTaxPerCapita: 5_000, // ¥4,000 local + ¥1,000 forest environment tax
  residentAdjustmentCredit: 2_500, // Standard 調整控除
  furusatoSelfBurden: 2_000,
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
 * Employment Income Deduction (給与所得控除) using current NTA brackets
 * (including the ¥650,000 minimum floor introduced in the 2025 tax reform).
 */
export function calculateEmploymentIncomeDeduction(gross: number): number {
  if (gross <= 0) return 0
  if (gross <= 1_900_000) return Math.min(gross, 650_000)
  if (gross <= 3_600_000) return Math.floor(gross * 0.3 + 80_000)
  if (gross <= 6_600_000) return Math.floor(gross * 0.2 + 440_000)
  if (gross <= 8_500_000) return Math.floor(gross * 0.1 + 1_100_000)
  return 1_950_000
}

function getBasicDeductions(employmentIncome: number): {
  national: number
  resident: number
} {
  if (employmentIncome <= 24_000_000) {
    return { national: 480_000, resident: 430_000 }
  }
  if (employmentIncome <= 24_500_000) {
    return { national: 320_000, resident: 290_000 }
  }
  if (employmentIncome <= 25_000_000) {
    return { national: 160_000, resident: 150_000 }
  }
  return { national: 0, resident: 0 }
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
      816_000,
      Math.round(
        Number.isFinite(rawInput.annualIdeco) ? rawInput.annualIdeco : 0
      )
    )
  )

  const employmentIncomeDeduction =
    calculateEmploymentIncomeDeduction(annualGrossSalary)
  const employmentIncome = Math.max(
    0,
    annualGrossSalary - employmentIncomeDeduction
  )

  // Social Insurance (Employee Share)
  const healthBase = Math.min(
    annualGrossSalary,
    JAPAN_TAX_CONSTANTS.healthAnnualRemunerationCap
  )
  const pensionBase = Math.min(
    annualGrossSalary,
    JAPAN_TAX_CONSTANTS.pensionAnnualRemunerationCap
  )

  const effectiveHealthRate =
    typeof rawInput.healthRateEmployee === 'number' &&
    Number.isFinite(rawInput.healthRateEmployee)
      ? Math.max(0, Math.min(0.15, rawInput.healthRateEmployee))
      : JAPAN_TAX_CONSTANTS.healthRateEmployee

  const health = Math.round(healthBase * effectiveHealthRate)
  const nursingCare = rawInput.isAge40OrOlder
    ? Math.round(healthBase * JAPAN_TAX_CONSTANTS.nursingCareRateEmployee)
    : 0
  const pension = Math.round(
    pensionBase * JAPAN_TAX_CONSTANTS.pensionRateEmployee
  )
  const employment = Math.round(
    annualGrossSalary * JAPAN_TAX_CONSTANTS.employmentRateEmployee
  )
  const socialInsuranceTotal = health + nursingCare + pension + employment

  // Personal & Optional Deductions
  const basic = getBasicDeductions(employmentIncome)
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
  const residentTaxTotal = residentTaxIncomeLevy + residentTaxPerCapita

  const totalDeductions =
    socialInsuranceTotal + incomeTaxTotal + residentTaxTotal
  const annualTakeHome = Math.max(0, annualGrossSalary - totalDeductions)
  const monthlyTakeHome = Math.round(annualTakeHome / 12)
  const effectiveDeductionRate =
    annualGrossSalary > 0 ? (totalDeductions / annualGrossSalary) * 100 : 0

  // Statutory Furusato Nozei Cap
  // Max special deduction = 20% of Resident Tax Income Levy
  // Cap = (ResidentTaxIncomeLevy * 0.20) / (0.90 - marginalRate * 1.021) + 2,000
  let furusatoMaxCap = 0
  if (residentTaxIncomeLevy > 0) {
    const denominator =
      0.9 -
      marginalIncomeTaxRate * (1 + JAPAN_TAX_CONSTANTS.reconstructionSurtaxRate)
    if (denominator > 0) {
      const rawCap =
        (residentTaxIncomeLevy * 0.2) / denominator +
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
    annualGrossSalary,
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
    totalDeductions,
    annualTakeHome,
    monthlyTakeHome,
    effectiveDeductionRate,
    furusatoNozei: {
      maxCap: furusatoMaxCap,
      safeTarget: furusatoSafeTarget,
      selfBurden: furusatoSelfBurden,
      taxCredit: furusatoTaxCredit,
    },
  }
}

export function formatJpy(amount: number): string {
  const rounded = Math.round(amount)
  return `¥${rounded.toLocaleString('en-US')}`
}
