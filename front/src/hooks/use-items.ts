import { useQuery } from '@tanstack/react-query'

import { get } from '@/lib/api'

/** Sample item shape returned by `GET /api/items`. */
export interface Item {
  readonly id: string
  readonly name: string
}

/** Stable React Query key for the items list. */
const ITEMS_KEY = ['items'] as const

/**
 * Fetch the list of items from the backend.
 *
 * @returns The React Query result for the items list.
 */
export function useItems() {
  return useQuery({
    queryKey: ITEMS_KEY,
    queryFn: () => get<Item[]>('/items'),
  })
}
