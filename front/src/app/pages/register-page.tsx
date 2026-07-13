import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'

import { CredentialForm } from '@/components/auth/credential-form'
import { useAuthStore } from '@/lib/auth-store'
import { buildRegisterSchema, type LoginValues } from '@/lib/schemas/auth'

/** Registration page: delegates its form to the shared credential form. */
export function RegisterPage() {
  const register = useAuthStore((state) => state.register)
  const navigate = useNavigate()
  const { t } = useTranslation()

  async function onSubmit(values: LoginValues) {
    await register(values.email, values.password)
    navigate('/dashboard')
  }

  return (
    <CredentialForm
      title={t('auth.signUp.title')}
      subtitle={t('auth.signUp.subtitle')}
      schema={buildRegisterSchema(t)}
      onSubmit={onSubmit}
      errorMessage={t('auth.signUp.unable')}
      submitLabel={t('auth.signUp.submit')}
      submittingLabel={t('auth.signUp.submitting')}
      passwordAutoComplete="new-password"
      footer={
        <>
          {t('auth.signUp.footerLead')}{' '}
          <Link
            to="/login"
            className="font-medium text-accent underline-offset-4 hover:underline"
          >
            {t('auth.signUp.footerLink')}
          </Link>
        </>
      }
    />
  )
}
