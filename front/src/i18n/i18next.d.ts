import en from './locales/en.json'

/**
 * Type the i18next translation surface from the canonical EN resource.
 *
 * `resources: { translation: typeof en }` mirrors the runtime namespace layout
 * (`en: { translation: en }` in config.ts) so `t`'s key argument is derived
 * from `en.json`: missing keys and typos fail at compile time (`tsc` /
 * typecheck) and editors autocomplete valid dot paths. Applies to
 * `useTranslation().t`, the `TFunction` type, and the global `i18n.t`.
 */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: typeof en }
  }
}

declare module 'react-i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: { translation: typeof en }
  }
}
