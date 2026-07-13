import { Toaster as SonnerToaster, type ToasterProps } from 'sonner'

import { cn } from '@/lib/utils'

/**
 * App-wide toast viewport bound to the design-system tokens and the active theme.
 *
 * @param props - Forwarded to sonner's Toaster (position, theme, etc.).
 * @returns A mounted Toaster; place once near the app root.
 */
export function Toaster({ className, ...props }: ToasterProps) {
  return (
    <SonnerToaster
      className={cn('toaster group', className)}
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-card',
          description: 'group-[.toast]:text-muted',
          actionButton: 'group-[.toast]:bg-accent group-[.toast]:text-accent-foreground',
          cancelButton: 'group-[.toast]:bg-surface group-[.toast]:text-foreground',
        },
      }}
      {...props}
    />
  )
}
