import type { TFunction } from 'i18next'
import { z } from 'zod'

const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_LENGTH = 128
const MAX_EMAIL_LENGTH = 254

/** Translation function used to localize validation messages. */
export type Translation = TFunction

/**
 * Validation schema for the login form, with localized messages.
 *
 * @param t - Translation function from `useTranslation`.
 * @returns A zod schema accepting a valid email and a minimum-length password.
 */
export function buildLoginSchema(t: Translation) {
  return z.object({
    email: z
      .string()
      .min(1, t('validation.emailRequired'))
      .max(MAX_EMAIL_LENGTH, t('validation.emailTooLong'))
      .email(t('validation.emailInvalid')),
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, t('validation.passwordTooShort', { min: MIN_PASSWORD_LENGTH })),
  })
}

/**
 * Validation schema for the registration form (same email rules, bounded password).
 *
 * @param t - Translation function from `useTranslation`.
 * @returns A zod schema accepting a valid email and a bounded password.
 */
export function buildRegisterSchema(t: Translation) {
  return buildLoginSchema(t).extend({
    password: z
      .string()
      .min(MIN_PASSWORD_LENGTH, t('validation.passwordTooShort', { min: MIN_PASSWORD_LENGTH }))
      .max(MAX_PASSWORD_LENGTH, t('validation.passwordTooLong')),
  })
}

export type LoginValues = z.infer<ReturnType<typeof buildLoginSchema>>

/** Per-field validation messages for the auth forms. */
export interface AuthFieldErrors {
  readonly email?: string
  readonly password?: string
}

/** Reduce a Zod error to the first message per field for inline display. */
export function collectFieldErrors(error: z.ZodError): AuthFieldErrors {
  const formatted = error.format() as unknown as Record<
    string,
    { _errors?: string[] }
  >
  return {
    email: formatted.email?._errors?.[0],
    password: formatted.password?._errors?.[0],
  }
}
