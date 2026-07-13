import { render, screen } from '@testing-library/react'
import { Check } from 'lucide-react'
import { describe, expect, it } from 'vitest'

import { Icon } from './icon'

describe('Icon', () => {
  it('hides the glyph from assistive tech when no label is provided', () => {
    render(<Icon icon={Check} />)

    const svg = document.querySelector('svg') as SVGSVGElement
    expect(svg).toHaveAttribute('aria-hidden', 'true')
  })

  it('exposes an accessible label when one is provided', () => {
    const label = 'Saved'

    render(<Icon icon={Check} label={label} />)

    expect(screen.getByRole('img', { name: label })).toHaveAccessibleName(label)
  })
})
