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
  { url: 'animals', text: 'animals' },
  { url: 'typing-game', text: 'typing game' },
]

export const toolsNavLinks: NavLinkItem[] = [
  { url: 'cpf-forecast', text: 'cpf forecast' },
  { url: 'sg-life-expectancy', text: 'sg life expectancy' },
  { url: 'japan-tax', text: 'japan tax' },
  { url: 'nenkin-forecast', text: 'nenkin forecast' },
  { url: 'transcribe', text: 'transcribe' },
  { url: 'translate', text: 'translate' },
]

export const primaryNavLinks: NavLinkItem[] = [
  { url: 'about', text: 'about' },
  { url: 'travel', text: 'travel' },
  { url: 'iron-bastion', text: 'iron bastion' },
]

export const navEntries: NavEntry[] = [
  { url: 'about', text: 'about' },
  { group: 'personal', items: personalNavLinks },
  { group: 'tools', items: toolsNavLinks },
  { url: 'travel', text: 'travel' },
  { url: 'iron-bastion', text: 'iron bastion' },
]

export const navLinks: NavLinkItem[] = [
  ...primaryNavLinks,
  ...personalNavLinks,
  ...toolsNavLinks,
]
