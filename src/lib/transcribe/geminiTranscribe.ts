import {
  ApiError,
  GoogleGenAI,
  Type,
  createPartFromBase64,
  type Schema,
} from '@google/genai'
import { extractErrorStatus, type QuotaCooldownStore } from './quotaCooldown'
import type {
  TranscribeResponse,
  TranscriptLanguage,
  TranscriptLine,
} from './types'

export const DEFAULT_TRANSCRIBE_MODEL = 'gemini-3.1-flash-lite'
export const TRANSCRIBE_TIMEOUT_MS = 28_000
export const MAX_CONTEXT_LINES = 5
export const MAX_CONTEXT_CHARS = 600

const TRANSCRIBE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          language: {
            type: Type.STRING,
            enum: ['ja', 'zh', 'en', 'mixed'],
          },
          japanese: { type: Type.STRING },
          romaji: { type: Type.STRING },
          english: { type: Type.STRING },
        },
        required: ['language', 'japanese', 'romaji', 'english'],
      },
    },
  },
  required: ['lines'],
}

export function sanitizeRecentContext(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const cleaned: string[] = []
  let totalChars = 0

  for (const item of raw.slice(-MAX_CONTEXT_LINES)) {
    if (typeof item !== 'string') continue
    const line = item.trim()
    if (!line) continue
    if (totalChars + line.length > MAX_CONTEXT_CHARS) break
    cleaned.push(line)
    totalChars += line.length
  }

  return cleaned
}

export function buildTranscribePrompt(recentContext: string[]): string {
  const parts = [
    'You are transcribing live spoken conversation practice (Japanese, Mandarin Chinese, and/or English).',
    'Listen carefully to the audio clip and return a JSON object with a "lines" array (line by line).',
    'Each item in "lines" must contain "language", "japanese", "romaji", and "english":',
    '- If spoken in Japanese:',
    '  - "language": "ja"',
    '  - "japanese": Natural Japanese transcription (kanji + kana as spoken).',
    '  - "romaji": Spaced Hepburn romaji (e.g., "Kyou wa ii tenki desu ne").',
    '  - "english": Natural English translation.',
    '- If spoken in Mandarin Chinese:',
    '  - "language": "zh"',
    '  - "japanese": Mandarin Chinese transcription in Chinese characters.',
    '  - "romaji": Spaced Hanyu Pinyin with tone marks (e.g., "Nǐ hǎo ma?").',
    '  - "english": Natural English translation.',
    '- If spoken in English:',
    '  - "language": "en"',
    '  - "japanese": Natural Japanese translation (kanji + kana).',
    '  - "romaji": Spaced Hepburn romaji of the Japanese translation (e.g., "Sanji ni aimashou").',
    '  - "english": Exact English transcription.',
    '- If mixed languages are spoken in one utterance, use "language": "mixed" and provide the original text in "japanese", pronunciation in "romaji", and English meaning in "english".',
    'Rules:',
    '- If the audio contains only silence, breathing, coughs, laughter, background noise, or unintelligible sound, return {"lines": []}. Never invent or hallucinate filler phrases.',
  ]

  if (recentContext.length > 0) {
    parts.push(
      '',
      'Recent conversation context (use only to resolve omitted subjects or character readings, do not re-transcribe):',
      ...recentContext.map((line, i) => `${i + 1}. ${line}`)
    )
  }

  return parts.join('\n')
}

const VALID_LANGUAGES = new Set<TranscriptLanguage>(['ja', 'zh', 'en', 'mixed'])

export function parseTranscribeJson(rawText: string): TranscriptLine[] {
  const parsed = JSON.parse(rawText) as { lines?: unknown }
  if (!parsed || !Array.isArray(parsed.lines)) {
    return []
  }

  return parsed.lines
    .map((entry): TranscriptLine | null => {
      if (!entry || typeof entry !== 'object') return null
      const obj = entry as Record<string, unknown>
      const rawLang =
        typeof obj.language === 'string' ? obj.language.trim() : ''
      const language = VALID_LANGUAGES.has(rawLang as TranscriptLanguage)
        ? (rawLang as TranscriptLanguage)
        : undefined
      const japanese =
        typeof obj.japanese === 'string' ? obj.japanese.trim() : ''
      const romaji = typeof obj.romaji === 'string' ? obj.romaji.trim() : ''
      const english = typeof obj.english === 'string' ? obj.english.trim() : ''
      if (!japanese && !english) return null
      return {
        ...(language ? { language } : {}),
        japanese,
        romaji,
        english,
      }
    })
    .filter((item): item is TranscriptLine => item !== null)
}

export function isQuotaOrBillingError(err: unknown): boolean {
  if (
    err instanceof ApiError ||
    (err && typeof err === 'object' && 'status' in err)
  ) {
    const status = (err as { status?: number }).status
    const message =
      err instanceof Error
        ? err.message.toLowerCase()
        : String(err).toLowerCase()

    if (status === 402 || status === 429) {
      return true
    }

    if (
      status === 403 &&
      /(quota|billing|spend|budget|exhausted|balance|credit)/i.test(message)
    ) {
      return true
    }
  }

  if (err instanceof Error) {
    const msg = err.message.toLowerCase()
    if (msg.includes('resource_exhausted') || msg.includes('quota exceeded')) {
      return true
    }
  }

  return false
}

export interface TranscribeCallParams {
  audioBase64: string
  mimeType: string
  recentContext: string[]
  model?: string
  paidApiKey?: string
  freeApiKey?: string
}

export type GenerateTranscribeFn = (args: {
  apiKey: string
  model: string
  prompt: string
  audioBase64: string
  mimeType: string
}) => Promise<string>

async function defaultGenerateTranscribe({
  apiKey,
  model,
  prompt,
  audioBase64,
  mimeType,
}: Parameters<GenerateTranscribeFn>[0]): Promise<string> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: [prompt, createPartFromBase64(audioBase64, mimeType)],
    config: {
      responseMimeType: 'application/json',
      responseSchema: TRANSCRIBE_RESPONSE_SCHEMA,
      temperature: 0.1,
      abortSignal: AbortSignal.timeout(TRANSCRIBE_TIMEOUT_MS),
    },
  })

  return response.text?.trim() ?? '{"lines":[]}'
}

export async function transcribeAudioWithFallback(
  params: TranscribeCallParams,
  generateFn: GenerateTranscribeFn = defaultGenerateTranscribe,
  cooldownStore?: QuotaCooldownStore
): Promise<TranscribeResponse> {
  const model = params.model?.trim() || DEFAULT_TRANSCRIBE_MODEL
  const prompt = buildTranscribePrompt(params.recentContext)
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
        audioBase64: params.audioBase64,
        mimeType: params.mimeType,
      })
      return {
        lines: parseTranscribeJson(rawText),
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
    audioBase64: params.audioBase64,
    mimeType: params.mimeType,
  })
  return {
    lines: parseTranscribeJson(rawText),
    usedFreeTier: true,
    model,
  }
}

export class TranscribeConfigError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TranscribeConfigError'
  }
}
