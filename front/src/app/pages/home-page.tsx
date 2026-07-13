import { useTranslation } from 'react-i18next'

/** Home route: minimal presentational content rendered into the shell Outlet. */
export function HomePage() {
  const { t } = useTranslation()
  return (
    <div className="max-w-2xl">
      <h1>{t('common.appName')}</h1>
      <p className="text-muted">
        {t('home.bodyLead')}
        <code>src/app/pages</code>
        {t('home.bodyTrail')}
      </p>
    </div>
  )
}
