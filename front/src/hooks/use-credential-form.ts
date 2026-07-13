import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { type z } from 'zod'

import { translateApiError } from '@/i18n/errors'
import { ApiError } from '@/lib/api'
import { type AuthFieldErrors, collectFieldErrors, type LoginValues } from '@/lib/schemas/auth'

/**
 * Structural schema contract for the credential form.
 *
 * Any zod schema whose `safeParse` yields `LoginValues` satisfies it. Declared
 * structurally so `buildLoginSchema(t)`, `buildRegisterSchema(t)`, and any future email/password
 * zod schema are assignable without fighting zod's internal `ZodType` generics.
 */
export interface CredentialSchema {
  safeParse(
    input: unknown,
  ): { success: true; data: LoginValues } | { success: false; error: z.ZodError }
}

interface UseCredentialFormOptions {
  schema: CredentialSchema
  onSubmit: (values: LoginValues) => Promise<void>
  errorMessage: string
}

/** Local state and submit handler for the shared email/password credential form. */
export function useCredentialForm({ schema, onSubmit, errorMessage }: UseCredentialFormOptions) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<AuthFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormError(null)
    const result = schema.safeParse({ email, password })
    if (!result.success) {
      setErrors(collectFieldErrors(result.error))
      return
    }
    setErrors({})
    setIsSubmitting(true)
    try {
      await onSubmit(result.data)
    } catch (error) {
      const message =
        error instanceof ApiError ? translateApiError(t, error.message) : errorMessage
      setFormError(message)
      toast.error(message)
    } finally {
      setIsSubmitting(false)
    }
  }

  return { email, setEmail, password, setPassword, errors, formError, isSubmitting, handleSubmit }
}
