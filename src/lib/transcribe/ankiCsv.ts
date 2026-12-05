import type { VocabItem } from './types'

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
  if (/[",\n]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`
  }
  return normalized
}

/**
 * Formats extracted vocabulary items as a UTF-8 BOM CSV (`Front,Back`) ready
 * for Anki desktop/mobile import.
 */
export function toAnkiCsv(items: VocabItem[]): string {
  const rows = ['Front,Back']

  for (const item of items) {
    const front = item.reading ? `${item.term} (${item.reading})` : item.term
    const backParts = [
      item.level ? `[${item.level}] ${item.meaning}` : item.meaning,
      item.exampleSentence,
      item.note,
    ].filter((part) => Boolean(part.trim()))

    rows.push(`${escapeCsvCell(front)},${escapeCsvCell(backParts.join('\n'))}`)
  }

  return `\uFEFF${rows.join('\r\n')}`
}
