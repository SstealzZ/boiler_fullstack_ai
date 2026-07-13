import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Button } from './button'

describe('Button', () => {
  it('renders its children', () => {
    const label = 'Save changes'

    render(<Button>{label}</Button>)

    expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
  })

  it('forwards native button attributes', () => {
    const label = 'Submit'

    render(<Button disabled>{label}</Button>)

    expect(screen.getByRole('button', { name: label })).toBeDisabled()
  })
})
