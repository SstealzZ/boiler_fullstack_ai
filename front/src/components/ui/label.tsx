import { Label as LabelPrimitive } from 'radix-ui'
import type { ComponentPropsWithoutRef } from 'react'

import { cn } from '@/lib/utils'

type LabelProps = ComponentPropsWithoutRef<typeof LabelPrimitive.Root>

/**
 * Accessible form label backed by the radix Label primitive.
 *
 * @param props.className - Extra classes merged via cn.
 * @returns A radix Label element styled with design-system tokens.
 */
export function Label({ className, ...props }: LabelProps) {
  return (
    <LabelPrimitive.Root
      className={cn(
        'text-sm font-medium leading-none text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-70',
        className,
      )}
      {...props}
    />
  )
}
