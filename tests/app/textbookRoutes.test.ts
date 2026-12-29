jest.mock('../../src/lib/supabase/requireMfa', () => ({
  requireMfa: jest.fn(),
}))

import { requireMfa } from '../../src/lib/supabase/requireMfa'
import { POST as translatePagePost } from '../../src/app/api/translate-page/route'
import { POST as ttsLinePost } from '../../src/app/api/tts-line/route'
import { GET as projectsGet } from '../../src/app/api/textbook/projects/route'
import { PATCH as pagesPatch } from '../../src/app/api/textbook/pages/route'

const mockRequireMfa = requireMfa as jest.MockedFunction<typeof requireMfa>

describe('Textbook API routes auth & validation guards', () => {
  beforeEach(() => {
    mockRequireMfa.mockResolvedValue({ ok: false, reason: 'unauthorized' })
  })

  it('rejects unauthenticated or non-aal2 requests with 401 across translate-page, tts-line, and projects', async () => {
    const fd = new FormData()
    fd.append(
      'image',
      new Blob([new Uint8Array(64)], { type: 'image/jpeg' }),
      'p1.jpg'
    )
    const translateRes = await translatePagePost(
      new Request('http://localhost/api/translate-page', {
        method: 'POST',
        body: fd,
      })
    )
    expect(translateRes.status).toBe(401)

    const ttsRes = await ttsLinePost(
      new Request('http://localhost/api/tts-line', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'おはようございます。' }),
      })
    )
    expect(ttsRes.status).toBe(401)

    const projectsRes = await projectsGet()
    expect(projectsRes.status).toBe(401)
  })

  it('rejects oversized images (413) on POST /api/translate-page when authenticated', async () => {
    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const fd = new FormData()
    fd.append(
      'image',
      new Blob([new Uint8Array(4_100_000)], { type: 'image/jpeg' }),
      'huge.jpg'
    )
    const res = await translatePagePost(
      new Request('http://localhost/api/translate-page', {
        method: 'POST',
        body: fd,
      })
    )
    expect(res.status).toBe(413)
  })

  it('rejects empty (400) and oversized (413) text on POST /api/tts-line when authenticated', async () => {
    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const emptyRes = await ttsLinePost(
      new Request('http://localhost/api/tts-line', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: '   ' }),
      })
    )
    expect(emptyRes.status).toBe(400)

    const longRes = await ttsLinePost(
      new Request('http://localhost/api/tts-line', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: 'あ'.repeat(501) }),
      })
    )
    expect(longRes.status).toBe(413)
  })

  it('enforces auth (401) and UUID validation (400) on PATCH /api/textbook/pages', async () => {
    const unauthRes = await pagesPatch(
      new Request('http://localhost/api/textbook/pages', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 'not-a-uuid', lines: [] }),
      })
    )
    expect(unauthRes.status).toBe(401)

    mockRequireMfa.mockResolvedValue({
      ok: true,
      user: { id: 'user-1' } as never,
      supabase: {} as never,
    })

    const badIdRes = await pagesPatch(
      new Request('http://localhost/api/textbook/pages', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: 'not-a-uuid', lines: [] }),
      })
    )
    expect(badIdRes.status).toBe(400)
  })
})
