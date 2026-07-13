import { useTranslation } from 'react-i18next'

import { useItems } from '@/hooks/use-items'
import { Skeleton } from '@/components/ui/skeleton'
import { translateApiError } from '@/i18n/errors'
import { ApiError } from '@/lib/api'

/** Number of placeholder rows shown while items are loading. */
const SKELETON_ROWS = 5

/** Placeholder list matching the shape of a loaded item row. */
function ItemsSkeleton() {
  return (
    <ul aria-busy="true" className="flex flex-col gap-2">
      {Array.from({ length: SKELETON_ROWS }, (_, index) => (
        <li key={index} className="rounded-md border border-border px-4 py-2">
          <Skeleton shape="text" className="w-28" />
        </li>
      ))}
    </ul>
  )
}

/** Items route: lists items fetched from the backend, with loading/error states. */
export function ItemsPage() {
  const { data, isLoading, isError, error } = useItems()
  const { t } = useTranslation()

  if (isLoading) {
    return (
      <div className="w-full max-w-md">
        <h1 className="mb-4">{t('items.title')}</h1>
        <ItemsSkeleton />
      </div>
    )
  }
  if (isError) {
    const code = error instanceof ApiError ? error.message : 'unexpected'
    return (
      <p role="alert" className="text-destructive">
        {translateApiError(t, code)}
      </p>
    )
  }

  return (
    <div className="w-full max-w-md">
      <h1>{t('items.title')}</h1>
      <ul className="flex flex-col gap-2">
        {data?.map((item) => (
          <li key={item.id} className="rounded-md border border-border px-4 py-2">
            {item.name}
          </li>
        ))}
      </ul>
    </div>
  )
}
