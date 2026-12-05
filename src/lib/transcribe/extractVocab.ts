import { GoogleGenAI, Type, type Schema } from '@google/genai'
import {
  DEFAULT_TRANSCRIBE_MODEL,
  TranscribeConfigError,
  isQuotaOrBillingError,
} from './geminiTranscribe'
import { extractErrorStatus, type QuotaCooldownStore } from './quotaCooldown'
import type { ExtractVocabResponse, TranscriptLine, VocabItem } from './types'

export const VOCAB_TIMEOUT_MS = 25_000
const MAX_LINES_FOR_VOCAB = 80

const VOCAB_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          reading: { type: Type.STRING },
          meaning: { type: Type.STRING },
          level: { type: Type.STRING },
          exampleSentence: { type: Type.STRING },
          note: { type: Type.STRING },
        },
        required: [
          'term',
          'reading',
          'meaning',
          'level',
          'exampleSentence',
          'note',
        ],
      },
    },
  },
  required: ['items'],
}

export function buildExtractVocabPrompt(lines: TranscriptLine[]): string {
  const transcriptLines = lines
    .slice(0, MAX_LINES_FOR_VOCAB)
    .map((line, index) => {
      const primary = line.japanese || line.english
      const secondary =
        line.japanese && line.english ? ` (${line.english})` : ''
      return `${index + 1}. ${primary}${secondary}`
    })
    .filter(Boolean)

  return [
    'You are a language tutor analyzing a conversation practice transcript (Japanese, Mandarin Chinese, and/or English).',
    'Extract 5 to 10 of the most useful intermediate-to-advanced vocabulary words, expressions, or grammar points that appeared in the transcript.',
    'For Japanese, focus on JLPT N3-N1 words, natural conversational phrases, or grammar patterns. For Mandarin, focus on HSK 3-6 words or idioms.',
    'Return a JSON object with an "items" array. Each item must have:',
    '- "term": The word, phrase, or grammar pattern as written in the transcript.',
    '- "reading": Furigana/kana + romaji for Japanese, Pinyin for Mandarin, or "" for English.',
    '- "meaning": Concise English definition or translation.',
    '- "level": Short level tag like "JLPT N2", "JLPT N1", "Conversational", or "HSK 4".',
    '- "exampleSentence": The exact (or lightly cleaned) sentence from the transcript where it appeared.',
    '- "note": One brief usage or nuance tip in English (1 sentence max).',
    '',
    'Transcript:',
    ...transcriptLines,
  ].join('\n')
}

export function parseVocabJson(rawText: string): VocabItem[] {
  const parsed = JSON.parse(rawText) as { items?: unknown }
  if (!parsed || !Array.isArray(parsed.items)) {
    return []
  }

  return parsed.items
    .map((entry): VocabItem | null => {
      if (!entry || typeof entry !== 'object') return null
      const obj = entry as Record<string, unknown>
      const term = typeof obj.term === 'string' ? obj.term.trim() : ''
      const reading = typeof obj.reading === 'string' ? obj.reading.trim() : ''
      const meaning = typeof obj.meaning === 'string' ? obj.meaning.trim() : ''
      const level = typeof obj.level === 'string' ? obj.level.trim() : ''
      const exampleSentence =
        typeof obj.exampleSentence === 'string'
          ? obj.exampleSentence.trim()
          : ''
      const note = typeof obj.note === 'string' ? obj.note.trim() : ''

      if (!term || !meaning) return null
      return {
        term,
        reading,
        meaning,
        level,
        exampleSentence,
        note,
      }
    })
    .filter((item): item is VocabItem => item !== null)
}

export { toAnkiCsv } from './ankiCsv'

export interface ExtractVocabParams {
  lines: TranscriptLine[]
  model?: string
  paidApiKey?: string
  freeApiKey?: string
}

export type GenerateVocabFn = (args: {
  apiKey: string
  model: string
  prompt: string
}) => Promise<string>

async function defaultGenerateVocab({
  apiKey,
  model,
  prompt,
}: Parameters<GenerateVocabFn>[0]): Promise<string> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: VOCAB_RESPONSE_SCHEMA,
      temperature: 0.2,
      abortSignal: AbortSignal.timeout(VOCAB_TIMEOUT_MS),
    },
  })

  return response.text?.trim() ?? '{"items":[]}'
}

export async function extractVocabWithFallback(
  params: ExtractVocabParams,
  generateFn: GenerateVocabFn = defaultGenerateVocab,
  cooldownStore?: QuotaCooldownStore
): Promise<ExtractVocabResponse> {
  const model = params.model?.trim() || DEFAULT_TRANSCRIBE_MODEL
  const prompt = buildExtractVocabPrompt(params.lines)
  const paidKey = params.paidApiKey?.trim()
  const freeKey = params.freeApiKey?.trim()

  if (!paidKey && !freeKey) {
    throw new TranscribeConfigError(
      'GEMINI_API_KEY_PAID and GEMINI_API_KEY_FREE are not configured'
    )
  }

  const skipPaid =
    Boolean(paidKey) &&
    Boolean(freeKey) &&
    Boolean(cooldownStore && (await cooldownStore.isInCooldown()))

  if (paidKey && !skipPaid) {
    try {
      const rawText = await generateFn({
        apiKey: paidKey,
        model,
        prompt,
      })
      return {
        items: parseVocabJson(rawText),
        usedFreeTier: false,
        model,
      }
    } catch (err) {
      if (!isQuotaOrBillingError(err) || !freeKey) {
        throw err
      }
      await cooldownStore?.markCooldown(extractErrorStatus(err))
    }
  }

  const rawText = await generateFn({
    apiKey: freeKey!,
    model,
    prompt,
  })
  return {
    items: parseVocabJson(rawText),
    usedFreeTier: true,
    model,
  }
}
