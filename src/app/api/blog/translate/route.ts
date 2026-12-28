import { NextResponse } from 'next/server'
import { GoogleGenAI, ThinkingLevel } from '@google/genai'
import { localizeInternalHtmlLinks } from '@/src/lib/blog/utils'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'

// Allow longer Gemini translations on Vercel instead of the 15s default timeout.
export const maxDuration = 60

interface TranslateRequest {
  title?: string
  excerpt?: string
  content?: string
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
    .catch(() => null)) as TranslateRequest | null
  if (!body?.title?.trim() || !body?.content?.trim()) {
    return NextResponse.json(
      { error: 'Title and content are required' },
      { status: 400 }
    )
  }

  try {
    const ai = new GoogleGenAI({ apiKey })
    const prompt = [
      'Translate the following English blog post into natural Japanese.',
      'Return a JSON object with keys "title_jp", "excerpt_jp", and "content_jp".',
      'Preserve all HTML tags, structure, attributes (including data-callout, data-type, data-checked, data-size, data-blog-figure, class="language-...", style="text-align: ...", colspan, rowspan), links, <img src="..."> URLs, tables, task lists, callouts, and figure captions in content_jp exactly.',
      'Translate visible prose inside paragraphs, headings, table headers/cells, callouts, task items, and <figcaption>, but keep source code inside <pre><code> blocks untranslated.',
      '',
      `Title: ${body.title}`,
      `Excerpt: ${body.excerpt ?? ''}`,
      `Content HTML:\n${body.content}`,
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
        // Try next candidate model if current one is unavailable or overloaded
      }
    }

    if (!rawText) {
      return NextResponse.json(
        { error: 'Failed to translate post with Gemini' },
        { status: 502 }
      )
    }

    const translated = JSON.parse(rawText) as {
      title_jp?: string
      excerpt_jp?: string
      content_jp?: string
    }

    return NextResponse.json({
      title_jp: translated.title_jp ?? '',
      excerpt_jp: translated.excerpt_jp ?? '',
      content_jp: localizeInternalHtmlLinks(translated.content_jp ?? '', 'jp'),
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to translate post with Gemini' },
      { status: 500 }
    )
  }
}
