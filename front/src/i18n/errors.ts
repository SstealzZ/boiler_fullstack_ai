import type { TFunction } from 'i18next'

/**
 * Resolve a backend error code to a translated, user-facing message.
 *
 * Backend codes are namespaced (e.g. `auth.invalid_email`) and map to
 * `errors.<code>` translation keys. Unknown codes fall back to a generic
 * unexpected-error message so a new code never renders its raw key.
 *
 * @param t - The translation function returned by `useTranslation`.
 * @param code - The stable error code carried by `ApiError.message`.
 * @returns A localized message safe to render to users.
 */
export function translateApiError(t: TFunction, code: string): string {
  return t(`errors.${code}` as never, { defaultValue: t('errors.unexpected') })
}
