import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'

import { Skeleton } from '@/components/ui/skeleton'

test('renders as an inert placeholder hidden from assistive tech', () => {
  render(<Skeleton data-testid="skeleton" />)
  expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-hidden', 'true')
})

test('defaults to the rectangular shape', () => {
  render(<Skeleton data-testid="skeleton" />)
  expect(screen.getByTestId('skeleton')).toHaveClass('rounded-md')
})

test('applies the text shape sizing and radius', () => {
  render(<Skeleton data-testid="skeleton" shape="text" />)
  const skeleton = screen.getByTestId('skeleton')
  expect(skeleton).toHaveClass('h-4', 'rounded-xs')
})

test('applies the circular radius', () => {
  render(<Skeleton data-testid="skeleton" shape="circular" />)
  expect(screen.getByTestId('skeleton')).toHaveClass('rounded-full')
})

test('honours a sizing className while keeping the shimmer base', () => {
  render(<Skeleton data-testid="skeleton" className="size-10 w-full" />)
  const skeleton = screen.getByTestId('skeleton')
  expect(skeleton).toHaveClass('size-10', 'w-full', 'animate-shimmer', 'motion-reduce:animate-none')
})
