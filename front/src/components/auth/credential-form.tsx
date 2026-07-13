import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { FormField } from '@/components/ui/form-field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { type CredentialSchema, useCredentialForm } from '@/hooks/use-credential-form'
import { type LoginValues } from '@/lib/schemas/auth'

interface CredentialFormProps {
  title: string
  subtitle: string
  schema: CredentialSchema
  onSubmit: (values: LoginValues) => Promise<void>
  errorMessage: string
  submitLabel: string
  submittingLabel: string
  passwordAutoComplete: 'current-password' | 'new-password'
  footer: ReactNode
}

type CredentialFormState = ReturnType<typeof useCredentialForm>

interface CredentialFieldsProps {
  form: CredentialFormState
  passwordAutoComplete: 'current-password' | 'new-password'
}

/** Email/password fields and the form-level error, bound to the credential form state. */
function CredentialFields({ form, passwordAutoComplete }: CredentialFieldsProps) {
  const { t } = useTranslation()
  return (
    <>
      <FormField id="email" label={t('auth.email')} error={form.errors.email}>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(event) => form.setEmail(event.target.value)}
          aria-invalid={Boolean(form.errors.email)}
          aria-describedby={form.errors.email ? 'email-error' : undefined}
        />
      </FormField>
      <FormField id="password" label={t('auth.password')} error={form.errors.password}>
        <PasswordInput
          id="password"
          autoComplete={passwordAutoComplete}
          value={form.password}
          onChange={(event) => form.setPassword(event.target.value)}
          aria-invalid={Boolean(form.errors.password)}
          aria-describedby={form.errors.password ? 'password-error' : undefined}
        />
      </FormField>
      {form.formError && (
        <p role="alert" className="text-sm text-destructive">
          {form.formError}
        </p>
      )}
    </>
  )
}

/** Shared email/password form backing the login and registration pages. */
export function CredentialForm({
  title,
  subtitle,
  schema,
  onSubmit,
  errorMessage,
  submitLabel,
  submittingLabel,
  passwordAutoComplete,
  footer,
}: CredentialFormProps) {
  const form = useCredentialForm({ schema, onSubmit, errorMessage })

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-sm flex-col justify-center py-12">
      <div className="flex flex-col gap-2">
        <h1 className="font-heading text-3xl tracking-tight text-foreground">{title}</h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <form onSubmit={form.handleSubmit} noValidate className="mt-8 flex flex-col gap-5">
        <CredentialFields form={form} passwordAutoComplete={passwordAutoComplete} />
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting ? submittingLabel : submitLabel}
        </Button>
      </form>
      <div className="mt-6 text-sm text-muted">{footer}</div>
    </div>
  )
}
