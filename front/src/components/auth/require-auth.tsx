import { Loader2 } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { useAuthStore } from '@/lib/auth-store'

/** Layout route that renders its outlet only for authenticated users. */
export function RequireAuth() {
  const status = useAuthStore((state) => state.status)
  const location = useLocation()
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

  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  return <Outlet />
}
