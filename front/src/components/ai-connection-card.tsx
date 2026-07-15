import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Loader2, RefreshCw } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  useAiInternalConnection,
  useAiProviderConnection,
  type AiProviderResult,
} from '@/hooks/use-ai-connection'
import { translateApiError } from '@/i18n/errors'
import { ApiError } from '@/lib/api'
import * as logger from '@/lib/logger'
import { cn } from '@/lib/utils'

type ConnectionState = 'idle' | 'checking' | 'connected' | 'error'

type ProbeHook = {
  isLoading: boolean
  isError: boolean
  data: unknown
  error: unknown
}

/** Dashboard widget that probes the AI chain at two independent points. */
export function AiConnectionCard() {
  const { t } = useTranslation()
  const internal = useAiInternalConnection()
  const provider = useAiProviderConnection()
  useProbeErrorLogging(internal, provider)

  return (
    <div className="rounded-md border border-border bg-surface p-6 shadow-card">
      <ConnectionHeader />
      <div className="mt-5 flex flex-col gap-3">
        <ProbeRow
          label={t('dashboard.connection.internal.label')}
          state={deriveState(internal)}
          detail={<InternalDetail probe={internal} />}
        />
        <ProbeRow
          label={t('dashboard.connection.provider.label')}
          state={deriveState(provider)}
          detail={<ProviderDetail probe={provider} configuredUrl={internal.data?.providerBaseUrl} />}
        />
      </div>
      <RefreshButton
        isFetching={internal.isFetching || provider.isFetching}
        onTest={() => {
          void Promise.all([internal.refetch(), provider.refetch()])
        }}
      />
    </div>
  )
}

function useProbeErrorLogging(internal: ProbeHook, provider: ProbeHook) {
  useEffect(() => {
    if (internal.isError && internal.error) logProbe('internal', internal.error)
    if (provider.isError && provider.error) logProbe('provider', provider.error)
  }, [internal.isError, internal.error, provider.isError, provider.error])
}

function logProbe(hop: string, error: unknown) {
  logger.warn('back_ai connection probe failed', { hop, code: errorCode(error) })
}

function deriveState(probe: ProbeHook): ConnectionState {
  if (probe.isLoading) return 'checking'
  if (probe.isError) return 'error'
  return probe.data !== undefined ? 'connected' : 'idle'
}

function errorCode(error: unknown): string {
  return error instanceof ApiError ? error.message : 'unexpected'
}

function ConnectionHeader() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium uppercase tracking-wider text-accent">
        {t('dashboard.connection.badge')}
      </span>
      <h2 className="font-heading text-xl tracking-tight text-foreground">
        {t('dashboard.connection.title')}
      </h2>
      <p className="max-w-prose text-sm text-muted">{t('dashboard.connection.description')}</p>
    </div>
  )
}

function RefreshButton({ isFetching, onTest }: { isFetching: boolean; onTest: () => void }) {
  const { t } = useTranslation()
  return (
    <Button variant="outline" size="sm" className="mt-6 w-fit" onClick={onTest} disabled={isFetching}>
      {isFetching ? <Loader2 className="animate-spin" /> : <RefreshCw />}
      {isFetching ? t('dashboard.connection.testing') : t('dashboard.connection.test')}
    </Button>
  )
}

function ProbeRow({
  label,
  state,
  detail,
}: {
  label: string
  state: ConnectionState
  detail: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 rounded-xs border border-border bg-background p-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm font-medium text-foreground">{label}</span>
        <StatusPill state={state} />
      </div>
      <div className="min-h-5">{detail}</div>
    </div>
  )
}

function StatusPill({ state }: { state: ConnectionState }) {
  const { t } = useTranslation()
  const dotClass =
    state === 'connected'
      ? 'bg-success'
      : state === 'error'
        ? 'bg-destructive'
        : state === 'checking'
          ? 'bg-warning animate-pulse'
          : 'bg-muted'
  const label =
    state === 'connected'
      ? t('dashboard.connection.connected')
      : state === 'error'
        ? t('dashboard.connection.unreachable')
        : state === 'checking'
          ? t('dashboard.connection.checking')
          : t('dashboard.connection.unreachable')
  return (
    <span className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-foreground">
      <span className={cn('size-1.5 rounded-full', dotClass)} aria-hidden />
      {label}
    </span>
  )
}

function InternalDetail({ probe }: { probe: ReturnType<typeof useAiInternalConnection> }) {
  const { t } = useTranslation()
  if (probe.isLoading) return <Skeleton shape="text" className="w-56" />
  if (probe.isError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {translateApiError(t, errorCode(probe.error))}
      </p>
    )
  }
  const data = probe.data
  if (data) {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span className="font-mono text-foreground">
          {t('dashboard.connection.versionLabel')} {data.version}
        </span>
        <span className="font-mono text-muted">
          {t('dashboard.connection.latency', { ms: data.latencyMs })}
        </span>
      </div>
    )
  }
  return null
}

function ProviderDetail({
  probe,
  configuredUrl,
}: {
  probe: ReturnType<typeof useAiProviderConnection>
  configuredUrl?: string
}) {
  const { t } = useTranslation()
  if (probe.isLoading) return <Skeleton shape="text" className="w-56" />
  if (probe.isError) {
    return (
      <div className="flex flex-col gap-0.5">
        <p role="alert" className="text-sm text-destructive">
          {translateApiError(t, errorCode(probe.error))}
        </p>
        {configuredUrl ? (
          <p className="font-mono text-xs text-muted">
            {t('dashboard.connection.targetLabel')} {configuredUrl}
          </p>
        ) : null}
      </div>
    )
  }
  const data = probe.data as AiProviderResult | undefined
  if (data) {
    return (
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span className="text-muted">{t('dashboard.connection.modelLabel')}</span>
        <span className="font-mono text-foreground">{data.model}</span>
        <span className="font-mono text-muted">
          {t('dashboard.connection.dims', { count: data.dimensions })}
        </span>
        <span className="font-mono text-muted">
          {t('dashboard.connection.latency', { ms: data.latencyMs })}
        </span>
      </div>
    )
  }
  return null
}
