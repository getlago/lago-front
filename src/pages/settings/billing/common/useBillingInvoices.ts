import { useCallback, useEffect, useRef, useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { getBillingInvoices, hasBillingAccountsValidationError } from './billingApi'
import { BillingInvoice } from './types'

type BillingInvoicesSettledState =
  | { status: 'error'; requestKey: string }
  | {
      status: 'success'
      requestKey: string
      invoices: BillingInvoice[]
      nextCursor: string | null
      isLoadingMore: boolean
    }

export type BillingInvoicesResult = (
  | { status: 'loading' }
  | { status: 'error' }
  | {
      status: 'success'
      data: BillingInvoice[]
      hasMore: boolean
      isLoadingMore: boolean
    }
) & {
  loadMore: () => void
  refetch: () => void
}

export const useBillingInvoices = (searchTerm = ''): BillingInvoicesResult => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const search = searchTerm.trim() || undefined
  const [requestCount, setRequestCount] = useState(0)
  const [settledState, setSettledState] = useState<BillingInvoicesSettledState | null>(null)
  const generationRef = useRef(0)
  const requestKey = JSON.stringify([organizationId, search, requestCount])
  const state = settledState?.requestKey === requestKey ? settledState : null

  useEffect(() => {
    if (!organizationId) return

    generationRef.current += 1

    const generation = generationRef.current

    getBillingInvoices(organizationId, { searchTerm: search }).then(
      (page) => {
        if (generation !== generationRef.current) return

        setSettledState({
          status: 'success',
          requestKey,
          invoices: page.invoices,
          nextCursor: page.meta.next_cursor,
          isLoadingMore: false,
        })
      },
      () => {
        if (generation === generationRef.current) setSettledState({ status: 'error', requestKey })
      },
    )
  }, [organizationId, search, requestKey])

  const refetch = useCallback(() => setRequestCount((count) => count + 1), [])

  const loadMore = useCallback(() => {
    if (
      !organizationId ||
      state?.status !== 'success' ||
      !state.nextCursor ||
      state.isLoadingMore
    ) {
      return
    }

    const generation = generationRef.current

    setSettledState({ ...state, isLoadingMore: true })
    getBillingInvoices(organizationId, { searchTerm: search, cursor: state.nextCursor }).then(
      (page) => {
        if (generation !== generationRef.current) return

        setSettledState((current) => {
          if (current?.status !== 'success') return current

          return {
            ...current,
            invoices: [...current.invoices, ...page.invoices],
            nextCursor: page.meta.next_cursor,
            isLoadingMore: false,
          }
        })
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return

        if (hasBillingAccountsValidationError(error, 'cursor', 'invalid_cursor')) {
          refetch()

          return
        }

        // Keep the invoices already shown: Load more stays available to try again.
        setSettledState((current) =>
          current?.status === 'success' ? { ...current, isLoadingMore: false } : current,
        )
        addToast({ severity: 'danger', translateKey: 'text_622f7a3dc32ce100c46a5154' })
      },
    )
  }, [organizationId, refetch, search, state])

  if (!state) return { status: 'loading', loadMore, refetch }
  if (state.status === 'error') return { status: 'error', loadMore, refetch }

  return {
    status: 'success',
    data: state.invoices,
    hasMore: state.nextCursor !== null,
    isLoadingMore: state.isLoadingMore,
    loadMore,
    refetch,
  }
}
