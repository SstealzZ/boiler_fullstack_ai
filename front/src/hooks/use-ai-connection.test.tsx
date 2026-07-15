import { type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { embed } from '@/lib/ai'
import { get } from '@/lib/api'

import { useAiInternalConnection, useAiProviderConnection } from './use-ai-connection'

vi.mock('@/lib/api', () => ({ get: vi.fn() }))
vi.mock('@/lib/ai', () => ({ embed: vi.fn() }))

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  }
}

describe('AI connection probes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('useAiInternalConnection resolves the back_ai health payload', async () => {
    vi.mocked(get).mockResolvedValueOnce({
      status: 'ok',
      version: '0.1.0',
      provider_base_url: 'http://localhost:11434/v1',
      default_model: 'llama3.1',
    })

    const { result } = renderHook(() => useAiInternalConnection(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(get).toHaveBeenCalledWith('/ai/health')
    expect(result.current.data?.providerBaseUrl).toBe('http://localhost:11434/v1')
    expect(result.current.data?.defaultModel).toBe('llama3.1')
    expect(result.current.data?.version).toBe('0.1.0')
  })

  it('useAiProviderConnection resolves the embedding payload', async () => {
    vi.mocked(embed).mockResolvedValueOnce({
      model: 'nomic-embed-text',
      embedding: [0.1, 0.2, 0.3],
    })

    const { result } = renderHook(() => useAiProviderConnection(), {
      wrapper: createWrapper(),
    })

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(result.current.data?.model).toBe('nomic-embed-text')
    expect(result.current.data?.dimensions).toBe(3)
  })
})
