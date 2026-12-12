import en from '../../messages/en.json'
import jp from '../../messages/jp.json'

const metadataPages = [
  'home',
  'about',
  'portfolio',
  'dailyChecks',
  'cpfForecast',
  'japanTax',
  'travel',
  'animals',
  'notFound',
] as const

describe('Metadata messages', () => {
  it('has the same Metadata keys in English and Japanese', () => {
    expect(Object.keys(jp.Metadata).sort()).toEqual(
      Object.keys(en.Metadata).sort()
    )
  })

  it('gives every page a title and description in both locales', () => {
    for (const page of metadataPages) {
      expect(en.Metadata[page].title.length).toBeGreaterThan(0)
      expect(en.Metadata[page].description.length).toBeGreaterThan(0)
      expect(jp.Metadata[page].title.length).toBeGreaterThan(0)
      expect(jp.Metadata[page].description.length).toBeGreaterThan(0)
    }
  })

  it('keeps home, about metadata, and AboutPage tagline in sync', () => {
    expect(en.Metadata.about.description).toBe(en.Metadata.home.description)
    expect(en.AboutPage.tagline).toBe(en.Metadata.home.description)
    expect(jp.Metadata.about.description).toBe(jp.Metadata.home.description)
    expect(jp.AboutPage.tagline).toBe(jp.Metadata.home.description)
  })
})
