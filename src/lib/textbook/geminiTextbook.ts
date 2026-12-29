import {
  GoogleGenAI,
  Type,
  createPartFromBase64,
  type Schema,
} from '@google/genai'
import {
  TranscribeConfigError,
  isQuotaOrBillingError,
} from '@/src/lib/transcribe/geminiTranscribe'
import {
  extractErrorStatus,
  type QuotaCooldownStore,
} from '@/src/lib/transcribe/quotaCooldown'
import { DEFAULT_TTS_VOICE, type JpTranslatedLine } from './types'

export { DEFAULT_TTS_VOICE }
export const DEFAULT_TEXTBOOK_TRANSLATE_MODEL = 'gemini-3.5-flash'
export const DEFAULT_TEXTBOOK_TTS_MODEL = 'gemini-2.5-flash-preview-tts'
export const TRANSLATE_PAGE_TIMEOUT_MS = 45_000
export const TTS_LINE_TIMEOUT_MS = 28_000
export const MAX_TTS_TEXT_CHARS = 500
export const MAX_PAGE_IMAGE_BYTES = 4_000_000

const TRANSLATE_PAGE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    lines: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          jp: { type: Type.STRING },
          romaji: { type: Type.STRING },
          en: { type: Type.STRING },
          notes: { type: Type.STRING },
        },
        required: ['jp', 'romaji', 'en', 'notes'],
      },
    },
  },
  required: ['lines'],
}

export function buildTranslatePagePrompt(): string {
  return [
    'You are an expert Japanese OCR and translation assistant.',
    'Extract ALL readable Japanese text from this image (book page, article, study sheet, or printed document) in natural reading order.',
    'Handle both vertical (top-to-bottom, right-to-left columns) and horizontal (left-to-right) layouts accurately.',
    'Ignore standalone page numbers, running headers/footers, marginalia, and decorative artifacts.',
    'Break the extracted Japanese text into logical sentence or line units (preserving dialogue turns, headings, and numbered examples).',
    'Return a strict JSON object with a "lines" array where each item has:',
    '- "jp": Cleaned Japanese sentence or line (kanji + kana as printed, no furigana noise).',
    '- "romaji": Kana-based Hepburn romaji reading using standard particle readings (wa for は, o for を, e for へ) and macrons for long vowels (e.g., ō, ū, ā, ī, ē).',
    '- "en": Natural, accurate English translation.',
    '- "notes": Optional brief grammar, particle, or nuance note in English (empty string "" if none is needed).',
    'If the image contains no readable Japanese text, return {"lines": []}. Never invent or hallucinate text not present on the page.',
  ].join('\n')
}

export function parseTranslatedLinesJson(rawText: string): JpTranslatedLine[] {
  const parsed = JSON.parse(rawText) as { lines?: unknown }
  if (!parsed || !Array.isArray(parsed.lines)) {
    return []
  }

  return parsed.lines
    .map((entry): JpTranslatedLine | null => {
      if (!entry || typeof entry !== 'object') return null
      const obj = entry as Record<string, unknown>
      const jp = typeof obj.jp === 'string' ? obj.jp.trim() : ''
      const romaji = typeof obj.romaji === 'string' ? obj.romaji.trim() : ''
      const en = typeof obj.en === 'string' ? obj.en.trim() : ''
      const notes = typeof obj.notes === 'string' ? obj.notes.trim() : ''
      if (!jp) return null
      return { jp, romaji, en, notes }
    })
    .filter((line): line is JpTranslatedLine => line !== null)
}

export interface TranslatePageParams {
  imageBase64: string
  mimeType: string
  model?: string
  paidApiKey?: string
  freeApiKey?: string
}

export type GeneratePageTranslationFn = (args: {
  apiKey: string
  model: string
  prompt: string
  imageBase64: string
  mimeType: string
}) => Promise<string>

