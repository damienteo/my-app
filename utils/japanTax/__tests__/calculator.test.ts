import {
  calculateEmploymentIncomeDeduction,
  calculateJapanTax,
  formatJpy,
  JAPAN_TAX_CONSTANTS,
} from '../calculator'

describe('calculateEmploymentIncomeDeduction', () => {
  it('applies the ¥650,000 minimum floor and caps at ¥1,950,000', () => {
    expect(calculateEmploymentIncomeDeduction(0)).toBe(0)
    expect(calculateEmploymentIncomeDeduction(500_000)).toBe(500_000)
    expect(calculateEmploymentIncomeDeduction(1_800_000)).toBe(650_000)
    expect(calculateEmploymentIncomeDeduction(5_000_000)).toBe(1_440_000)
    expect(calculateEmploymentIncomeDeduction(8_500_000)).toBe(1_950_000)
    expect(calculateEmploymentIncomeDeduction(15_000_000)).toBe(1_950_000)
  })
})

describe('calculateJapanTax', () => {
  it('calculates realistic take-home pay and Furusato Nozei cap for ¥8,000,000 single employee under 40', () => {
    const result = calculateJapanTax({
      annualGrossSalary: 8_000_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })

    // Pension capped at ¥650k/mo (¥7.8M/yr)
    expect(result.socialInsurance.pension).toBe(
      Math.round(
        JAPAN_TAX_CONSTANTS.pensionAnnualRemunerationCap *
          JAPAN_TAX_CONSTANTS.pensionRateEmployee
      )
    )
    expect(result.socialInsurance.nursingCare).toBe(0)

    // Take-home for ¥8M single in Tokyo is typically ~¥5.8M–¥6.1M (~73-76%)
    expect(result.annualTakeHome).toBeGreaterThan(5_700_000)
    expect(result.annualTakeHome).toBeLessThan(6_200_000)

    // Furusato Nozei cap for ¥8M single is typically ~¥125k–¥140k
    expect(result.furusatoNozei.maxCap).toBeGreaterThanOrEqual(120_000)
    expect(result.furusatoNozei.maxCap).toBeLessThanOrEqual(145_000)
    expect(result.furusatoNozei.safeTarget).toBeLessThan(
      result.furusatoNozei.maxCap
    )
    expect(result.furusatoNozei.selfBurden).toBe(2_000)
  })

  it('adds nursing care insurance when age 40 or older', () => {
    const under40 = calculateJapanTax({
      annualGrossSalary: 8_000_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })
    const over40 = calculateJapanTax({
      annualGrossSalary: 8_000_000,
      isAge40OrOlder: true,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })

    expect(over40.socialInsurance.nursingCare).toBeGreaterThan(0)
    expect(over40.socialInsurance.total).toBeGreaterThan(
      under40.socialInsurance.total
    )
    expect(over40.annualTakeHome).toBeLessThan(under40.annualTakeHome)
  })

  it('reduces taxes and Furusato Nozei cap when claiming iDeCo and spouse/dependent deductions', () => {
    const base = calculateJapanTax({
      annualGrossSalary: 10_000_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })
    const withDeductions = calculateJapanTax({
      annualGrossSalary: 10_000_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: true,
      dependentsCount: 1,
      annualIdeco: 276_000,
    })

    expect(withDeductions.incomeTaxTotal).toBeLessThan(base.incomeTaxTotal)
    expect(withDeductions.residentTaxTotal).toBeLessThan(base.residentTaxTotal)
    expect(withDeductions.furusatoNozei.maxCap).toBeLessThan(
      base.furusatoNozei.maxCap
    )
  })

  it('supports FY2026 0.50% employment insurance and custom health insurance rates', () => {
    const kyokai = calculateJapanTax({
      annualGrossSalary: 7_020_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })
    const customUnion = calculateJapanTax({
      annualGrossSalary: 7_020_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
      healthRateEmployee: 0.0475,
    })

    expect(kyokai.socialInsurance.employment).toBe(
      Math.round(7_020_000 * 0.005)
    )
    expect(customUnion.socialInsurance.health).toBe(
      Math.round(7_020_000 * 0.0475)
    )
    expect(customUnion.socialInsurance.health).toBeLessThan(
      kyokai.socialInsurance.health
    )
    expect(customUnion.annualTakeHome).toBeGreaterThan(kyokai.annualTakeHome)
  })

  it('zeroes resident tax this year when isFirstYearInJapan is true while keeping Furusato Nozei cap', () => {
    const standard = calculateJapanTax({
      annualGrossSalary: 7_020_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
      healthRateEmployee: 0.0475,
    })
    const firstYear = calculateJapanTax({
      annualGrossSalary: 7_020_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
      healthRateEmployee: 0.0475,
      isFirstYearInJapan: true,
    })

    expect(firstYear.residentTaxTotal).toBe(0)
    expect(firstYear.projectedNextYearResidentTax).toBe(
      standard.residentTaxTotal
    )
    expect(firstYear.annualTakeHome).toBe(
      standard.annualTakeHome + standard.residentTaxTotal
    )
    expect(firstYear.furusatoNozei.maxCap).toBe(standard.furusatoNozei.maxCap)
  })

  it('splits monthly base paycheck and annual bonus take-home when annualBonus is set', () => {
    const result = calculateJapanTax({
      annualGrossSalary: 9_000_000,
      annualBonus: 1_800_000,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })

    expect(result.annualBaseSalary).toBe(7_200_000)
    expect(result.annualBonus).toBe(1_800_000)
    expect(result.annualBonusTakeHome).toBeGreaterThan(1_000_000)
    expect(result.annualBonusTakeHome).toBeLessThan(1_800_000)
    expect(
      result.monthlyTakeHome * 12 + result.annualBonusTakeHome
    ).toBeCloseTo(result.annualTakeHome, -2)
  })

  it('handles zero salary cleanly without negative taxes or NaN', () => {
    const result = calculateJapanTax({
      annualGrossSalary: 0,
      isAge40OrOlder: false,
      hasSpouseDeduction: false,
      dependentsCount: 0,
      annualIdeco: 0,
    })

    expect(result.annualTakeHome).toBe(0)
    expect(result.incomeTaxTotal).toBe(0)
    expect(result.residentTaxTotal).toBe(0)
    expect(result.furusatoNozei.maxCap).toBe(0)
    expect(result.effectiveDeductionRate).toBe(0)
  })
})

describe('formatJpy', () => {
  it('formats yen amounts with ¥ prefix and comma separators', () => {
    expect(formatJpy(0)).toBe('¥0')
    expect(formatJpy(128_000)).toBe('¥128,000')
    expect(formatJpy(5_942_310.6)).toBe('¥5,942,311')
  })
})
