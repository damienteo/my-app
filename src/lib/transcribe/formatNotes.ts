import type { TranscriptLine } from './types'

/**
 * Formats finalized transcript lines into clean, readable plain text for
 * Apple Notes (`navigator.share`) or clipboard copy.
 */
export function formatLinesForNotes(
  sessionTitle: string,
  lines: TranscriptLine[]
): string {
  const header = sessionTitle.trim() || 'Japanese Practice Session'
  if (lines.length === 0) return header

  const blocks = lines.map((line) => {
    const parts = [line.japanese, line.romaji, line.english].filter((part) =>
      Boolean(part.trim())
    )
    return parts.join('\n')
  })

  return `${header}\n\n${blocks.join('\n\n')}`
}
