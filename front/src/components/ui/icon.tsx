import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

type IconProps = {
  /** Tree-shakeable lucide glyph, e.g. `icon={Check}`. */
  readonly icon: LucideIcon
  /** Extra classes merged after the default sizing. */
  readonly className?: string
  /** Accessible label; when omitted the glyph is decorative. */
  readonly label?: string
}

/**
 * Render a lucide-react glyph at the component scale with accessible labeling.
 *
 * @param props.icon - The named lucide icon to render.
 * @param props.className - Extra Tailwind classes merged via cn.
 * @param props.label - When set, exposes `aria-label`; otherwise hides the glyph from AT.
 * @returns A sized, labeled lucide icon element.
 */
export function Icon({ icon: Glyph, className, label }: IconProps) {
  return (
    <Glyph
      className={cn('size-4 shrink-0', className)}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
    />
  )
}
