import type { TranscriptLine, VocabItem } from './types'

/**
 * Formats finalized transcript lines (and optional extracted vocabulary) into
 * clean, readable plain text for Apple Notes (`navigator.share`) or clipboard copy.
 */
export function formatLinesForNotes(
  sessionTitle: string,
  lines: TranscriptLine[],
  vocabItems?: VocabItem[]
): string {
  const header = sessionTitle.trim() || 'Japanese Practice Session'
  if (lines.length === 0 && (!vocabItems || vocabItems.length === 0)) {
    return header
  }

  const blocks = lines.map((line) => {
    const parts = [line.japanese, line.romaji, line.english].filter((part) =>
      Boolean(part.trim())
    )
    const speaker = line.speaker?.trim()
    if (speaker && parts.length > 0) {
      parts[0] = `[${speaker}] ${parts[0]}`
    }
    return parts.join('\n')
  })

  if (vocabItems && vocabItems.length > 0) {
    const vocabLines = vocabItems.map((item) => {
      const head = item.reading ? `${item.term} (${item.reading})` : item.term
      const level = item.level ? ` [${item.level}]` : ''
      const example = item.exampleSentence ? `\n  ${item.exampleSentence}` : ''
      const note = item.note ? `\n  ${item.note}` : ''
      return `• ${head}${level} — ${item.meaning}${example}${note}`
    })
    blocks.push(`Vocabulary & Grammar\n${vocabLines.join('\n')}`)
  }

  return `${header}\n\n${blocks.join('\n\n')}`
}
