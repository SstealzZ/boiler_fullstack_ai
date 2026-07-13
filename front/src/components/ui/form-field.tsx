import type { ReactNode } from 'react'

import { Label } from '@/components/ui/label'

interface FormFieldProps {
  id: string
  label: string
  error?: string
  children: ReactNode
}

/**
 * Structural form field: label, control (passed as children), and an inline error.
 *
 * The control keeps its own `aria-invalid` / `aria-describedby`; this wrapper only
 * renders the label and the error message whose `id` matches the control's
 * `aria-describedby`.
 *
 * @param props.id    - Control id; also prefixes the error paragraph id.
 * @param props.label - Visible label text.
 * @param props.error - Optional field-level error message.
 * @param props.children - The input control.
 */
export function FormField({ id, label, error, children }: FormFieldProps) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
