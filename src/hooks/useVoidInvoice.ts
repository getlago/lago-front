import { FetchResult, MutationHookOptions } from '@apollo/client'

import { onNetworkError } from '~/core/apolloClient'
import {
  useVoidInvoiceMutation,
  VoidInvoiceInput,
  VoidInvoiceMutation,
  VoidInvoiceMutationVariables,
} from '~/generated/graphql'

type UseVoidInvoiceReturn = {
  voidInvoice: (input: VoidInvoiceInput) => Promise<FetchResult<VoidInvoiceMutation> | undefined>
  loading: boolean
}

export const useVoidInvoice = (
  options?: MutationHookOptions<VoidInvoiceMutation, VoidInvoiceMutationVariables>,
): UseVoidInvoiceReturn => {
  const [voidInvoiceMutation, { loading }] = useVoidInvoiceMutation(options)

  const voidInvoice = async (
    input: VoidInvoiceInput,
  ): Promise<FetchResult<VoidInvoiceMutation> | undefined> => {
    try {
      return await voidInvoiceMutation({ variables: { input } })
    } catch (error) {
      if (error instanceof Error) onNetworkError(error)

      return undefined
    }
  }

  return { voidInvoice, loading }
}
