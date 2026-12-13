import {
  annualSalaryToCappedMonthlyRemuneration,
  calculateNenkinForecast,
  formatNenkinJpy,
  getClaimingAdjustmentFactor,
  getKoseiMonthlyCapForYear,
  NENKIN_CONSTANTS,
} from '../calculator'

describe('getClaimingAdjustmentFactor', () => {
  it('computes exact statutory early (-0.4%/mo) and deferred (+0.7%/mo) factors', () => {
    expect(getClaimingAdjustmentFactor(60)).toEqual({
      factor: 0.76,
      adjustmentPct: -24,
    })
    expect(getClaimingAdjustmentFactor(65)).toEqual({
      factor: 1,
      adjustmentPct: 0,
    })
    expect(getClaimingAdjustmentFactor(70)).toEqual({
      factor: 1.42,
      adjustmentPct: 42,
    })
    expect(getClaimingAdjustmentFactor(75)).toEqual({
      factor: 1.84,
      adjustmentPct: 84,
    })
  })
})

describe('calculateNenkinForecast', () => {
  it('calculates full 40-year Kokumin + Kosei Nenkin payout accurately at age 65', () => {
    const res = calculateNenkinForecast({
      currentAge: 25,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 6_000_000,
      claimingAge: 65,
    })

    expect(res.isEligible).toBe(true)
    expect(res.totalQualifyingMonths).toBe(480)
    expect(res.tier1PayableMonths).toBe(480)
    expect(res.totalKoseiMonths).toBe(480)
    expect(res.avgStandardMonthlyRemuneration).toBe(500_000)

    // Tier 1: full FY2026 ¥847,300
    expect(res.baseAt65.kokuminAnnual).toBe(
      NENKIN_CONSTANTS.kokuminFullAnnual2026
    )
    // Tier 2: ¥500,000 * (5.481 / 1000) * 480 = ¥1,315,440
    expect(res.baseAt65.koseiAnnual).toBe(1_315_440)
    expect(res.baseAt65.totalAnnual).toBe(847_300 + 1_315_440)
    expect(res.adjusted.totalAnnual).toBe(res.baseAt65.totalAnnual)
  })

  it('steps up the Kosei Nenkin monthly remuneration cap along the enacted 2026–2029 reform schedule', () => {
    expect(getKoseiMonthlyCapForYear(2026)).toBe(650_000)
    expect(getKoseiMonthlyCapForYear(2027)).toBe(660_000)
    expect(getKoseiMonthlyCapForYear(2028)).toBe(690_000)
    expect(Math.round(getKoseiMonthlyCapForYear(2029))).toBe(723_333)
    expect(getKoseiMonthlyCapForYear(2030)).toBe(750_000)

    const capped2030 = annualSalaryToCappedMonthlyRemuneration(25_000_000, 2030)
    expect(capped2030).toBeCloseTo(
      NENKIN_CONSTANTS.koseiAnnualCombinedCap2030 / 12,
      2
    )

    const res = calculateNenkinForecast({
      currentAge: 35,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 60,
      pastAvgAnnualSalary: 20_000_000,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 25_000_000,
      claimingAge: 65,
    })

    // Weighted avg sits between the 2026 cap (¥900k/mo incl. bonus) and 2030+ cap (¥1M/mo incl. bonus)
    expect(res.avgStandardMonthlyRemuneration).toBeGreaterThan(950_000)
    expect(res.avgStandardMonthlyRemuneration).toBeLessThan(1_000_000)
  })

  it('flags ineligibility when total qualifying months are below 120 (10 years)', () => {
    const res = calculateNenkinForecast({
      currentAge: 30,
      retirementAge: 35,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 24,
      pastAvgAnnualSalary: 6_000_000,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 6_000_000,
      claimingAge: 65,
    })

    expect(res.totalQualifyingMonths).toBe(84)
    expect(res.isEligible).toBe(false)
    expect(res.monthsShortOfEligibility).toBe(36)
    expect(res.baseAt65.totalAnnual).toBe(0)
    expect(res.adjusted.totalAnnual).toBe(0)
  })

  it('applies +42% deferral at age 70 and generates 60/65/70/75 comparison rows', () => {
    const res = calculateNenkinForecast({
      currentAge: 35,
      retirementAge: 65,
      pastKokuminOnlyMonths: 24,
      pastKoseiMonths: 60,
      pastAvgAnnualSalary: 6_000_000,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 8_000_000,
      claimingAge: 70,
    })

    expect(res.isEligible).toBe(true)
    expect(res.adjustmentPct).toBe(42)
    expect(res.adjusted.totalAnnual).toBeCloseTo(
      res.baseAt65.totalAnnual * 1.42,
      -1
    )
    expect(res.claimingComparison.map((c) => c.age)).toEqual([60, 65, 70, 75])
    expect(res.claimingComparison[3].monthlyTotal).toBeGreaterThan(
      res.claimingComparison[1].monthlyTotal
    )
  })

  it('stops Kokumin-only accrual at age 60 and produces zero Tier 2 when no Kosei months exist', () => {
    const res = calculateNenkinForecast({
      currentAge: 30,
      retirementAge: 65,
      pastKokuminOnlyMonths: 120,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kokumin',
      futureAnnualSalary: 0,
      claimingAge: 65,
    })

    // 120 past + 360 future (age 30..59) = 480 months
    expect(res.totalQualifyingMonths).toBe(480)
    expect(res.totalKoseiMonths).toBe(0)
    expect(res.baseAt65.kokuminAnnual).toBe(
      NENKIN_CONSTANTS.kokuminFullAnnual2026
    )
    expect(res.baseAt65.koseiAnnual).toBe(0)
    // Kokumin-only lump sum at 5+ yrs (60 months) is tax-free
    const cap5 = res.lumpSumMilestones[res.lumpSumMilestones.length - 1]
    expect(cap5.months).toBe(60)
    expect(cap5.withholdingTax).toBe(0)
    expect(cap5.grossAmount).toBe(
      Math.round(NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 0.5 * 60)
    )
  })

  it('calculates Kosei Nenkin Lump-Sum Withdrawal milestones (1–5+ yrs) with 20.42% refundable withholding', () => {
    const res = calculateNenkinForecast({
      currentAge: 30,
      retirementAge: 35,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 6_000_000, // ¥500,000/mo
      claimingAge: 65,
    })

    expect(res.lumpSumMilestones).toHaveLength(5)
    // 1 yr (12 mo): ¥500k * 1.1 = ¥550,000
    expect(res.lumpSumMilestones[0].grossAmount).toBe(550_000)
    // 3 yrs (36 mo): ¥500k * 3.3 = ¥1,650,000
    expect(res.lumpSumMilestones[2].grossAmount).toBe(1_650_000)
    // 5+ yrs (60 mo cap): ¥500k * 5.5 = ¥2,750,000
    const cap5 = res.lumpSumMilestones[4]
    expect(cap5.isMaxCap).toBe(true)
    expect(cap5.grossAmount).toBe(2_750_000)
    expect(cap5.withholdingTax).toBe(Math.floor(2_750_000 * 0.2042))
    expect(cap5.initialNetAmount).toBe(cap5.grossAmount - cap5.withholdingTax)
  })
})

describe('formatNenkinJpy', () => {
  it('formats yen with commas and ¥ prefix', () => {
    expect(formatNenkinJpy(847300)).toBe('¥847,300')
    expect(formatNenkinJpy(0)).toBe('¥0')
  })
})
