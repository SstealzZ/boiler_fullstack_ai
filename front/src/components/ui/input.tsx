import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

const inputVariants = cva(
  'flex w-full rounded-md border border-border bg-transparent px-3 py-2 text-base text-foreground transition-colors placeholder:text-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      size: {
        default: 'h-10',
        sm: 'h-9 px-2.5 text-sm',
        lg: 'h-11 px-4 text-lg',
      },
    },
    defaultVariants: {
      size: 'default',
    },
  },
)

type InputProps = ComponentProps<'input'> & VariantProps<typeof inputVariants>

/**
 * Styled text input bound to the design-system tokens.
 *
 * @param props.size - Height/padding preset; defaults to `default`.
 * @returns A controlled or uncontrolled `<input>` with token-driven ring/border.
 */
export function Input({ className, size, type = 'text', ...props }: InputProps) {
  return <input type={type} className={cn(inputVariants({ size }), className)} {...props} />
}
