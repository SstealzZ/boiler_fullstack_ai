import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'

import en from './locales/en.json'
import fr from './locales/fr.json'

/** Languages the application ships translations for. */
export const SUPPORTED_LANGUAGES = ['en', 'fr'] as const
/** Supported language identifier. */
export type Language = (typeof SUPPORTED_LANGUAGES)[number]
/** Language used when no preference is stored or detected. */
export const DEFAULT_LANGUAGE: Language = 'en'
/** localStorage key persisting the user's language choice. */
const LANGUAGE_STORAGE_KEY = 'lang'

/**
 * Initialize the global i18next instance with bundled EN/FR resources.
 *
 * Synchronous (no backend) so `useTranslation` is ready before first render.
 * Detection prefers a stored choice, then the browser language, then the
 * `<html lang>` attribute, and persists the resolved choice to localStorage.
 */
void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      fr: { translation: fr },
    },
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    interpolation: { escapeValue: false },
    detection: {
      order: ['localStorage', 'navigator', 'htmlTag'],
      lookupLocalStorage: LANGUAGE_STORAGE_KEY,
    },
  })

export default i18n