async function defaultGeneratePageTranslation({
  apiKey,
  model,
  prompt,
  imageBase64,
  mimeType,
}: {
  apiKey: string
  model: string
  prompt: string
  imageBase64: string
  mimeType: string
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: [prompt, createPartFromBase64(imageBase64, mimeType)],
    config: {
      responseMimeType: 'application/json',
      responseSchema: TRANSLATE_PAGE_SCHEMA,
      temperature: 0.1,
      abortSignal: AbortSignal.timeout(TRANSLATE_PAGE_TIMEOUT_MS),
    },
  })

  return response.text ?? '{"lines":[]}'
}

export async function translateTextbookPageWithFallback(
  params: TranslatePageParams,
  generateFn: GeneratePageTranslationFn = defaultGeneratePageTranslation,
  cooldown?: QuotaCooldownStore
): Promise<{
  lines: JpTranslatedLine[]
  usedFreeTier: boolean
  model: string
}> {
  const model = params.model?.trim() || DEFAULT_TEXTBOOK_TRANSLATE_MODEL
  const paidKey = params.paidApiKey?.trim()
  const freeKey = params.freeApiKey?.trim()

  if (!paidKey && !freeKey) {
    throw new TranscribeConfigError(
      'Missing GEMINI_API_KEY_PAID and GEMINI_API_KEY_FREE environment variables.'
    )
  }

  const prompt = buildTranslatePagePrompt()
  const skipPaid =
    Boolean(paidKey) &&
    Boolean(freeKey) &&
    Boolean(await cooldown?.isInCooldown())

  if (paidKey && !skipPaid) {
    try {
      const raw = await generateFn({
        apiKey: paidKey,
        model,
        prompt,
        imageBase64: params.imageBase64,
        mimeType: params.mimeType,
      })
      return {
        lines: parseTranslatedLinesJson(raw),
        usedFreeTier: false,
        model,
      }
    } catch (err) {
      if (!freeKey || !isQuotaOrBillingError(err)) {
        throw err
      }
      await cooldown?.markCooldown(extractErrorStatus(err))
    }
  }

  const raw = await generateFn({
    apiKey: freeKey!,
    model,
    prompt,
    imageBase64: params.imageBase64,
    mimeType: params.mimeType,
  })
  return {
    lines: parseTranslatedLinesJson(raw),
    usedFreeTier: true,
    model,
  }
}

/**
 * Parses sample rate from a PCM MIME type such as `audio/L16;codec=pcm;rate=24000`.
 */
export function parsePcmSampleRate(
  mimeType: string,
  fallback = 24_000
): number {
  const match = /rate=(\d+)/i.exec(mimeType)
  if (!match) return fallback
  const parsed = Number.parseInt(match[1], 10)
  return Number.isFinite(parsed) && parsed >= 8_000 && parsed <= 96_000
    ? parsed
    : fallback
}

/**
 * Returns true if the Gemini audio MIME type represents raw headerless PCM.
 */
export function isRawPcmMimeType(mimeType: string): boolean {
  const lower = mimeType.toLowerCase()
  return (
    lower.startsWith('audio/l16') ||
    lower.startsWith('audio/pcm') ||
    lower.includes('codec=pcm')
  )
}

/**
 * Wraps raw signed 16-bit little-endian PCM bytes in a standard 44-byte RIFF/WAV
 * header so HTML `<audio>` plays reliably across desktop and mobile Safari.
 */
export function wrapPcmAsWav(
  pcmBytes: Uint8Array,
  sampleRate = 24_000,
  numChannels = 1,
  bitsPerSample = 16
): Uint8Array {
  const dataSize = pcmBytes.byteLength
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8
  const blockAlign = (numChannels * bitsPerSample) / 8
  const wav = new Uint8Array(44 + dataSize)
  const view = new DataView(wav.buffer)

  const writeAscii = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      wav[offset + i] = text.charCodeAt(i)
    }
  }

  writeAscii(0, 'RIFF')
  view.setUint32(4, 36 + dataSize, true)
  writeAscii(8, 'WAVE')
  writeAscii(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM subchunk size
  view.setUint16(20, 1, true) // PCM format (linear)
  view.setUint16(22, numChannels, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, byteRate, true)
  view.setUint16(32, blockAlign, true)
  view.setUint16(34, bitsPerSample, true)
  writeAscii(36, 'data')
  view.setUint32(40, dataSize, true)

  wav.set(pcmBytes, 44)
  return wav
}

