import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import {
  DEFAULT_GDOC_FOLDER,
  buildGdocTitle,
} from '@/src/lib/transcribe/docTitle'
import {
  GdocExportError,
  exportToGoogleDoc,
} from '@/src/lib/transcribe/gdocExport'
import { sanitizeMeetingSummary } from '@/src/lib/transcribe/meetingSummary'
import type { ExportGdocLine, VocabItem } from '@/src/lib/transcribe/types'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) {
    return NextResponse.json(
      {
        error:
          auth.reason === 'unconfigured'
            ? 'Supabase is not configured'
            : 'Unauthorized',
      },
      {
        status: auth.reason === 'unconfigured' ? 503 : 401,
        headers: NO_STORE_HEADERS,
      }
    )
  }

  const webhookUrl = process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL?.trim()
  if (!webhookUrl) {
    return NextResponse.json(
      { error: 'GOOGLE_APPS_SCRIPT_WEBHOOK_URL is not configured' },
      { status: 503, headers: NO_STORE_HEADERS }
    )
  }

  const body = (await request.json().catch(() => null)) as {
    sessionTitle?: unknown
    createdAt?: unknown
    lines?: unknown
    vocabItems?: unknown
    meetingSummary?: unknown
    docId?: unknown
  } | null

  const rawLines = Array.isArray(body?.lines) ? body.lines : []
  const rawVocab = Array.isArray(body?.vocabItems) ? body.vocabItems : []
  const meetingSummary = sanitizeMeetingSummary(body?.meetingSummary)

  if (
    !body ||
    (rawLines.length === 0 && rawVocab.length === 0 && !meetingSummary)
  ) {
    return NextResponse.json(
      { error: 'At least one transcript line or vocab item is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const lines: ExportGdocLine[] = rawLines
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => {
      const japanese =
        typeof item.japanese === 'string' ? item.japanese.trim() : ''
      const romaji = typeof item.romaji === 'string' ? item.romaji.trim() : ''
      const english =
        typeof item.english === 'string' ? item.english.trim() : ''

      return {
        japanese,
        romaji,
        english,
        ...(typeof item.timestamp === 'string' && item.timestamp.trim()
          ? { timestamp: item.timestamp.trim() }
          : {}),
      }
    })
    .filter((line) => line.japanese || line.english)

  if (rawVocab.length > 0) {
    const validVocab = rawVocab.filter(
      (item): item is VocabItem =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as VocabItem).term === 'string' &&
        typeof (item as VocabItem).meaning === 'string'
    )
    for (const item of validVocab) {
      const term = item.term.trim()
      const meaning = item.meaning.trim()
      if (!term || !meaning) continue
      const level = typeof item.level === 'string' ? item.level.trim() : ''
      const reading =
        typeof item.reading === 'string' ? item.reading.trim() : ''
      const exampleSentence =
        typeof item.exampleSentence === 'string'
          ? item.exampleSentence.trim()
          : ''
      const note = typeof item.note === 'string' ? item.note.trim() : ''
      lines.push({
        japanese: level ? `[Vocab · ${level}] ${term}` : `[Vocab] ${term}`,
        romaji: reading,
        english: [meaning, exampleSentence, note].filter(Boolean).join(' — '),
      })
    }
  }

  if (meetingSummary) {
    if (meetingSummary.currentIssue) {
      lines.push({
        japanese: '[Meeting Summary · Current Issue]',
        romaji: '',
        english: meetingSummary.currentIssue,
      })
    }
    if (meetingSummary.keyPoints.length > 0) {
      lines.push({
        japanese: '[Meeting Summary · Key Points]',
        romaji: '',
        english: meetingSummary.keyPoints
          .map((point) => `• ${point}`)
          .join('\n'),
      })
    }
    if (meetingSummary.nextSteps.length > 0) {
      lines.push({
        japanese: '[Meeting Summary · Next Steps]',
        romaji: '',
        english: meetingSummary.nextSteps
          .map((step) =>
            step.owner ? `• [${step.owner}] ${step.action}` : `• ${step.action}`
          )
          .join('\n'),
      })
    }
  }

  if (lines.length === 0) {
    return NextResponse.json(
      { error: 'No valid transcript lines to export' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const createdAt =
    typeof body.createdAt === 'string' && body.createdAt.trim()
      ? body.createdAt.trim()
      : new Date().toISOString()
  const docId =
    typeof body.docId === 'string' && body.docId.trim()
      ? body.docId.trim()
      : null

  const sessionTitle = docId
    ? typeof body.sessionTitle === 'string' && body.sessionTitle.trim()
      ? body.sessionTitle.trim()
      : 'Japanese Practice Session'
    : await buildGdocTitle(createdAt, lines, {
        model: process.env.GEMINI_TRANSCRIBE_MODEL,
        paidApiKey: process.env.GEMINI_API_KEY_PAID,
        freeApiKey: process.env.GEMINI_API_KEY_FREE,
      })

  try {
    const result = await exportToGoogleDoc(
      {
        sessionTitle,
        createdAt,
        lines,
        docId,
        folderName: DEFAULT_GDOC_FOLDER,
      },
      {
        webhookUrl,
        secret: process.env.GOOGLE_APPS_SCRIPT_SECRET?.trim(),
      }
    )
    return NextResponse.json(result, { headers: NO_STORE_HEADERS })
  } catch (err) {
    if (err instanceof GdocExportError) {
      return NextResponse.json(
        { error: err.message },
        { status: err.status, headers: NO_STORE_HEADERS }
      )
    }

    const message =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Google Apps Script webhook timed out'
        : 'Failed to export to Google Doc'

    return NextResponse.json(
      { error: message },
      { status: 502, headers: NO_STORE_HEADERS }
    )
  }
}
