import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentPropsWithoutRef } from 'react'

import { cn } from '@/lib/utils'

const skeletonVariants = cva(
  'shrink-0 bg-[length:200%_100%] animate-shimmer bg-[linear-gradient(90deg,var(--surface),var(--muted),var(--surface))] motion-reduce:animate-none',
  {
    variants: {
      shape: {
        text: 'h-4 rounded-xs',
        rectangular: 'rounded-md',
        circular: 'rounded-full',
      },
    },
    defaultVariants: {
      shape: 'rectangular',
    },
  },
)

type SkeletonProps = VariantProps<typeof skeletonVariants> &
  ComponentPropsWithoutRef<'div'> & {
    /** Extra classes; pass sizing (e.g. `w-full`, `size-10`) here. */
    className?: string
  }

/**
 * Animated placeholder for pending content.
 *
 * Renders an inert shimmering block; pair it with `aria-busy` on the loading
 * container rather than announcing the skeleton itself.
 *
 * @param shape - Visual silhouette: `text`, `rectangular`, or `circular`.
 * @param className - Sizing/layout utilities appended to the base styles.
 */
export function Skeleton({ shape, className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      className={cn(skeletonVariants({ shape }), className)}
      {...props}
    />
  )
}
