import { GoogleGenAI } from '@google/genai'
import {
  DEFAULT_TRANSCRIBE_MODEL,
  isQuotaOrBillingError,
} from './geminiTranscribe'
import type { TranscriptLine } from './types'

export const DEFAULT_GDOC_FOLDER = 'Transcriptions'
const TITLE_TIMEOUT_MS = 6_000
const MAX_TITLE_SAMPLE_LINES = 15

/**
 * Formats a timestamp or Date as `[YYYY^DD^MM]` in the given time zone.
 */
export function formatBracketDate(
  isoOrDate: string | Date,
  timeZone = 'Asia/Tokyo'
): string {
  const parsed = isoOrDate instanceof Date ? isoOrDate : new Date(isoOrDate)
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026'
  const day = parts.find((p) => p.type === 'day')?.value ?? '01'
  const month = parts.find((p) => p.type === 'month')?.value ?? '01'

  return `[${year}^${day}^${month}]`
}

export function fallbackDescriptiveTitle(lines: TranscriptLine[]): string {
  const first = lines.find((l) => l.english.trim() || l.japanese.trim())
  const raw = (first?.english || first?.japanese || 'Japanese Practice').trim()
  const cleaned = raw.replace(/[\r\n]+/g, ' ').replace(/[.!?。！？]+$/, '')
  if (cleaned.length <= 48) return cleaned
  const sliced = cleaned.slice(0, 48)
  const lastSpace = sliced.lastIndexOf(' ')
  return (lastSpace > 20 ? sliced.slice(0, lastSpace) : sliced).trim()
}

export type GenerateTitleFn = (args: {
  apiKey: string
  model: string
  prompt: string
}) => Promise<string>

async function defaultGenerateTitle({
  apiKey,
  model,
  prompt,
}: Parameters<GenerateTitleFn>[0]): Promise<string> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      temperature: 0.2,
      maxOutputTokens: 32,
      abortSignal: AbortSignal.timeout(TITLE_TIMEOUT_MS),
    },
  })
  return response.text?.trim() ?? ''
}

function cleanGeneratedTitle(raw: string): string {
  return raw
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .replace(/^["'「『]+|["'」』.。]+$/g, '')
    .replace(/^\[[^\]]*\]\s*/, '')
    .trim()
}

export async function generateDescriptiveTitle(
  lines: TranscriptLine[],
  opts?: {
    model?: string
    paidApiKey?: string
    freeApiKey?: string
  },
  generateFn: GenerateTitleFn = defaultGenerateTitle
): Promise<string> {
  const paidKey = opts?.paidApiKey?.trim()
  const freeKey = opts?.freeApiKey?.trim()
  const model = opts?.model?.trim() || DEFAULT_TRANSCRIBE_MODEL

  if (!paidKey && !freeKey) {
    return fallbackDescriptiveTitle(lines)
  }

  const sample = lines
    .slice(0, MAX_TITLE_SAMPLE_LINES)
    .map((l) => l.english || l.japanese)
    .filter(Boolean)
    .join('\n')

  if (!sample) {
    return 'Japanese Practice'
  }

  const prompt = [
    'Write a concise 3 to 6 word English title describing this Japanese conversation practice transcript.',
    'Return ONLY the plain title text. No quotes, no brackets, no date, no trailing period.',
    '',
    sample,
  ].join('\n')

  if (paidKey) {
    try {
      const cleaned = cleanGeneratedTitle(
        await generateFn({ apiKey: paidKey, model, prompt })
      )
      if (cleaned) return cleaned
    } catch (err) {
      if (!isQuotaOrBillingError(err) || !freeKey) {
        return fallbackDescriptiveTitle(lines)
      }
    }
  }

  if (freeKey) {
    try {
      const cleaned = cleanGeneratedTitle(
        await generateFn({ apiKey: freeKey, model, prompt })
      )
      if (cleaned) return cleaned
    } catch {
      // Fall back to deterministic snippet
    }
  }

  return fallbackDescriptiveTitle(lines)
}

export async function buildGdocTitle(
  createdAt: string,
  lines: TranscriptLine[],
  opts?: {
    model?: string
    paidApiKey?: string
    freeApiKey?: string
    timeZone?: string
  },
  generateFn?: GenerateTitleFn
): Promise<string> {
  const datePrefix = formatBracketDate(createdAt, opts?.timeZone)
  const descriptive = await generateDescriptiveTitle(lines, opts, generateFn)
  return `${datePrefix} ${descriptive}`.trim()
}
