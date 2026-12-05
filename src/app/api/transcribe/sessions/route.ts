import { NextResponse } from 'next/server'
import { requireMfa } from '@/src/lib/supabase/requireMfa'
import type {
  PersistedTranscriptEntry,
  TranscribeSessionRecord,
  VocabItem,
} from '@/src/lib/transcribe/types'

const NO_STORE_HEADERS = { 'cache-control': 'no-store' }
const MAX_SESSIONS_LIST = 50
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const VALID_LANGUAGES = new Set(['ja', 'zh', 'en', 'mixed'])

function sanitizeLines(raw: unknown) {
  if (!Array.isArray(raw)) return []
  return raw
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
      const speaker =
        typeof item.speaker === 'string' ? item.speaker.trim() : ''
      const language =
        typeof item.language === 'string' && VALID_LANGUAGES.has(item.language)
          ? item.language
          : undefined
      return {
        ...(language ? { language } : {}),
        ...(speaker ? { speaker } : {}),
        japanese,
        romaji,
        english,
      }
    })
    .filter((line) => line.japanese || line.english)
}

function sanitizeVocabItems(raw: unknown): VocabItem[] | null {
  if (!Array.isArray(raw)) return null
  const items = raw
    .filter(
      (item): item is Record<string, unknown> =>
        Boolean(item) && typeof item === 'object'
    )
    .map((item) => ({
      term: typeof item.term === 'string' ? item.term.trim() : '',
      reading: typeof item.reading === 'string' ? item.reading.trim() : '',
      meaning: typeof item.meaning === 'string' ? item.meaning.trim() : '',
      level: typeof item.level === 'string' ? item.level.trim() : '',
      exampleSentence:
        typeof item.exampleSentence === 'string'
          ? item.exampleSentence.trim()
          : '',
      note: typeof item.note === 'string' ? item.note.trim() : '',
    }))
    .filter((item) => item.term && item.meaning)
  return items.length > 0 ? items : null
}

interface SessionRow {
  id: string
  title: string
  entries: unknown
  doc_id: string | null
  doc_url: string | null
  vocab_items: unknown
  created_at: string
  updated_at: string
}

function mapRow(row: SessionRow): TranscribeSessionRecord {
  return {
    id: row.id,
    title: row.title,
    entries: Array.isArray(row.entries)
      ? (row.entries as PersistedTranscriptEntry[])
      : [],
    docId: row.doc_id ?? null,
    docUrl: row.doc_url ?? null,
    vocabItems: Array.isArray(row.vocab_items)
      ? (row.vocab_items as VocabItem[])
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function unauthorizedResponse(reason: 'unconfigured' | 'unauthorized') {
  return NextResponse.json(
    {
      error:
        reason === 'unconfigured'
          ? 'Supabase is not configured'
          : 'Unauthorized',
    },
    {
      status: reason === 'unconfigured' ? 503 : 401,
      headers: NO_STORE_HEADERS,
    }
  )
}

export async function GET() {
  const auth = await requireMfa()
  if (!auth.ok) {
    return unauthorizedResponse(auth.reason)
  }

  const { data, error } = await auth.supabase
    .from('transcribe_sessions')
    .select(
      'id, title, entries, doc_id, doc_url, vocab_items, created_at, updated_at'
    )
    .eq('user_id', auth.user.id)
    .order('updated_at', { ascending: false })
    .limit(MAX_SESSIONS_LIST)

  if (error) {
    return NextResponse.json(
      { error: 'Failed to load saved sessions' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  const sessions = ((data ?? []) as SessionRow[]).map(mapRow)
  return NextResponse.json({ sessions }, { headers: NO_STORE_HEADERS })
}

export async function POST(request: Request) {
  const auth = await requireMfa()
  if (!auth.ok) {
    return unauthorizedResponse(auth.reason)
  }

  const body = (await request.json().catch(() => null)) as {
    id?: unknown
    title?: unknown
    entries?: unknown
    docId?: unknown
    docUrl?: unknown
    vocabItems?: unknown
    createdAt?: unknown
  } | null

  if (!body || !Array.isArray(body.entries) || body.entries.length === 0) {
    return NextResponse.json(
      { error: 'At least one finalized transcript entry is required' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const title =
    typeof body.title === 'string' && body.title.trim()
      ? body.title.trim()
      : 'Japanese Practice Session'
  const sessionId =
    typeof body.id === 'string' && body.id.trim() ? body.id.trim() : null
  if (sessionId && !UUID_RE.test(sessionId)) {
    return NextResponse.json(
      { error: 'Invalid session ID format' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }
  const docId =
    typeof body.docId === 'string' && body.docId.trim()
      ? body.docId.trim()
      : null
  const docUrl =
    typeof body.docUrl === 'string' && body.docUrl.trim()
      ? body.docUrl.trim()
      : null
  const vocabItems = sanitizeVocabItems(body.vocabItems)
  const createdAt =
    typeof body.createdAt === 'string' && body.createdAt.trim()
      ? body.createdAt.trim()
      : new Date().toISOString()
  const now = new Date().toISOString()

  // Audio blobs are intentionally stripped; only text & metadata sync to Supabase.
  const sanitizedEntries = body.entries
    .filter(
      (entry): entry is Record<string, unknown> =>
        Boolean(entry) && typeof entry === 'object'
    )
    .map((entry) => ({
      id: typeof entry.id === 'string' ? entry.id.trim() : '',
      timestamp: typeof entry.timestamp === 'string' ? entry.timestamp : now,
      durationSec:
        typeof entry.durationSec === 'number' &&
        Number.isFinite(entry.durationSec)
          ? Math.max(0, entry.durationSec)
          : 0,
      lines: sanitizeLines(entry.lines),
      ...(typeof entry.usedFreeTier === 'boolean'
        ? { usedFreeTier: entry.usedFreeTier }
        : {}),
    }))
    .filter((entry) => entry.id && entry.lines.length > 0)

  if (sanitizedEntries.length === 0) {
    return NextResponse.json(
      { error: 'No valid entries to save' },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const payload = {
    ...(sessionId ? { id: sessionId } : {}),
    user_id: auth.user.id,
    title,
    entries: sanitizedEntries,
    doc_id: docId,
    doc_url: docUrl,
    vocab_items: vocabItems,
    created_at: createdAt,
    updated_at: now,
  }

  const query = sessionId
    ? auth.supabase
        .from('transcribe_sessions')
        .upsert(payload, { onConflict: 'id' })
    : auth.supabase.from('transcribe_sessions').insert(payload)

  const { data, error } = await query
    .select(
      'id, title, entries, doc_id, doc_url, vocab_items, created_at, updated_at'
    )
    .single()

  if (error || !data) {
    return NextResponse.json(
      { error: 'Failed to save session to Supabase' },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }

  return NextResponse.json(
    { session: mapRow(data) },
    { headers: NO_STORE_HEADERS }
  )
}
