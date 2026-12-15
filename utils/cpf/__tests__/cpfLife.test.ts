import { estimateCpfLifePayout } from '../cpfLife'

describe('estimateCpfLifePayout', () => {
  it('calibrates 2026 FRS age-65 RA (~$338k) around ~$1,780/mo on Standard Plan', () => {
    const result = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 65,
      yearsToAge65: 10,
    })

    expect(result.belowAutoEnrolThreshold).toBe(false)
    expect(result.nominal.low).toBeGreaterThanOrEqual(1650)
    expect(result.nominal.high).toBeLessThanOrEqual(1920)
    expect(result.nominal.low).toBeLessThan(1780)
    expect(result.nominal.high).toBeGreaterThan(1780)
    // 10 years at 2.5% inflation should discount todayDollars noticeably
    expect(result.todayDollars.high).toBeLessThan(result.nominal.low)
  })

  it('applies up to +35% deferral boost when startAge is 70', () => {
    const at65 = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 65,
      yearsToAge65: 10,
    })
    const at70 = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 70,
      yearsToAge65: 10,
    })

    const mid65 = (at65.nominal.low + at65.nominal.high) / 2
    const mid70 = (at70.nominal.low + at70.nominal.high) / 2
    expect(mid70 / mid65).toBeCloseTo(1.35, 1)
    expect(at70.yearsToStartAge).toBe(15)
  })

  it('computes ~20% lower starting payout and 2%/yr milestones on Escalating Plan', () => {
    const standard = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 65,
      yearsToAge65: 10,
    })
    const escalating = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'escalating',
      startAge: 65,
      yearsToAge65: 10,
    })

    expect(escalating.nominal.low).toBeLessThan(standard.nominal.low)
    expect(escalating.escalatingMilestones).toBeDefined()
    expect(escalating.escalatingMilestones!.at75.low).toBeGreaterThan(
      escalating.nominal.low
    )
    expect(escalating.escalatingMilestones!.at85.low).toBeGreaterThan(
      escalating.escalatingMilestones!.at75.low
    )
  })

  it('flags RA balances below $60,000 as below auto-enrolment threshold', () => {
    const result = estimateCpfLifePayout({
      raAt65: 45_000,
      plan: 'standard',
      startAge: 65,
      yearsToAge65: 20,
    })

    expect(result.belowAutoEnrolThreshold).toBe(true)
    expect(result.principalBreakEvenAge).toBeNull()
    expect(result.escalatingCrossoverAge).toBeNull()
  })

  it('computes principal break-even (~Age 81) and Escalating vs Standard crossover (~Age 88)', () => {
    const std65 = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 65,
      yearsToAge65: 10,
    })
    const esc65 = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'escalating',
      startAge: 65,
      yearsToAge65: 10,
    })
    const std70 = estimateCpfLifePayout({
      raAt65: 338_400,
      plan: 'standard',
      startAge: 70,
      yearsToAge65: 10,
    })

    expect(std65.principalBreakEvenAge).toBeGreaterThanOrEqual(80)
    expect(std65.principalBreakEvenAge).toBeLessThanOrEqual(82)
    expect(esc65.principalBreakEvenAge).toBeGreaterThan(
      std65.principalBreakEvenAge!
    )
    expect(std65.escalatingCrossoverAge).toBeGreaterThanOrEqual(87)
    expect(std65.escalatingCrossoverAge).toBeLessThanOrEqual(89)
    expect(std70.escalatingCrossoverAge).toBeCloseTo(
      std65.escalatingCrossoverAge! + 5,
      1
    )
  })
})
