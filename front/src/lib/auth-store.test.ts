import { beforeEach, describe, expect, it, vi } from 'vitest'

import { api, post } from '@/lib/api'
import { useAuthStore } from '@/lib/auth-store'

vi.mock('@/lib/api', () => ({
  api: { post: vi.fn() },
  post: vi.fn(),
}))

const SESSION = {
  user: { id: 'user-1', email: 'user@test.dev' },
  access_token: 'access-token',
}

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null, accessToken: null, status: 'loading' })
})

describe('useAuthStore.login', () => {
  it('stores the session and marks it authenticated', async () => {
    vi.mocked(post).mockResolvedValue(SESSION)

    await useAuthStore.getState().login('user@test.dev', 'password1')

    const state = useAuthStore.getState()
    expect(state.status).toBe('authenticated')
    expect(state.user?.email).toBe('user@test.dev')
    expect(state.accessToken).toBe('access-token')
    expect(post).toHaveBeenCalledWith('/auth/login', {
      email: 'user@test.dev',
      password: 'password1',
    })
  })
})

describe('useAuthStore.register', () => {
  it('stores the session after registration', async () => {
    vi.mocked(post).mockResolvedValue(SESSION)

    await useAuthStore.getState().register('user@test.dev', 'password1')

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(post).toHaveBeenCalledWith('/auth/register', {
      email: 'user@test.dev',
      password: 'password1',
    })
  })
})

describe('useAuthStore.logout', () => {
  it('clears the session', async () => {
    useAuthStore.setState({
      user: SESSION.user,
      accessToken: SESSION.access_token,
      status: 'authenticated',
    })
    vi.mocked(post).mockResolvedValue(undefined as void)

    await useAuthStore.getState().logout()

    const state = useAuthStore.getState()
    expect(state.status).toBe('unauthenticated')
    expect(state.user).toBeNull()
    expect(state.accessToken).toBeNull()
    expect(post).toHaveBeenCalledWith('/auth/logout')
  })
})

describe('useAuthStore.bootstrap', () => {
  it('restores the session when refresh succeeds', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { success: true, data: SESSION } })

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().status).toBe('authenticated')
    expect(api.post).toHaveBeenCalledWith('/auth/refresh', undefined, {
      skipAuthRefresh: true,
    })
  })

  it('marks the session unauthenticated when refresh fails', async () => {
    vi.mocked(api.post).mockRejectedValue(new Error('unauthorized'))

    await useAuthStore.getState().bootstrap()

    expect(useAuthStore.getState().status).toBe('unauthenticated')
  })
})
