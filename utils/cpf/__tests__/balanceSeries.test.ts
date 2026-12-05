import { buildYearlyBalanceSeries, formatCompactSgd } from '../balanceSeries'

describe('buildYearlyBalanceSeries', () => {
  it('keeps the year-end snapshot for each calendar year across pre-55 and post-55 histories', () => {
    const series = buildYearlyBalanceSeries(
      [
        {
          date: 'Jan 2026',
          category: 'Contribution',
          ordinaryAccount: 10_000,
          specialAccount: 5_000,
          mediSaveAccount: 4_000,
        },
        {
          date: 'Dec 2026',
          category: 'Interest',
          ordinaryAccount: 15_000,
          specialAccount: 8_000,
          mediSaveAccount: 6_000,
        },
      ],
      [
        {
          date: 'Dec 2027',
          category: 'Interest',
          ordinaryAccount: 12_000,
          specialAccount: 0,
          mediSaveAccount: 7_000,
          retirementAccount: 20_000,
        },
      ]
    )

    expect(series).toEqual([
      {
        year: '2026',
        ordinaryAccount: 15_000,
        specialAccount: 8_000,
        mediSaveAccount: 6_000,
        retirementAccount: 0,
        total: 29_000,
      },
      {
        year: '2027',
        ordinaryAccount: 12_000,
        specialAccount: 0,
        mediSaveAccount: 7_000,
        retirementAccount: 20_000,
        total: 39_000,
      },
    ])
  })

  it('formats compact SGD labels for chart axes', () => {
    expect(formatCompactSgd(0)).toBe('$0')
    expect(formatCompactSgd(250_000)).toBe('$250k')
    expect(formatCompactSgd(1_250_000)).toBe('$1.3M')
    expect(formatCompactSgd(2_000_000)).toBe('$2M')
  })
})
