import { useCallback, useEffect, useState } from 'react'

import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

type BillingQueryState<T> =
  { status: 'loading' } | { status: 'error'; error: unknown } | { status: 'success'; data: T }

export type BillingQueryResult<T> = BillingQueryState<T> & {
  refetch: () => void
  setData: (data: T) => void
}

// `read` must be a stable reference (a module-level function): a new one reloads the block.
export const useBillingQuery = <T>(
  read: (organizationId: string) => Promise<T>,
): BillingQueryResult<T> => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [state, setState] = useState<BillingQueryState<T>>({ status: 'loading' })
  const [requestCount, setRequestCount] = useState(0)

  useEffect(() => {
    if (!organizationId) return

    let isCurrent = true

    setState({ status: 'loading' })
    read(organizationId).then(
      (data) => {
        if (isCurrent) setState({ status: 'success', data })
      },
      (error: unknown) => {
        if (isCurrent) setState({ status: 'error', error })
      },
    )

    return () => {
      isCurrent = false
    }
  }, [read, organizationId, requestCount])

  const refetch = useCallback(() => setRequestCount((count) => count + 1), [])
  const setData = useCallback((data: T) => setState({ status: 'success', data }), [])

  return { ...state, refetch, setData }
}