export function buildTtsPrompt(japaneseText: string): string {
  return [
    'Read ONLY the following Japanese text aloud in a natural, clear conversational Japanese tone with accurate Tokyo pitch accent and a steady textbook-friendly pace.',
    'Do not add any preamble, translation, or commentary—speak only the Japanese text below:',
    japaneseText,
  ].join('\n\n')
}

export interface TtsLineParams {
  text: string
  voiceName?: string
  model?: string
  paidApiKey?: string
  freeApiKey?: string
}

export interface RawTtsResult {
  audioBase64: string
  mimeType: string
}

export type GenerateTtsAudioFn = (args: {
  apiKey: string
  model: string
  prompt: string
  voiceName: string
}) => Promise<RawTtsResult>

async function defaultGenerateTtsAudio({
  apiKey,
  model,
  prompt,
  voiceName,
}: {
  apiKey: string
  model: string
  prompt: string
  voiceName: string
}): Promise<RawTtsResult> {
  // Gemini preview TTS models require the v1beta endpoint.
  const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' })
  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
      abortSignal: AbortSignal.timeout(TTS_LINE_TIMEOUT_MS),
    },
  })

  const parts = response.candidates?.[0]?.content?.parts ?? []
  const audioPart = parts.find((p) => Boolean(p.inlineData?.data))
  if (!audioPart?.inlineData?.data) {
    throw new Error('Gemini TTS returned no audio data')
  }

  return {
    audioBase64: audioPart.inlineData.data,
    mimeType: audioPart.inlineData.mimeType || 'audio/L16;codec=pcm;rate=24000',
  }
}

export async function synthesizeJapaneseSpeechWithFallback(
  params: TtsLineParams,
  generateFn: GenerateTtsAudioFn = defaultGenerateTtsAudio,
  cooldown?: QuotaCooldownStore
): Promise<{
  audioBytes: Uint8Array
  contentType: string
  usedFreeTier: boolean
  model: string
  voiceName: string
}> {
  const model = params.model?.trim() || DEFAULT_TEXTBOOK_TTS_MODEL
  const voiceName = params.voiceName?.trim() || DEFAULT_TTS_VOICE
  const paidKey = params.paidApiKey?.trim()
  const freeKey = params.freeApiKey?.trim()

  if (!paidKey && !freeKey) {
    throw new TranscribeConfigError(
      'Missing GEMINI_API_KEY_PAID and GEMINI_API_KEY_FREE environment variables.'
    )
  }

  const prompt = buildTtsPrompt(params.text)
  const skipPaid =
    Boolean(paidKey) &&
    Boolean(freeKey) &&
    Boolean(await cooldown?.isInCooldown())

  let rawResult: RawTtsResult
  let usedFreeTier = false

  if (paidKey && !skipPaid) {
    try {
      rawResult = await generateFn({
        apiKey: paidKey,
        model,
        prompt,
        voiceName,
      })
    } catch (err) {
      if (!freeKey || !isQuotaOrBillingError(err)) {
        throw err
      }
      await cooldown?.markCooldown(extractErrorStatus(err))
      rawResult = await generateFn({
        apiKey: freeKey,
        model,
        prompt,
        voiceName,
      })
      usedFreeTier = true
    }
  } else {
    rawResult = await generateFn({
      apiKey: freeKey!,
      model,
      prompt,
      voiceName,
    })
    usedFreeTier = true
  }

  const decoded = new Uint8Array(Buffer.from(rawResult.audioBase64, 'base64'))
  if (isRawPcmMimeType(rawResult.mimeType)) {
    const sampleRate = parsePcmSampleRate(rawResult.mimeType, 24_000)
    return {
      audioBytes: wrapPcmAsWav(decoded, sampleRate, 1, 16),
      contentType: 'audio/wav',
      usedFreeTier,
      model,
      voiceName,
    }
  }

  const cleanMime = rawResult.mimeType.split(';')[0].trim() || 'audio/wav'
  return {
    audioBytes: decoded,
    contentType: cleanMime,
    usedFreeTier,
    model,
    voiceName,
  }
}
