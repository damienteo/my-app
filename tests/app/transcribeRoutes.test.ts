jest.mock('../../src/lib/supabase/requireMfa', () => ({
  requireMfa: jest.fn(),
}))

import { requireMfa } from '../../src/lib/supabase/requireMfa'
import { POST as transcribePost } from '../../src/app/api/transcribe/route'
import { POST as vocabPost } from '../../src/app/api/transcribe/vocab/route'
import { POST as meetingSummaryPost } from '../../src/app/api/transcribe/meeting-summary/route'
import {
  GET as sessionsGet,
  POST as sessionsPost,
} from '../../src/app/api/transcribe/sessions/route'
import { DELETE as sessionDelete } from '../../src/app/api/transcribe/sessions/[id]/route'
import { POST as gdocPost } from '../../src/app/api/export/gdoc/route'

const mockRequireMfa = requireMfa as jest.MockedFunction<typeof requireMfa>

describe('Protected API routes auth enforcement', () => {
  beforeEach(() => {
    mockRequireMfa.mockResolvedValue({ ok: false, reason: 'unauthorized' })
  })

  it('rejects unauthenticated or non-aal2 POST /api/transcribe with 401', async () => {
    const formData = new FormData()
    formData.append(
      'audio',
      new Blob([new Uint8Array(100)], { type: 'audio/wav' }),
      'test.wav'
    )

    const req = new Request('http://localhost/api/transcribe', {
      method: 'POST',
      body: formData,
    })

    const res = await transcribePost(req)
    expect(res.status).toBe(401)
  })

  it('rejects unauthenticated or non-aal2 POST /api/export/gdoc with 401', async () => {
    const req = new Request('http://localhost/api/export/gdoc', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        sessionTitle: 'Test',
        createdAt: '2026-12-02T00:00:00Z',
        lines: [{ japanese: 'はい', romaji: 'Hai', english: 'Yes' }],
      }),
    })

    const res = await gdocPost(req)
    expect(res.status).toBe(401)
  })

  it('rejects oversized audio clips with 413 when authenticated', async () => {
    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const oversized = new Blob([new Uint8Array(3_600_000)], {
      type: 'audio/wav',
    })
    const formData = new FormData()
    formData.append('audio', oversized, 'big.wav')

    const req = new Request('http://localhost/api/transcribe', {
      method: 'POST',
      body: formData,
    })

    const res = await transcribePost(req)
    expect(res.status).toBe(413)
  })

  it('rejects unauthenticated or non-aal2 requests to vocab and session routes with 401', async () => {
    const vocabRes = await vocabPost(
      new Request('http://localhost/api/transcribe/vocab', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          lines: [{ japanese: 'はい', romaji: 'Hai', english: 'Yes' }],
        }),
      })
    )
    expect(vocabRes.status).toBe(401)

    const listRes = await sessionsGet()
    expect(listRes.status).toBe(401)

    const createRes = await sessionsPost(
      new Request('http://localhost/api/transcribe/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: 'Test', entries: [] }),
      })
    )
    expect(createRes.status).toBe(401)

    const deleteRes = await sessionDelete(
      new Request('http://localhost/api/transcribe/sessions/abc', {
        method: 'DELETE',
      }),
      { params: Promise.resolve({ id: 'abc' }) }
    )
    expect(deleteRes.status).toBe(401)
  })

  it('rejects empty lines on POST /api/transcribe/vocab with 400 when authenticated', async () => {
    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const res = await vocabPost(
      new Request('http://localhost/api/transcribe/vocab', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ lines: [] }),
      })
    )
    expect(res.status).toBe(400)
  })

  it('rejects non-UUID session IDs on POST and DELETE /api/transcribe/sessions with 400', async () => {
    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const postRes = await sessionsPost(
      new Request('http://localhost/api/transcribe/sessions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: 'not-a-uuid',
          title: 'Test',
          entries: [
            {
              id: 'e1',
              timestamp: '2026-12-05T00:00:00Z',
              durationSec: 2,
              lines: [{ japanese: 'はい', romaji: 'Hai', english: 'Yes' }],
            },
          ],
        }),
      })
    )
    expect(postRes.status).toBe(400)

    const delRes = await sessionDelete(
      new Request('http://localhost/api/transcribe/sessions/not-a-uuid', {
        method: 'DELETE',
      }),
      { params: Promise.resolve({ id: 'not-a-uuid' }) }
    )
    expect(delRes.status).toBe(400)
  })

  it('enforces auth and validates newLines on POST /api/transcribe/meeting-summary', async () => {
    const unauthRes = await meetingSummaryPost(
      new Request('http://localhost/api/transcribe/meeting-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ newLines: ['Hello'] }),
      })
    )
    expect(unauthRes.status).toBe(401)

    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const emptyRes = await meetingSummaryPost(
      new Request('http://localhost/api/transcribe/meeting-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ newLines: [] }),
      })
    )
    expect(emptyRes.status).toBe(400)
  })
})
