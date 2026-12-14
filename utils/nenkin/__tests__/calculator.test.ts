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
  it('matches MHLW official FY2026 Model Pension (¥455k/mo × 40 yrs -> ¥166,671/mo single, ¥237,279/mo couple)', () => {
    const res = calculateNenkinForecast({
      currentAge: 25,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 455_000 * 12,
      claimingAge: 65,
    })

    expect(res.isEligible).toBe(true)
    expect(res.totalQualifyingMonths).toBe(480)
    expect(res.baseAt65.kokuminMonthly).toBe(70_608)
    expect(res.baseAt65.koseiMonthly).toBe(96_063)
    expect(res.baseAt65.totalMonthly).toBe(166_671)
    // Couple model (earner + full Tier 1 spouse): ¥166,671 + ¥70,608 = ¥237,279/mo
    expect(res.baseAt65.totalMonthly + res.baseAt65.kokuminMonthly).toBe(
      237_279
    )

    // Net take-home for ¥2.0M/yr Tokyo single retiree is typically ~88-90% of gross (~¥149k/mo)
    expect(res.netTakeHome.netMonthly).toBeGreaterThan(140_000)
    expect(res.netTakeHome.netMonthly).toBeLessThan(156_000)
    expect(res.netTakeHome.nationalHealthInsurance).toBeGreaterThan(0)
    expect(res.netTakeHome.nursingCareInsurance).toBeGreaterThan(0)
    expect(res.netTakeHome.effectiveDeductionPct).toBeGreaterThan(8)
    expect(res.netTakeHome.effectiveDeductionPct).toBeLessThan(15)
  })

  it('applies statutory 70% NHI reduction and Stage 1 Nursing Care for low 10-year pensions', () => {
    const res = calculateNenkinForecast({
      currentAge: 38,
      retirementAge: 48,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 7_000_000,
      claimingAge: 65,
    })

    expect(res.isEligible).toBe(true)
    expect(res.netTakeHome.incomeTax).toBe(0)
    expect(res.netTakeHome.residentTax).toBe(0)
    expect(res.netTakeHome.nationalHealthInsurance).toBe(19_800)
    expect(res.netTakeHome.nursingCareInsurance).toBe(24_000)
    expect(res.netTakeHome.effectiveDeductionPct).toBeLessThan(10)
  })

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
    // Tier 2: ¥500,000 * (5.481 / 1000) * 0.963 * 480 = ¥1,266,769
    expect(res.baseAt65.koseiAnnual).toBe(
      Math.round(
        500_000 *
          NENKIN_CONSTANTS.koseiMultiplier *
          NENKIN_CONSTANTS.koseiRevaluationFactor2026 *
          480
      )
    )
    expect(res.baseAt65.totalAnnual).toBe(
      res.baseAt65.kokuminAnnual + res.baseAt65.koseiAnnual
    )
    expect(res.adjusted.totalAnnual).toBe(res.baseAt65.totalAnnual)
  })

  it('steps up the Kosei Nenkin monthly remuneration cap along the enacted 2026–2029 reform schedule and splits bonus caps', () => {
    expect(getKoseiMonthlyCapForYear(2026)).toBe(650_000)
    expect(getKoseiMonthlyCapForYear(2027)).toBe(660_000)
    expect(getKoseiMonthlyCapForYear(2028)).toBe(690_000)
    expect(Math.round(getKoseiMonthlyCapForYear(2029))).toBe(723_333)
    expect(getKoseiMonthlyCapForYear(2030)).toBe(750_000)

    // Zero-bonus ¥12M/yr caps strictly at monthly ceiling (¥750k/mo in 2030+)
    expect(annualSalaryToCappedMonthlyRemuneration(12_000_000, 2030, 0)).toBe(
      750_000
    )
    // ¥12M/yr with ¥3M bonus -> ¥9M base (¥750k/mo) + ¥3M bonus (¥250k/mo) = ¥1M/mo
    expect(
      annualSalaryToCappedMonthlyRemuneration(12_000_000, 2030, 3_000_000)
    ).toBeCloseTo(NENKIN_CONSTANTS.koseiAnnualCombinedCap2030 / 12, 2)

    const noBonus = calculateNenkinForecast({
      currentAge: 35,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 60,
      pastAvgAnnualSalary: 12_000_000,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 12_000_000,
      futureAnnualBonus: 0,
      claimingAge: 65,
    })
    const withBonus = calculateNenkinForecast({
      currentAge: 35,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 60,
      pastAvgAnnualSalary: 12_000_000,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 12_000_000,
      futureAnnualBonus: 2_400_000,
      claimingAge: 65,
    })

    expect(noBonus.avgStandardMonthlyRemuneration).toBeLessThan(750_000)
    expect(withBonus.avgStandardMonthlyRemuneration).toBeGreaterThan(
      noBonus.avgStandardMonthlyRemuneration
    )
    expect(withBonus.baseAt65.koseiAnnual).toBeGreaterThan(
      noBonus.baseAt65.koseiAnnual
    )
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
    expect(cap5.estimatedPaidIn).toBe(
      NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 60
    )
    expect(cap5.withholdingTax).toBe(0)
    expect(cap5.grossAmount).toBe(
      Math.round(NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 0.5 * 60)
    )
    expect(res.estimatedPastContributions).toBe(
      NENKIN_CONSTANTS.kokuminMonthlyPremium2026 * 120
    )
    expect(res.estimatedTotalContributions).toBe(
      res.estimatedPastContributions + res.estimatedFutureContributions
    )
    expect(res.avgMonthlyContribution).toBe(
      NENKIN_CONSTANTS.kokuminMonthlyPremium2026
    )
  })

  it('calculates Kosei Nenkin Lump-Sum Withdrawal milestones (1–5+ yrs) with 20.42% refundable withholding', () => {
    const res = calculateNenkinForecast({
      currentAge: 30,
      retirementAge: 35,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 24,
      pastAvgAnnualSalary: 6_000_000, // ¥500,000/mo
      futureEnrollment: 'kosei',
      futureAnnualSalary: 6_000_000, // ¥500,000/mo
      claimingAge: 65,
    })

    expect(res.lumpSumMilestones).toHaveLength(5)
    // 1 yr (12 mo): employee paid in = ¥500k * 12 * 9.15% = ¥549,000; gross refund = ¥500k * 1.1 = ¥550,000
    expect(res.lumpSumMilestones[0].estimatedPaidIn).toBe(549_000)
    expect(res.lumpSumMilestones[0].grossAmount).toBe(550_000)
    // 3 yrs (36 mo): ¥500k * 3.3 = ¥1,650,000
    expect(res.lumpSumMilestones[2].grossAmount).toBe(1_650_000)
    // 5+ yrs (60 mo cap): employee paid in = ¥2,745,000; gross refund = ¥500k * 5.5 = ¥2,750,000
    const cap5 = res.lumpSumMilestones[4]
    expect(cap5.isMaxCap).toBe(true)
    expect(cap5.estimatedPaidIn).toBe(2_745_000)
    expect(cap5.grossAmount).toBe(2_750_000)
    expect(cap5.withholdingTax).toBe(Math.floor(2_750_000 * 0.2042))
    expect(cap5.initialNetAmount).toBe(cap5.grossAmount - cap5.withholdingTax)
    // Past 2 yrs (¥1,098,000) + Future 5 yrs (¥2,745,000) = ¥3,843,000 -> ¥45,750/mo
    expect(res.estimatedPastContributions).toBe(1_098_000)
    expect(res.estimatedTotalContributions).toBe(3_843_000)
    expect(res.avgMonthlyContribution).toBe(45_750)
    // 7 yrs total (< 10 yrs) -> ineligible, so breakEvenAge is null
    expect(res.breakEvenAge).toBeNull()
  })

  it('computes break-even age and aligns ¥150k/mo net pension with Tokyo resident-tax-payer Nursing Care tier', () => {
    const res = calculateNenkinForecast({
      currentAge: 38,
      retirementAge: 48,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 7_000_000,
      claimingAge: 65,
    })
    // ¥6,405,000 paid / ¥581,299/yr = 11.0 yrs -> Age 76.0
    expect(res.breakEvenAge).toBe(76)

    // ¥150k/mo (¥1.8M/yr) -> Stage 6 Nursing Care (¥68k/yr), net ~¥137.6k/mo (91.7%)
    const midNet = calculateNenkinForecast({
      currentAge: 25,
      retirementAge: 65,
      pastKokuminOnlyMonths: 0,
      pastKoseiMonths: 0,
      pastAvgAnnualSalary: 0,
      futureEnrollment: 'kosei',
      futureAnnualSalary: 4_500_000,
      claimingAge: 65,
    })
    expect(midNet.netTakeHome.nursingCareInsurance).toBe(68_000)
  })
})

describe('formatNenkinJpy', () => {
  it('formats yen with commas and ¥ prefix', () => {
    expect(formatNenkinJpy(847300)).toBe('¥847,300')
    expect(formatNenkinJpy(0)).toBe('¥0')
  })
})
