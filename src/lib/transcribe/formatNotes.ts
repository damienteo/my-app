import type { MeetingSummary, TranscriptLine, VocabItem } from './types'

/**
 * Formats finalized transcript lines (plus optional meeting summary and
 * extracted vocabulary) into clean, readable plain text for Apple Notes
 * (`navigator.share`) or clipboard copy.
 */
export function formatLinesForNotes(
  sessionTitle: string,
  lines: TranscriptLine[],
  vocabItems?: VocabItem[],
  meetingSummary?: MeetingSummary | null
): string {
  const header = sessionTitle.trim() || 'Japanese Practice Session'
  const hasSummary = Boolean(
    meetingSummary &&
    (meetingSummary.currentIssue.trim() ||
      meetingSummary.keyPoints.length > 0 ||
      meetingSummary.nextSteps.length > 0)
  )

  if (
    lines.length === 0 &&
    (!vocabItems || vocabItems.length === 0) &&
    !hasSummary
  ) {
    return header
  }

  const blocks: string[] = []

  if (hasSummary && meetingSummary) {
    const summaryParts: string[] = ['Meeting Summary']
    if (meetingSummary.currentIssue.trim()) {
      summaryParts.push(`Current Issue: ${meetingSummary.currentIssue.trim()}`)
    }
    if (meetingSummary.keyPoints.length > 0) {
      summaryParts.push(
        'Key Points:\n' +
          meetingSummary.keyPoints.map((point) => `• ${point}`).join('\n')
      )
    }
    if (meetingSummary.nextSteps.length > 0) {
      summaryParts.push(
        'Next Steps:\n' +
          meetingSummary.nextSteps
            .map((step) =>
              step.owner
                ? `• [${step.owner}] ${step.action}`
                : `• ${step.action}`
            )
            .join('\n')
      )
    }
    blocks.push(summaryParts.join('\n'))
  }

  for (const line of lines) {
    const ordered =
      line.language === 'en' && line.english.trim()
        ? [line.english, line.japanese, line.romaji]
        : [line.japanese, line.romaji, line.english]
    const parts = ordered.filter((part) => Boolean(part.trim()))
    if (parts.length > 0) {
      blocks.push(parts.join('\n'))
    }
  }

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
