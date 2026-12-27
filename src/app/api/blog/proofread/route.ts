import { NextResponse } from 'next/server'
import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'

export const maxDuration = 60

interface ProofreadRequest {
  locale?: 'en' | 'jp'
  title?: string
  excerpt?: string
  content?: string
}

export interface ProofreadIssue {
  type: 'spelling' | 'grammar' | 'clarity'
  original: string
  suggestion: string
  reason: string
}

export interface ProofreadResponse {
  summary: string
  issues: ProofreadIssue[]
  corrected_title: string
  corrected_excerpt: string
  corrected_content: string
}

const FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-2.5-flash',
]
const MODEL_CACHE_TTL_MS = 24 * 60 * 60 * 1000
const MODEL_DISCOVERY_TIMEOUT_MS = 3_000
const MODEL_TIMEOUT_MS = 25_000

let cachedModels: { expiresAt: number; models: string[] } | null = null

function parseFlashVersion(name: string): [number, number] | null {
  const match = /^models\/gemini-(\d+)\.(\d+)-flash$/.exec(name)
  if (!match) return null
  return [Number(match[1]), Number(match[2])]
}

async function discoverFlashModels(ai: GoogleGenAI): Promise<string[]> {
  if (cachedModels && cachedModels.expiresAt > Date.now()) {
    return cachedModels.models
  }

  try {
    const pager = await ai.models.list({
      config: { abortSignal: AbortSignal.timeout(MODEL_DISCOVERY_TIMEOUT_MS) },
    })
    const found: Array<{ id: string; version: [number, number] }> = []

    for await (const model of pager) {
      if (!model.name) continue
      const supportsGenerate =
        model.supportedActions?.includes('generateContent') ?? true
      if (!supportsGenerate) continue

      const version = parseFlashVersion(model.name)
      if (version) {
        found.push({
          id: model.name.replace(/^models\//, ''),
          version,
        })
      }
    }

    if (found.length > 0) {
      found.sort(
        (a, b) => b.version[0] - a.version[0] || b.version[1] - a.version[1]
      )
      const models = found.map((m) => m.id)
      cachedModels = { expiresAt: Date.now() + MODEL_CACHE_TTL_MS, models }
      return models
    }
  } catch {
    // Fall back to static list if models.list() fails
  }

  return FALLBACK_MODELS
}

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient()
  if (!supabase) {
    return NextResponse.json(
      { error: 'Supabase is not configured' },
      { status: 503 }
    )
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const apiKey =
    process.env.GEMINI_API_KEY ??
    process.env.GEMINI_PAID_API_KEY ??
    process.env.GEMINI_FREE_API_KEY
  if (!apiKey) {
    return NextResponse.json(
      { error: 'GEMINI_API_KEY is not configured' },
      { status: 503 }
    )
  }

  const body = (await request
    .json()
    .catch(() => null)) as ProofreadRequest | null
  if (!body?.content?.trim() && !body?.title?.trim()) {
    return NextResponse.json(
      { error: 'Title or content is required' },
      { status: 400 }
    )
  }

  const langLabel = body.locale === 'jp' ? 'Japanese' : 'English'

  try {
    const ai = new GoogleGenAI({ apiKey })
    const prompt = [
      `Proofread the following ${langLabel} blog post for spelling, grammar, punctuation, and awkward phrasing while preserving the author's personal voice and tone.`,
      'Return a JSON object with keys:',
      '- "summary": a brief 1-sentence summary of what was found (in English).',
      '- "issues": an array of objects { "type": "spelling" | "grammar" | "clarity", "original": short original snippet, "suggestion": corrected snippet, "reason": concise explanation }. Return an empty array [] if there are no issues.',
      '- "corrected_title": corrected title string (unchanged if already clean).',
      '- "corrected_excerpt": corrected excerpt string (unchanged if empty or already clean).',
      '- "corrected_content": corrected HTML string.',
      'CRITICAL RULES for "corrected_content":',
      '- Preserve all HTML tags, structure, and attributes (including tables, callouts, data-*, class="language-...", style="text-align: ...", links, and <img src="..."> URLs) verbatim.',
      '- Do NOT modify source code inside <pre><code> blocks or domain names/URLs.',
      '- Only fix genuine spelling, grammar, punctuation, or clear phrasing issues; do not rewrite stylistic choices.',
      '',
      `Title: ${body.title ?? ''}`,
      `Excerpt: ${body.excerpt ?? ''}`,
      `Content HTML:\n${body.content ?? ''}`,
    ].join('\n')

    const discovered = await discoverFlashModels(ai)
    const candidates = Array.from(
      new Set(
        [process.env.GEMINI_MODEL, ...discovered, ...FALLBACK_MODELS].filter(
          (m): m is string => Boolean(m)
        )
      )
    )

    let rawText: string | undefined
    for (const model of candidates) {
      try {
        const thinkingConfig = model.startsWith('gemini-2')
          ? { thinkingBudget: 0 }
          : { thinkingLevel: ThinkingLevel.MINIMAL }

        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            thinkingConfig,
            abortSignal: AbortSignal.timeout(MODEL_TIMEOUT_MS),
          },
        })
        const text = response.text?.trim()
        if (text) {
          rawText = text
          break
        }
      } catch {
        // Try next candidate model if current one is unavailable
      }
    }

    if (!rawText) {
      return NextResponse.json(
        { error: 'Failed to proofread post with Gemini' },
        { status: 502 }
      )
    }

    const parsed = JSON.parse(rawText) as Partial<ProofreadResponse>
    const issues: ProofreadIssue[] = Array.isArray(parsed.issues)
      ? parsed.issues
          .filter(
            (item): item is ProofreadIssue =>
              Boolean(item) &&
              typeof item.original === 'string' &&
              typeof item.suggestion === 'string'
          )
          .map((item) => ({
            type:
              item.type === 'spelling' ||
              item.type === 'grammar' ||
              item.type === 'clarity'
                ? item.type
                : 'grammar',
            original: item.original,
            suggestion: item.suggestion,
            reason: typeof item.reason === 'string' ? item.reason : '',
          }))
      : []

    return NextResponse.json({
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim()
          ? parsed.summary.trim()
          : issues.length === 0
            ? 'Looks clean — no spelling or grammar issues found.'
            : `Found ${issues.length} suggestion${issues.length === 1 ? '' : 's'}.`,
      issues,
      corrected_title:
        typeof parsed.corrected_title === 'string'
          ? parsed.corrected_title
          : (body.title ?? ''),
      corrected_excerpt:
        typeof parsed.corrected_excerpt === 'string'
          ? parsed.corrected_excerpt
          : (body.excerpt ?? ''),
      corrected_content:
        typeof parsed.corrected_content === 'string'
          ? parsed.corrected_content
          : (body.content ?? ''),
    } satisfies ProofreadResponse)
  } catch {
    return NextResponse.json(
      { error: 'Failed to proofread post with Gemini' },
      { status: 500 }
    )
  }
}
