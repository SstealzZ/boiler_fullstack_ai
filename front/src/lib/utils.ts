import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * Fusionne des classes conditionnelles (clsx) puis déduplique les conflits
 * Tailwind (tailwind-merge) : `cn('px-2', 'px-4')` -> `'px-4'`.
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
