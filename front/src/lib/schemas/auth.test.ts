import type { TFunction } from 'i18next'
import { describe, expect, it } from 'vitest'

import { buildLoginSchema, buildRegisterSchema, collectFieldErrors } from './auth'

/** Identity translation so the schema receives stable, non-empty messages. */
const t = ((key: string) => key) as unknown as TFunction

describe('buildLoginSchema', () => {
  it('accepts a valid email and password', () => {
    const result = buildLoginSchema(t).safeParse({ email: 'user@test.dev', password: 'password1' })
    expect(result.success).toBe(true)
  })

  it('rejects an invalid email', () => {
    const result = buildLoginSchema(t).safeParse({ email: 'not-an-email', password: 'password1' })
    expect(result.success).toBe(false)
  })

  it('rejects a password shorter than eight characters', () => {
    const result = buildLoginSchema(t).safeParse({ email: 'user@test.dev', password: 'short' })
    expect(result.success).toBe(false)
  })

  it('rejects an empty email', () => {
    const result = buildLoginSchema(t).safeParse({ email: '', password: 'password1' })
    expect(result.success).toBe(false)
  })
})

describe('buildRegisterSchema', () => {
  it('rejects a password longer than the maximum', () => {
    const tooLong = 'a'.repeat(129)
    const result = buildRegisterSchema(t).safeParse({ email: 'user@test.dev', password: tooLong })
    expect(result.success).toBe(false)
  })

  it('accepts an eight-character password', () => {
    const result = buildRegisterSchema(t).safeParse({ email: 'user@test.dev', password: '12345678' })
    expect(result.success).toBe(true)
  })
})

describe('collectFieldErrors', () => {
  it('returns the first message for each invalid field', () => {
    const result = buildLoginSchema(t).safeParse({ email: 'bad', password: '' })
    if (result.success) {
      throw new Error('expected parse failure')
    }
    const errors = collectFieldErrors(result.error)
    expect(errors.email).toBeDefined()
    expect(errors.password).toBeDefined()
  })

  it('returns undefined for fields that pass', () => {
    const result = buildLoginSchema(t).safeParse({ email: 'bad', password: 'password1' })
    if (result.success) {
      throw new Error('expected parse failure')
    }
    const errors = collectFieldErrors(result.error)
    expect(errors.email).toBeDefined()
    expect(errors.password).toBeUndefined()
  })
})
