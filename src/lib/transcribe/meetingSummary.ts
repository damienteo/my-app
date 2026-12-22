import { GoogleGenAI, Type, type Schema } from '@google/genai'
import {
  DEFAULT_TRANSCRIBE_MODEL,
  TranscribeConfigError,
  isQuotaOrBillingError,
} from './geminiTranscribe'
import { extractErrorStatus, type QuotaCooldownStore } from './quotaCooldown'
import type {
  MeetingNextStep,
  MeetingSummary,
  MeetingSummaryResponse,
} from './types'

export const MEETING_SUMMARY_TIMEOUT_MS = 25_000
const MAX_NEW_LINES = 60
const MAX_NEW_CHARS = 8_000

const MEETING_SUMMARY_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    currentIssue: { type: Type.STRING },
    keyPoints: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    nextSteps: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          action: { type: Type.STRING },
          owner: { type: Type.STRING },
        },
        required: ['action', 'owner'],
      },
    },
  },
  required: ['currentIssue', 'keyPoints', 'nextSteps'],
}

export function sanitizeMeetingLines(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const cleaned: string[] = []
  let totalChars = 0

  for (const item of raw.slice(-MAX_NEW_LINES)) {
    if (typeof item !== 'string') continue
    const line = item.trim()
    if (!line) continue
    if (totalChars + line.length > MAX_NEW_CHARS) break
    cleaned.push(line)
    totalChars += line.length
  }

  return cleaned
}

export function sanitizeMeetingSummary(raw: unknown): MeetingSummary | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const currentIssue =
    typeof obj.currentIssue === 'string' ? obj.currentIssue.trim() : ''
  const keyPoints = Array.isArray(obj.keyPoints)
    ? obj.keyPoints
        .filter((item): item is string => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 8)
    : []
  const nextSteps: MeetingNextStep[] = Array.isArray(obj.nextSteps)
    ? obj.nextSteps
        .map((item): MeetingNextStep | null => {
          if (!item || typeof item !== 'object') return null
          const step = item as Record<string, unknown>
          const action =
            typeof step.action === 'string' ? step.action.trim() : ''
          if (!action) return null
          const owner = typeof step.owner === 'string' ? step.owner.trim() : ''
          return owner ? { action, owner } : { action }
        })
        .filter((item): item is MeetingNextStep => item !== null)
        .slice(0, 10)
    : []

  if (!currentIssue && keyPoints.length === 0 && nextSteps.length === 0) {
    return null
  }

  return { currentIssue, keyPoints, nextSteps }
}

export function buildMeetingSummaryPrompt(
  newLines: string[],
  previousSummary?: MeetingSummary | null
): string {
  const parts = [
    'You are a concise real-time meeting assistant maintaining a rolling summary of an ongoing meeting.',
    'You will receive the previous rolling summary (if any) plus ONLY the newly transcribed English lines since the last update.',
    'Update the summary in clear, crisp English and return a JSON object with:',
    '- "currentIssue": 1 to 2 sentences describing the current issue or topic being discussed right now. If the conversation has moved to a new topic, update this to the latest active topic.',
    '- "keyPoints": 2 to 6 concise, deduplicated bullet points capturing important facts, constraints, blockers, or decisions from the discussion so far.',
    '- "nextSteps": Concrete action items or follow-ups mentioned in the meeting. Each item has "action" (short imperative task) and "owner" (person or team name if explicitly mentioned, otherwise "").',
    'Rules:',
    '- Preserve still-relevant key points and open next steps from the previous summary; merge duplicates and refine wording as more details arrive.',
    '- Do NOT invent action items, owners, or facts that were not stated in the transcript.',
    '- If the new lines are just small talk or acknowledgements with no new substance, keep the previous summary intact.',
  ]

  if (previousSummary) {
    parts.push(
      '',
      'Previous rolling summary (JSON):',
      JSON.stringify(previousSummary)
    )
  }

  parts.push('', 'New transcript lines since last update:', newLines.join(' '))

  return parts.join('\n')
}

export function parseMeetingSummaryJson(rawText: string): MeetingSummary {
  const parsed = JSON.parse(rawText) as unknown
  const sanitized = sanitizeMeetingSummary(parsed)
  return (
    sanitized ?? {
      currentIssue: '',
      keyPoints: [],
      nextSteps: [],
    }
  )
}

export interface SummarizeMeetingParams {
  newLines: string[]
  previousSummary?: MeetingSummary | null
  model?: string
  paidApiKey?: string
  freeApiKey?: string
}

export type GenerateMeetingSummaryFn = (args: {
  apiKey: string
  model: string
  prompt: string
}) => Promise<string>

async function defaultGenerateMeetingSummary({
  apiKey,
  model,
  prompt,
}: {
  apiKey: string
  model: string
  prompt: string
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: [prompt],
    config: {
      responseMimeType: 'application/json',
      responseSchema: MEETING_SUMMARY_SCHEMA,
      temperature: 0.2,
      abortSignal: AbortSignal.timeout(MEETING_SUMMARY_TIMEOUT_MS),
    },
  })

  return response.text ?? '{"currentIssue":"","keyPoints":[],"nextSteps":[]}'
}

export async function summarizeMeetingWithFallback(
  params: SummarizeMeetingParams,
  generateFn: GenerateMeetingSummaryFn = defaultGenerateMeetingSummary,
  cooldown?: QuotaCooldownStore
): Promise<MeetingSummaryResponse> {
  const model = params.model?.trim() || DEFAULT_TRANSCRIBE_MODEL
  const paidKey = params.paidApiKey?.trim()
  const freeKey = params.freeApiKey?.trim()

  if (!paidKey && !freeKey) {
    throw new TranscribeConfigError(
      'Missing GEMINI_API_KEY_PAID and GEMINI_API_KEY_FREE environment variables.'
    )
  }

  const prompt = buildMeetingSummaryPrompt(
    params.newLines,
    params.previousSummary
  )

  const skipPaid =
    Boolean(paidKey) &&
    Boolean(freeKey) &&
    Boolean(await cooldown?.isInCooldown())

  if (paidKey && !skipPaid) {
    try {
      const raw = await generateFn({ apiKey: paidKey, model, prompt })
      return {
        summary: parseMeetingSummaryJson(raw),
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

  const raw = await generateFn({ apiKey: freeKey!, model, prompt })
  return {
    summary: parseMeetingSummaryJson(raw),
    usedFreeTier: true,
    model,
  }
}
