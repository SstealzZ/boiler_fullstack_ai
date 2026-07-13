/**
 * Leveled structured logger for the frontend.
 *
 * Thin, dependency-free wrapper around the browser console. Every call takes a
 * message plus an optional structured payload so log output stays
 * machine-parsable rather than interpolated prose. This is the only module that
 * may touch `console.*` directly (enforced by oxlint `no-console`).
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export interface LogPayload {
  readonly [key: string]: unknown
}

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
}

const MIN_LEVEL: LogLevel = import.meta.env.DEV ? 'debug' : 'info'

const sinks: Record<LogLevel, (...args: unknown[]) => void> = {
  debug: console.debug,
  info: console.info,
  warn: console.warn,
  error: console.error,
}

function emit(level: LogLevel, message: string, payload?: LogPayload): void {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[MIN_LEVEL]) {
    return
  }
  if (payload === undefined) {
    sinks[level](message)
  } else {
    sinks[level](message, payload)
  }
}

/** Log a debug-level event (dev-only by default). */
export function debug(message: string, payload?: LogPayload): void {
  emit('debug', message, payload)
}

/** Log an informational flow event. */
export function info(message: string, payload?: LogPayload): void {
  emit('info', message, payload)
}

/** Log a recoverable warning. */
export function warn(message: string, payload?: LogPayload): void {
  emit('warn', message, payload)
}

/** Log a failure; always include context and the causing error. */
export function error(message: string, payload?: LogPayload): void {
  emit('error', message, payload)
}
