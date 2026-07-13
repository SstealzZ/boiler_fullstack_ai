import { create } from 'zustand'

import { api, post, type ApiEnvelope } from '@/lib/api'
import { info } from '@/lib/logger'

/** Authenticated principal exposed to the UI. */
interface AuthUser {
  readonly id: string
  readonly email: string
}

/** Session lifecycle as seen by the router and components. */
type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

/** Body returned by the login, register, and refresh endpoints. */
interface AuthResponse {
  readonly user: AuthUser
  readonly access_token: string
}

/** Auth endpoint paths. */
const AUTH_PATHS = {
  login: '/auth/login',
  register: '/auth/register',
  refresh: '/auth/refresh',
  logout: '/auth/logout',
} as const

interface AuthState {
  readonly user: AuthUser | null
  readonly accessToken: string | null
  readonly status: AuthStatus
  login: (email: string, password: string) => Promise<void>
  register: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  bootstrap: () => Promise<void>
  setAccessToken: (token: string) => void
  setSession: (user: AuthUser, token: string) => void
  clearSession: () => void
}

/** Post credentials to an auth endpoint and store the returned session. */
async function authenticate(
  get: () => AuthState,
  path: string,
  email: string,
  password: string,
): Promise<void> {
  const body = await post<AuthResponse>(path, { email, password })
  get().setSession(body.user, body.access_token)
}

/** Restore a session from the refresh cookie, clearing it when refresh fails. */
async function restoreSession(get: () => AuthState): Promise<void> {
  try {
    const response = await api.post<ApiEnvelope<AuthResponse>>(
      AUTH_PATHS.refresh,
      undefined,
      { skipAuthRefresh: true },
    )
    const body = response.data.data
    if (body) {
      get().setSession(body.user, body.access_token)
    } else {
      get().clearSession()
    }
  } catch (error) {
    info('No active session restored', { reason: String(error) })
    get().clearSession()
  }
}

/**
 * Zustand store holding the session.
 *
 * Accessible outside React via `useAuthStore.getState()` so the axios interceptor
 * and the startup bootstrap can read and mutate auth state without a React context.
 */
export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  accessToken: null,
  status: 'loading',
  setAccessToken: (token) => set({ accessToken: token }),
  setSession: (user, token) =>
    set({ user, accessToken: token, status: 'authenticated' }),
  clearSession: () =>
    set({ user: null, accessToken: null, status: 'unauthenticated' }),
  async login(email, password) {
    await authenticate(get, AUTH_PATHS.login, email, password)
  },
  async register(email, password) {
    await authenticate(get, AUTH_PATHS.register, email, password)
  },
  async logout() {
    await post<void>(AUTH_PATHS.logout)
    get().clearSession()
  },
  async bootstrap() {
    await restoreSession(get)
  },
}))
