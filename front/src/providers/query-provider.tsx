import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useRef } from 'react'
import type { ReactNode } from 'react'

import { Toaster } from '@/components/ui/sonner'

/**
 * Provides a single app-wide React Query client and the toast viewport to its
 * children.
 *
 * The client is created lazily inside a ref so StrictMode's double mount in
 * development does not instantiate two clients.
 *
 * @param children - React subtree that needs access to the query cache.
 */
export function QueryProvider({ children }: { readonly children: ReactNode }) {
  const clientRef = useRef<QueryClient | null>(null)
  if (clientRef.current === null) {
    clientRef.current = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          retry: 1,
          refetchOnWindowFocus: false,
        },
      },
    })
  }

  return (
    <QueryClientProvider client={clientRef.current}>
      {children}
      <Toaster />
    </QueryClientProvider>
  )
}
