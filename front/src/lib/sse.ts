import { env } from '@/lib/env'
import { useAuthStore } from '@/lib/auth-store'

/** Callback invoked once per parsed SSE frame. */
export type SseEventHandler = (event: string, data: unknown) => void

/** Callback invoked when the HTTP call itself fails (non-2xx or network). */
export type SseErrorHandler = (message: string, status: number) => void

export interface StreamSseOptions {
  /** API path beginning with `/` (appended to the configured base URL). */
  readonly url: string
  /** JSON-serializable request body. */
  readonly body: unknown
  /** Optional abort signal to stop generation mid-stream. */
  readonly signal?: AbortSignal | null
  /** Called for each `{event, data}` frame the server emits. */
  readonly onEvent: SseEventHandler
  /** Called when the request fails before/while streaming. */
  readonly onError?: SseErrorHandler
}

/**
 * Stream Server-Sent Events from a POST endpoint, dispatching each frame.
 *
 * The project's axios client cannot stream response bodies, so this reads the
 * `fetch` `ReadableStream` directly and reassembles SSE frames (`event:` /
 * `data:` lines delimited by a blank line). Auth + base URL are reused from the
 * shared env and auth store.
 */
export async function streamSse(options: StreamSseOptions): Promise<void> {
  const token = useAuthStore.getState().accessToken
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'text/event-stream',
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const base = env.VITE_API_URL.replace(/\/$/, '')
  const response = await fetch(`${base}${options.url}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(options.body),
    signal: options.signal ?? undefined,
  })

  if (!response.ok || response.body === null) {
    const message = await response.text().catch(() => 'request failed')
    options.onError?.(message, response.status)
    return
  }

  await consumeEventStream(response.body, options.onEvent)
}

/** Read a `fetch` body stream, splitting and dispatching complete SSE frames. */
async function consumeEventStream(
  body: ReadableStream<Uint8Array>,
  onEvent: SseEventHandler,
): Promise<void> {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { value, done } = await reader.read()
    if (done) {
      break
    }
    buffer += decoder.decode(value, { stream: true })
    buffer = drainFrames(buffer, onEvent)
  }

  if (buffer.trim() !== '') {
    dispatchFrame(buffer, onEvent)
  }
}

/** Dispatch every complete frame in `buffer`, returning the remaining tail. */
function drainFrames(buffer: string, onEvent: SseEventHandler): string {
  let remaining = buffer
  let separator = remaining.indexOf('\n\n')
  while (separator !== -1) {
    const frame = remaining.slice(0, separator)
    remaining = remaining.slice(separator + 2)
    dispatchFrame(frame, onEvent)
    separator = remaining.indexOf('\n\n')
  }
  return remaining
}

/** Parse one SSE frame into an event name + JSON-decoded data payload. */
function dispatchFrame(frame: string, onEvent: SseEventHandler): void {
  let event = 'message'
  const dataParts: string[] = []
  for (const line of frame.split('\n')) {
    if (line.startsWith('event:')) {
      event = line.slice('event:'.length).trim()
    } else if (line.startsWith('data:')) {
      dataParts.push(line.slice('data:'.length).trim())
    }
  }
  const payload = dataParts.join('')
  const data = payload === '' ? {} : safeParse(payload)
  onEvent(event, data)
}

function safeParse(payload: string): unknown {
  try {
    return JSON.parse(payload)
  } catch {
    return { raw: payload }
  }
}
