export interface NavLinkItem {
  url: string
  text: string
}

export interface NavGroupItem {
  group: string
  items: NavLinkItem[]
}

export type NavEntry = NavLinkItem | NavGroupItem

export const isNavGroup = (entry: NavEntry): entry is NavGroupItem =>
  'items' in entry

export const personalNavLinks: NavLinkItem[] = [
  { url: 'blog', text: 'blog' },
  { url: 'daily-checks', text: 'daily checks' },
  { url: 'portfolio', text: 'portfolio' },
]

export const primaryNavLinks: NavLinkItem[] = [
  { url: 'about', text: 'about' },
  { url: 'cpf-forecast', text: 'cpf forecast' },
  { url: 'japan-tax', text: 'japan tax' },
  { url: 'travel', text: 'travel' },
  { url: 'animals', text: 'animals' },
  { url: 'transcribe', text: 'transcribe' },
]

export const navEntries: NavEntry[] = [
  { url: 'about', text: 'about' },
  { group: 'personal', items: personalNavLinks },
  { url: 'cpf-forecast', text: 'cpf forecast' },
  { url: 'japan-tax', text: 'japan tax' },
  { url: 'travel', text: 'travel' },
  { url: 'animals', text: 'animals' },
  { url: 'transcribe', text: 'transcribe' },
]

export const navLinks: NavLinkItem[] = [...primaryNavLinks, ...personalNavLinks]
