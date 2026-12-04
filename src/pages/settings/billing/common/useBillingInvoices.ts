import { useCallback, useEffect, useRef, useState } from 'react'

import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import {
  BillingAccountsErrorCode,
  getBillingAccountsErrorCode,
  getBillingInvoices,
} from './billingApi'
import { BillingInvoice } from './types'

type BillingInvoicesState =
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | {
      status: 'success'
      invoices: BillingInvoice[]
      nextCursor: string | null
      isLoadingMore: boolean
      loadMoreError: unknown
    }

export type BillingInvoicesResult = (
  | { status: 'loading' }
  | { status: 'error'; error: unknown }
  | {
      status: 'success'
      data: BillingInvoice[]
      hasMore: boolean
      isLoadingMore: boolean
      // null unless the last Load more failed
      loadMoreError: unknown
    }
) & {
  loadMore: () => void
  refetch: () => void
}

// `searchTerm` is sent trimmed, blank as none. A new term reloads from the first page, and an
// answer for an older term or cursor is dropped.
export const useBillingInvoices = (searchTerm = ''): BillingInvoicesResult => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const search = searchTerm.trim() || undefined
  const [state, setState] = useState<BillingInvoicesState>({ status: 'loading' })
  const [requestCount, setRequestCount] = useState(0)
  const generationRef = useRef(0)

  useEffect(() => {
    if (!organizationId) return

    generationRef.current += 1

    const generation = generationRef.current

    setState({ status: 'loading' })
    getBillingInvoices(organizationId, { searchTerm: search }).then(
      (page) => {
        if (generation !== generationRef.current) return

        setState({
          status: 'success',
          invoices: page.invoices,
          nextCursor: page.nextCursor,
          isLoadingMore: false,
          loadMoreError: null,
        })
      },
      (error: unknown) => {
        if (generation === generationRef.current) setState({ status: 'error', error })
      },
    )
  }, [organizationId, search, requestCount])

  const refetch = useCallback(() => setRequestCount((count) => count + 1), [])

  const loadMore = useCallback(() => {
    if (!organizationId || state.status !== 'success' || !state.nextCursor || state.isLoadingMore) {
      return
    }

    const generation = generationRef.current

    setState({ ...state, isLoadingMore: true, loadMoreError: null })
    getBillingInvoices(organizationId, { searchTerm: search, cursor: state.nextCursor }).then(
      (page) => {
        if (generation !== generationRef.current) return

        setState((current) => {
          if (current.status !== 'success') return current

          return {
            ...current,
            invoices: [...current.invoices, ...page.invoices],
            nextCursor: page.nextCursor,
            isLoadingMore: false,
          }
        })
      },
      (error: unknown) => {
        if (generation !== generationRef.current) return

        if (
          getBillingAccountsErrorCode(error) === BillingAccountsErrorCode.invalidPaginationCursor
        ) {
          refetch()

          return
        }

        setState((current) => {
          if (current.status !== 'success') return current

          return { ...current, isLoadingMore: false, loadMoreError: error }
        })
      },
    )
  }, [organizationId, refetch, search, state])

  if (state.status !== 'success') return { ...state, loadMore, refetch }

  return {
    status: 'success',
    data: state.invoices,
    hasMore: state.nextCursor !== null,
    isLoadingMore: state.isLoadingMore,
    loadMoreError: state.loadMoreError,
    loadMore,
    refetch,
  }
}
