import { summarizeNext12hRain } from '../rainAlert'

describe('summarizeNext12hRain', () => {
  it('returns no rain alert when forecast list is empty', () => {
    expect(summarizeNext12hRain([])).toEqual({
      maxPopPercent: 0,
      firstLikelyTime: null,
      umbrellaRecommended: false,
    })
  })

  it('recommends an umbrella when pop >= 40% in the next 12 hours (Asia/Tokyo time)', () => {
    // 2026-12-05T03:00:00Z = 12:00 JST, 2026-12-05T06:00:00Z = 15:00 JST
    const slots = [
      { dt: Date.UTC(2026, 11, 5, 3, 0, 0) / 1000, pop: 0.15 },
      { dt: Date.UTC(2026, 11, 5, 6, 0, 0) / 1000, pop: 0.7 },
      { dt: Date.UTC(2026, 11, 5, 9, 0, 0) / 1000, pop: 0.5 },
      { dt: Date.UTC(2026, 11, 5, 12, 0, 0) / 1000, pop: 0.2 },
      // 5th slot (15h away) should be ignored
      { dt: Date.UTC(2026, 11, 5, 15, 0, 0) / 1000, pop: 0.95 },
    ]

    expect(summarizeNext12hRain(slots)).toEqual({
      maxPopPercent: 70,
      firstLikelyTime: '15:00',
      umbrellaRecommended: true,
    })
  })

  it('does not recommend an umbrella when max pop < 40%', () => {
    const slots = [
      { dt: Date.UTC(2026, 11, 5, 3, 0, 0) / 1000, pop: 0.1 },
      { dt: Date.UTC(2026, 11, 5, 6, 0, 0) / 1000, pop: 0.35 },
    ]

    expect(summarizeNext12hRain(slots)).toEqual({
      maxPopPercent: 35,
      firstLikelyTime: null,
      umbrellaRecommended: false,
    })
  })
})
