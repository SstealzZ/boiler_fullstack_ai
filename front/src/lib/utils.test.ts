import { describe, expect, it } from 'vitest'

import { cn } from './utils'

describe('cn', () => {
  it('merges conditional class names', () => {
    const active = true

    const result = cn('base', active && 'active', undefined)

    expect(result).toBe('base active')
  })

  it('deduplicates conflicting tailwind utilities keeping the last', () => {
    const result = cn('px-2', 'px-4')

    expect(result).toBe('px-4')
  })

  it('returns an empty string for no inputs', () => {
    expect(cn()).toBe('')
  })
})
