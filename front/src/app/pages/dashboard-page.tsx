import { useTranslation } from 'react-i18next'

import { AiConnectionCard } from '@/components/ai-connection-card'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/lib/auth-store'

/** Protected dashboard: proves the auth flow by showing the signed-in user. */
export function DashboardPage() {
  const user = useAuthStore((state) => state.user)
  const logout = useAuthStore((state) => state.logout)
  const { t } = useTranslation()

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-accent">
          {t('dashboard.badge')}
        </span>
        <h1 className="font-heading text-4xl tracking-tight text-foreground">
          {t('dashboard.title')}
        </h1>
        <p className="text-muted">
          {t('dashboard.signedInAs')}{' '}
          <span className="text-foreground">{user?.email ?? t('common.unknown')}</span>
        </p>
      </header>
      <div className="rounded-md border border-border bg-surface p-6 shadow-card">
        <p className="text-sm text-muted">{t('dashboard.body')}</p>
        <Button
          variant="outline"
          className="mt-6 w-fit"
          onClick={() => {
            void logout()
          }}
        >
          {t('common.signOut')}
        </Button>
      </div>

      <AiConnectionCard />
    </div>
  )
}
