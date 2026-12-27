import { NextResponse } from 'next/server'
import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'

export const maxDuration = 60

interface MetadataRequest {
  locale?: 'en' | 'jp'
  title?: string
  content?: string
}

export interface GeneratedMetadataResponse {
  excerpt: string
  tags: string[]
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
    // Fall back to static list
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
    .catch(() => null)) as MetadataRequest | null
  if (!body?.content?.trim() && !body?.title?.trim()) {
    return NextResponse.json(
      { error: 'Title or content is required' },
      { status: 400 }
    )
  }

  const langLabel = body.locale === 'jp' ? 'Japanese' : 'English'
  const plainContent = (body.content ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 6000)

  try {
    const ai = new GoogleGenAI({ apiKey })
    const prompt = [
      `Generate a concise SEO excerpt and 3 to 5 relevant tags for this ${langLabel} blog post.`,
      'Return a JSON object with keys:',
      `- "excerpt": 1–2 crisp sentences in ${langLabel} (under 160 characters for English, under 120 characters for Japanese), no quotes or markdown.`,
      '- "tags": array of 3 to 5 short lowercase English topic tags (e.g. ["nextjs", "cloudflare", "japan"]), no "#" prefix.',
      '',
      `Title: ${body.title ?? ''}`,
      `Body:\n${plainContent}`,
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
        // Try next candidate
      }
    }

    if (!rawText) {
      return NextResponse.json(
        { error: 'Failed to generate excerpt and tags' },
        { status: 502 }
      )
    }

    const parsed = JSON.parse(rawText) as Partial<GeneratedMetadataResponse>
    const tags = Array.isArray(parsed.tags)
      ? parsed.tags
          .map((t) =>
            String(t)
              .trim()
              .toLowerCase()
              .replace(/^#+/, '')
              .replace(/[^a-z0-9-]/g, '-')
              .replace(/-+/g, '-')
              .replace(/^-|-$/g, '')
          )
          .filter(Boolean)
          .slice(0, 5)
      : []

    return NextResponse.json({
      excerpt: typeof parsed.excerpt === 'string' ? parsed.excerpt.trim() : '',
      tags,
    } satisfies GeneratedMetadataResponse)
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate excerpt and tags' },
      { status: 500 }
    )
  }
}
