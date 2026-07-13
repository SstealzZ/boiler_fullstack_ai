import { describe, expect, it } from 'vitest'

import en from './en.json'
import fr from './fr.json'

/** Flatten a nested record into dot-notation key paths (e.g. `auth.signIn.title`). */
function flattenObjectKeys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) {
    return prefix ? [prefix] : []
  }
  return Object.entries(value as Record<string, unknown>).flatMap(([key, child]) =>
    flattenObjectKeys(child, prefix ? `${prefix}.${key}` : key),
  )
}

describe('i18n locale parity', () => {
  it('exposes a non-empty key set including a known key', () => {
    const enKeys = new Set(flattenObjectKeys(en))
    expect(enKeys.size).toBeGreaterThan(0)
    expect(enKeys.has('auth.signIn.title')).toBe(true)
  })

  it('has identical key sets in en and fr', () => {
    const enKeys = [...new Set(flattenObjectKeys(en))].sort()
    const frKeys = [...new Set(flattenObjectKeys(fr))].sort()
    expect(enKeys).toEqual(frKeys)
  })
})
