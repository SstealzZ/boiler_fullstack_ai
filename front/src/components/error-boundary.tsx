import { Component } from 'react'
import type { ErrorInfo, ReactNode } from 'react'

import i18n from '@/i18n/config'
import * as logger from '@/lib/logger'

interface ErrorBoundaryProps {
  readonly children: ReactNode
  readonly fallback?: ReactNode
}

interface ErrorBoundaryState {
  readonly hasError: boolean
  readonly message: string
}

/**
 * Catches unhandled render errors in its subtree and renders a fallback.
 *
 * @param children - Subtree to guard.
 * @param fallback - Optional replacement node shown on error.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logger.error('Uncaught render error', {
      message: error.message,
      stack: info.componentStack ?? undefined,
    })
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <main role="alert" className="mx-auto max-w-md p-8 text-center">
            <h1 className="text-xl font-semibold text-foreground">{i18n.t('errorBoundary.title')}</h1>
            <p className="mt-2 text-muted">{this.state.message}</p>
          </main>
        )
      )
    }
    return this.props.children
  }
}
