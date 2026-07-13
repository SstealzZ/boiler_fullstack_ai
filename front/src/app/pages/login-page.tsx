import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { CredentialForm } from '@/components/auth/credential-form'
import { useAuthStore } from '@/lib/auth-store'
import { buildLoginSchema, type LoginValues } from '@/lib/schemas/auth'

/** Login page: delegates its form to the shared credential form. */
export function LoginPage() {
  const login = useAuthStore((state) => state.login)
  const navigate = useNavigate()
  const { t } = useTranslation()

  async function onSubmit(values: LoginValues) {
    await login(values.email, values.password)
    navigate('/dashboard')
  }

  return (
    <CredentialForm
      title={t('auth.signIn.title')}
      subtitle={t('auth.signIn.subtitle')}
      schema={buildLoginSchema(t)}
      onSubmit={onSubmit}
      errorMessage={t('auth.signIn.unable')}
      submitLabel={t('auth.signIn.submit')}
      submittingLabel={t('auth.signIn.submitting')}
      passwordAutoComplete="current-password"
      footer={
        <>
          {t('auth.signIn.footerLead')}{' '}
          <Link
            to="/register"
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('auth.signIn.footerLink')}
          </Link>
        </>
      }
    />
  )
}
