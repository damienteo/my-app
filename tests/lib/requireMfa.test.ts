jest.mock('../../src/lib/supabase/server', () => ({
  createSupabaseServerClient: jest.fn(),
}))

import { createSupabaseServerClient } from '../../src/lib/supabase/server'
import { requireMfa } from '../../src/lib/supabase/requireMfa'

const mockCreateClient = createSupabaseServerClient as jest.MockedFunction<
  typeof createSupabaseServerClient
>

describe('requireMfa', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('returns unconfigured when Supabase server client is unavailable', async () => {
    mockCreateClient.mockResolvedValue(null)
    await expect(requireMfa()).resolves.toEqual({
      ok: false,
      reason: 'unconfigured',
    })
  })

  it('returns unauthorized when user is missing or JWT aal is not aal2', async () => {
    const fakeClient = {
      auth: {
        getUser: jest
          .fn()
          .mockResolvedValue({ data: { user: { id: 'user-1' } } }),
        getClaims: jest
          .fn()
          .mockResolvedValue({ data: { claims: { aal: 'aal1' } } }),
      },
    }
    mockCreateClient.mockResolvedValue(fakeClient as never)

    await expect(requireMfa()).resolves.toEqual({
      ok: false,
      reason: 'unauthorized',
    })
  })

  it('returns ok when user is authenticated and JWT claims carry aal2', async () => {
    const fakeUser = { id: 'user-1', email: 'test@example.com' }
    const fakeClient = {
      auth: {
        getUser: jest.fn().mockResolvedValue({ data: { user: fakeUser } }),
        getClaims: jest
          .fn()
          .mockResolvedValue({ data: { claims: { aal: 'aal2' } } }),
      },
    }
    mockCreateClient.mockResolvedValue(fakeClient as never)

    const result = await requireMfa()
    expect(result).toEqual({
      ok: true,
      user: fakeUser,
      supabase: fakeClient,
    })
  })
})
