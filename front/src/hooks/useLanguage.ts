import { useCallback, useEffect, useState } from 'react'

import i18n, {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  type Language,
} from '@/i18n/config'

/** Narrow an arbitrary value to a supported language. */
function isLanguage(value: string | null | undefined): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value)
}

/**
 * Resolve the active language from the initialized i18next instance.
 *
 * Falls back to {@link DEFAULT_LANGUAGE} when the detector has not settled on
 * a supported language.
 */
function getInitialLanguage(): Language {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE
  const resolved = i18n.resolvedLanguage ?? i18n.language
  return isLanguage(resolved) ? resolved : DEFAULT_LANGUAGE
}

/**
 * Manage the active UI language.
 *
 * Mirrors `useTheme`: keeps the `<html lang>` attribute in sync and delegates
 * persistence to the i18next language detector (key {@link LANGUAGE_STORAGE_KEY}).
 */
export function useLanguage() {
  const [locale, setLocale] = useState<Language>(getInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = locale
    if (i18n.language !== locale) {
      void i18n.changeLanguage(locale)
    }
  }, [locale])

  const toggle = useCallback(() => {
    setLocale((prev) => (prev === 'en' ? 'fr' : 'en'))
  }, [])

  return { locale, setLocale, toggle }
}
