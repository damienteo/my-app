import en from '../../messages/en.json'
import jp from '../../messages/jp.json'
import {
  isNavGroup,
  navEntries,
  navLinks,
  personalNavLinks,
  primaryNavLinks,
} from '../../src/config/navLinks'

describe('navLinks configuration', () => {
  it('groups Blog, Daily Checks, and Portfolio in order under Personal', () => {
    expect(personalNavLinks.map((item) => item.url)).toEqual([
      'blog',
      'daily-checks',
      'portfolio',
    ])

    const personalEntry = navEntries.find(
      (entry) => isNavGroup(entry) && entry.group === 'personal'
    )
    expect(personalEntry).toBeDefined()
    expect(
      personalEntry && isNavGroup(personalEntry)
        ? personalEntry.items.map((item) => item.url)
        : []
    ).toEqual(['blog', 'daily-checks', 'portfolio'])
  })

  it('orders desktop top-level entries cleanly without duplicates', () => {
    const topLevelKeys = navEntries.map((entry) =>
      isNavGroup(entry) ? entry.group : entry.url
    )
    expect(topLevelKeys).toEqual([
      'about',
      'personal',
      'cpf-forecast',
      'japan-tax',
      'travel',
      'animals',
      'transcribe',
    ])

    expect(primaryNavLinks.map((item) => item.url)).toEqual([
      'about',
      'cpf-forecast',
      'japan-tax',
      'travel',
      'animals',
      'transcribe',
    ])

    const allUrls = navLinks.map((item) => item.url)
    expect(new Set(allUrls).size).toBe(allUrls.length)
    expect(allUrls).toHaveLength(
      primaryNavLinks.length + personalNavLinks.length
    )
  })

  it('defines all NavLinks labels in both English and Japanese messages', () => {
    const enNav = en.NavLinks as Record<string, string>
    const jpNav = jp.NavLinks as Record<string, string>

    expect(enNav.signOut).toBeTruthy()
    expect(jpNav.signOut).toBeTruthy()

    for (const entry of navEntries) {
      if (isNavGroup(entry)) {
        expect(enNav[entry.group]).toBeTruthy()
        expect(jpNav[entry.group]).toBeTruthy()
        for (const item of entry.items) {
          expect(enNav[item.text]).toBeTruthy()
          expect(jpNav[item.text]).toBeTruthy()
        }
      } else {
        expect(enNav[entry.text]).toBeTruthy()
        expect(jpNav[entry.text]).toBeTruthy()
      }
    }
  })
})
