jest.mock('../../src/lib/supabase/requireMfa', () => ({
  requireMfa: jest.fn(),
}))

import { requireMfa } from '../../src/lib/supabase/requireMfa'
import { POST as transcribePost } from '../../src/app/api/transcribe/route'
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
})
