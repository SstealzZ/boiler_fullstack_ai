import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { useAuthStore } from '@/lib/auth-store'

interface RedirectIfAuthenticatedProps {
  children: ReactNode
}

/** Wrap public auth pages so authenticated users are bounced to the dashboard. */
export function RedirectIfAuthenticated({
  children,
}: RedirectIfAuthenticatedProps) {
  const status = useAuthStore((state) => state.status)
  const { t } = useTranslation()

  if (status === 'loading') {
    return (
      <div
        className="flex min-h-[50vh] items-center justify-center"
        role="status"
        aria-live="polite"
      >
        <Loader2 className="size-5 animate-spin text-muted" />
        <span className="sr-only">{t('common.loading')}</span>
      </div>
    )
  }

  if (status === 'authenticated') {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
