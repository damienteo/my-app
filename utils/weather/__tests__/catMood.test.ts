import { formatCatWeatherTooltip, resolveCatWeatherMood } from '../catMood'

describe('resolveCatWeatherMood', () => {
  it('prioritizes snow over cold temperatures', () => {
    expect(
      resolveCatWeatherMood({ icon: '13d', description: 'light snow', temp: 1 })
    ).toBe('snow')
    expect(
      resolveCatWeatherMood({ icon: '04d', description: 'Sleet', temp: 2 })
    ).toBe('snow')
  })

  it('prioritizes rain over cold temperatures', () => {
    expect(
      resolveCatWeatherMood({ icon: '10d', description: 'light rain', temp: 9 })
    ).toBe('rain')
    expect(
      resolveCatWeatherMood({
        icon: '11n',
        description: 'thunderstorm',
        temp: 22,
      })
    ).toBe('rain')
  })

  it('returns cold (scarf) when dry and 14°C or below', () => {
    expect(
      resolveCatWeatherMood({ icon: '01d', description: 'clear sky', temp: 10 })
    ).toBe('cold')
    expect(
      resolveCatWeatherMood({
        icon: '04n',
        description: 'broken clouds',
        temp: 14,
      })
    ).toBe('cold')
  })

  it('returns sunny (sunglasses) on warm clear or partly cloudy days', () => {
    expect(
      resolveCatWeatherMood({ icon: '01d', description: 'clear sky', temp: 24 })
    ).toBe('sunny')
    expect(
      resolveCatWeatherMood({
        icon: '02d',
        description: 'few clouds',
        temp: 18,
      })
    ).toBe('sunny')
  })

  it('returns default on cool clear days between 15°C and 17°C', () => {
    expect(
      resolveCatWeatherMood({ icon: '01d', description: 'clear sky', temp: 16 })
    ).toBe('default')
  })

  it('returns night on mild clear nights', () => {
    expect(
      resolveCatWeatherMood({ icon: '01n', description: 'clear sky', temp: 16 })
    ).toBe('night')
    expect(
      resolveCatWeatherMood({
        icon: '02n',
        description: 'few clouds',
        temp: 20,
      })
    ).toBe('night')
  })

  it('falls back to default for overcast mild weather or missing input', () => {
    expect(
      resolveCatWeatherMood({
        icon: '04d',
        description: 'overcast clouds',
        temp: 19,
      })
    ).toBe('default')
    expect(resolveCatWeatherMood(null)).toBe('default')
    expect(resolveCatWeatherMood(undefined)).toBe('default')
  })
})

describe('formatCatWeatherTooltip', () => {
  it('formats Shinjuku temperature and description when available', () => {
    expect(
      formatCatWeatherTooltip({
        mood: 'cold',
        temp: 10.6,
        description: 'clear sky',
      })
    ).toBe('Shinjuku · 11°C · clear sky')
  })

  it('falls back cleanly when weather data is unavailable', () => {
    expect(
      formatCatWeatherTooltip({
        mood: 'default',
        temp: null,
        description: null,
      })
    ).toBe('Cartoon cat mascot')
  })
})
