import { useQuery } from '@tanstack/react-query'

import { embed } from '@/lib/ai'
import { get } from '@/lib/api'

/** Internal-health probe result (back -> back_ai reachability, no LLM call). */
export interface AiInternalResult {
  readonly version: string
  readonly providerBaseUrl: string
  readonly defaultModel: string
  readonly latencyMs: number
}

/** Provider probe result (back_ai -> LLM via the embeddings endpoint). */
export interface AiProviderResult {
  readonly model: string
  readonly dimensions: number
  readonly latencyMs: number
}

/** Stable React Query keys for the two independent AI connection probes. */
const AI_INTERNAL_KEY = ['ai-connection', 'internal'] as const
const AI_PROVIDER_KEY = ['ai-connection', 'provider'] as const

/** Single-token input used to probe the embeddings endpoint. */
const PROBE_INPUT = 'ping'

/** Wire shape of GET /api/ai/health (back_ai returns snake_case keys). */
interface AiHealthDto {
  readonly status: string
  readonly version: string
  readonly provider_base_url: string
  readonly default_model: string
}

/**
 * Probe the internal back_ai service via `GET /api/ai/health`.
 *
 * Confirms the back -> back_ai channel (reachability + internal token) without
 * calling the LLM provider. Surfaces the provider target back_ai is configured
 * for plus round-trip latency. Never auto-retries.
 */
export function useAiInternalConnection() {
  return useQuery({
    queryKey: AI_INTERNAL_KEY,
    queryFn: async (): Promise<AiInternalResult> => {
      const startedAt = performance.now()
      const health = await get<AiHealthDto>('/ai/health')
      return {
        version: health.version,
        providerBaseUrl: health.provider_base_url,
        defaultModel: health.default_model,
        latencyMs: Math.round(performance.now() - startedAt),
      }
    },
    retry: false,
    staleTime: 0,
  })
}

/**
 * Probe the LLM provider via `/api/ai/embeddings` (single-token embedding).
 *
 * Exercises auth, the Rust proxy, back_ai, and the model provider end to end,
 * reporting the model, vector dimensionality, and round-trip latency. Never
 * auto-retries.
 */
export function useAiProviderConnection() {
  return useQuery({
    queryKey: AI_PROVIDER_KEY,
    queryFn: async (): Promise<AiProviderResult> => {
      const startedAt = performance.now()
      const { model, embedding } = await embed(PROBE_INPUT)
      return {
        model,
        dimensions: embedding.length,
        latencyMs: Math.round(performance.now() - startedAt),
      }
    },
    retry: false,
    staleTime: 0,
  })
}
