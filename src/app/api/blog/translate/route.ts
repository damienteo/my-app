import { NextResponse } from 'next/server'
import { GoogleGenAI } from '@google/genai'
import { createSupabaseServerClient } from '@/src/lib/supabase/server'

interface TranslateRequest {
  title?: string
  excerpt?: string
  content?: string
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

  const apiKey = process.env.GEMINI_API_KEY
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
      'Preserve all HTML tags, attributes, links, code blocks, and <img src="..."> URLs in content_jp exactly.',
      '',
      `Title: ${body.title}`,
      `Excerpt: ${body.excerpt ?? ''}`,
      `Content HTML:\n${body.content}`,
    ].join('\n')

    const candidates = Array.from(
      new Set(
        [
          process.env.GEMINI_MODEL,
          'gemini-3.8-flash',
          'gemini-3.5-flash',
          'gemini-2.5-flash',
        ].filter((m): m is string => Boolean(m))
      )
    )

    let rawText: string | undefined
    for (const model of candidates) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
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
      content_jp: translated.content_jp ?? '',
    })
  } catch {
    return NextResponse.json(
      { error: 'Failed to translate post with Gemini' },
      { status: 500 }
    )
  }
}
