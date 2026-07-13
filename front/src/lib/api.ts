import axios, {
  type AxiosRequestConfig,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios'

import { env } from '@/lib/env'
import { warn } from '@/lib/logger'
import { useAuthStore } from '@/lib/auth-store'

/** Backend JSON envelope wrapping every API response. */
export interface ApiEnvelope<T> {
  readonly success: boolean
  readonly data?: T
  readonly error?: string
}

/** Error thrown for any non-success API response. */
export class ApiError extends Error {
  readonly status: number
  readonly path: string

  constructor(message: string, status: number, path: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.path = path
  }
}

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Mark the refresh request so the 401 interceptor never recurses on it. */
    skipAuthRefresh?: boolean
    /** Internal marker so a failed request is retried at most once. */
    retried?: boolean
  }
}

/** Shared axios instance: base URL, cookie credentials, and auth interceptors. */
export const api = axios.create({
  baseURL: env.VITE_API_URL.replace(/\/$/, ''),
  withCredentials: true,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.set('Authorization', `Bearer ${token}`)
  }
  return config
})

let inflightRefresh: Promise<string | null> | null = null

/** Refresh the access token once, deduping concurrent 401s onto one request. */
async function refreshAccessToken(): Promise<string | null> {
  if (inflightRefresh) {
    return inflightRefresh
  }
  inflightRefresh = (async () => {
    try {
      const response = await api.post<ApiEnvelope<{ access_token: string }>>(
        '/auth/refresh',
        undefined,
        { skipAuthRefresh: true },
      )
      const token = response.data.data?.access_token ?? null
      if (token) {
        useAuthStore.getState().setAccessToken(token)
      }
      return token
    } catch (error) {
      warn('Access token refresh failed', { reason: String(error) })
      return null
    } finally {
      inflightRefresh = null
    }
  })()
  return inflightRefresh
}

function redirectToLogin(): void {
  if (window.location.pathname !== '/login') {
    window.location.assign('/login')
  }
}

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  async (error: unknown) => {
    const config = (error as { config?: InternalAxiosRequestConfig } | null)
      ?.config
    const status = (error as { response?: { status?: number } } | null)?.response
      ?.status
    const canRetry =
      status === 401 && Boolean(config) && !config?.skipAuthRefresh && !config?.retried
    if (canRetry && config) {
      const token = await refreshAccessToken()
      if (token) {
        config.retried = true
        config.headers.set('Authorization', `Bearer ${token}`)
        return api.request(config)
      }
      useAuthStore.getState().clearSession()
      redirectToLogin()
    }
    return Promise.reject(error)
  },
)

/** Convert any thrown value into an {@link ApiError}. */
function toApiError(error: unknown, path: string): ApiError {
  if (error instanceof ApiError) {
    return error
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? 0
    const envelope = error.response?.data as ApiEnvelope<unknown> | undefined
    return new ApiError(envelope?.error ?? error.message, status, path)
  }
  return new ApiError('Unexpected error', 0, path)
}

/** Dispatch a request through the auth-aware instance and unwrap the envelope. */
async function request<T>(config: AxiosRequestConfig): Promise<T> {
  try {
    const response: AxiosResponse<ApiEnvelope<T>> = await api.request(config)
    return response.data.data as T
  } catch (error) {
    throw toApiError(error, config.url ?? '')
  }
}

/** GET a JSON resource and unwrap the API envelope. */
export const get = <T>(path: string): Promise<T> =>
  request<T>({ method: 'GET', url: path })

/** POST a JSON body and unwrap the API envelope. */
export const post = <T>(path: string, body?: unknown): Promise<T> =>
  request<T>({ method: 'POST', url: path, data: body })

/** PUT a JSON body and unwrap the API envelope. */
export const put = <T>(path: string, body?: unknown): Promise<T> =>
  request<T>({ method: 'PUT', url: path, data: body })

/** DELETE a resource and unwrap the API envelope. */
export const del = <T>(path: string): Promise<T> =>
  request<T>({ method: 'DELETE', url: path })
