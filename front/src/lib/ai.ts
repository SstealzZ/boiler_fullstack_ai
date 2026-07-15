import { post } from '@/lib/api'
import { streamSse } from '@/lib/sse'

/** OpenAI-format message. */
export interface Message {
  readonly role: 'system' | 'user' | 'assistant' | 'tool'
  readonly content: string
}

/** Handlers for a streaming completion. */
export interface StreamCompletionHandlers {
  readonly onToken: (token: string) => void
  readonly onDone: () => void
  readonly onError: (message: string, code: string) => void
}

/** Options for {@link streamCompletion}. */
export interface StreamCompletionOptions {
  readonly messages: Message[]
  readonly model?: string
  readonly temperature?: number
  readonly signal?: AbortSignal | null
}

interface CompletionEventPayload {
  readonly content?: string
  readonly message?: string
  readonly code?: string
}

/**
 * Stream a completion from `/api/ai/completions`, dispatching token deltas.
 *
 * The backend (Rust) transparently proxies the SSE stream from the internal
 * FastAPI AI service. Each `token` event carries one content delta; `done`
 * marks completion; `error` carries a message + code.
 */
export async function streamCompletion(
  options: StreamCompletionOptions,
  handlers: StreamCompletionHandlers,
): Promise<void> {
  await streamSse({
    url: '/ai/completions',
    body: {
      messages: options.messages,
      model: options.model,
      temperature: options.temperature,
    },
    signal: options.signal ?? null,
    onEvent(event, data) {
      const payload = data as CompletionEventPayload
      if (event === 'token' && payload.content !== undefined) {
        handlers.onToken(payload.content)
      } else if (event === 'done') {
        handlers.onDone()
      } else if (event === 'error') {
        handlers.onError(payload.message ?? 'model error', payload.code ?? 'api_error')
      }
    },
    onError(message) {
      handlers.onError(message, 'network')
    },
  })
}

/** Non-streaming embeddings result (envelope unwrapped by the shared client). */
export interface EmbeddingResponse {
  readonly embedding: number[]
  readonly model: string
}

/** Request an embedding vector from `/api/ai/embeddings`. */
export function embed(input: string): Promise<EmbeddingResponse> {
  return post<EmbeddingResponse>('/ai/embeddings', { input })
}
