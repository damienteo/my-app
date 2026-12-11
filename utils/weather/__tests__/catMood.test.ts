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

  it('returns cold (scarf) when dry and 19°C or below', () => {
    expect(
      resolveCatWeatherMood({ icon: '01d', description: 'clear sky', temp: 12 })
    ).toBe('cold')
    expect(
      resolveCatWeatherMood({
        icon: '04n',
        description: 'broken clouds',
        temp: 19,
      })
    ).toBe('cold')
  })

  it('returns sunny (sunglasses) on clear or partly cloudy days above 19°C', () => {
    expect(
      resolveCatWeatherMood({ icon: '01d', description: 'clear sky', temp: 20 })
    ).toBe('sunny')
    expect(
      resolveCatWeatherMood({
        icon: '02d',
        description: 'few clouds',
        temp: 28,
      })
    ).toBe('sunny')
  })

  it('returns default on cloudy or overcast days above 19°C', () => {
    expect(
      resolveCatWeatherMood({
        icon: '03d',
        description: 'scattered clouds',
        temp: 22,
      })
    ).toBe('default')
    expect(
      resolveCatWeatherMood({
        icon: '04d',
        description: 'overcast clouds',
        temp: 28,
      })
    ).toBe('default')
  })

  it('returns night on warm clear nights above 19°C', () => {
    expect(
      resolveCatWeatherMood({ icon: '01n', description: 'clear sky', temp: 22 })
    ).toBe('night')
    expect(
      resolveCatWeatherMood({
        icon: '02n',
        description: 'few clouds',
        temp: 25,
      })
    ).toBe('night')
  })

  it('falls back to default for overcast comfortable weather or missing input', () => {
    expect(
      resolveCatWeatherMood({
        icon: '04d',
        description: 'overcast clouds',
        temp: 24,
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

  it('formats Japanese Shinjuku tooltip and fallback cleanly', () => {
    expect(
      formatCatWeatherTooltip(
        {
          mood: 'cold',
          temp: 10.6,
          description: 'broken clouds',
        },
        'jp'
      )
    ).toBe('新宿 · 11°C · 寒い')
    expect(
      formatCatWeatherTooltip(
        {
          mood: 'default',
          temp: null,
          description: null,
        },
        'jp'
      )
    ).toBe('猫のマスコット')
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
