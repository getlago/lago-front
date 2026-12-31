import { gql, useApolloClient } from '@apollo/client'

import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  GetContractWalletCreditAllocationsForSectionDocument,
  GetPlanWalletCreditAllocationsForSectionDocument,
  useDestroyContractWalletCreditAllocationMutation,
  useDestroyPlanWalletCreditAllocationMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { CreditAllocationWallet } from './types'

gql`
  mutation destroyPlanWalletCreditAllocation($input: DestroyPlanWalletCreditAllocationInput!) {
    destroyPlanWalletCreditAllocation(input: $input) {
      id
    }
  }

  mutation destroyContractWalletCreditAllocation(
    $input: DestroyContractWalletCreditAllocationInput!
  ) {
    destroyContractWalletCreditAllocation(input: $input) {
      id
    }
  }
`

const OWNER_CONFIG = {
  plan: {
    titleKey: 'text_1798547015983djlg4fgnzse',
    descriptionKey: 'text_179854701598364n9ajx4w9t',
    listFieldName: 'planWalletCreditAllocations',
    listQueryDocument: GetPlanWalletCreditAllocationsForSectionDocument,
  },
  contract: {
    titleKey: 'text_1798547015983n2zj8kkrpi4',
    descriptionKey: 'text_1798547015983bc50st26xf2',
    listFieldName: 'contractWalletCreditAllocations',
    listQueryDocument: GetContractWalletCreditAllocationsForSectionDocument,
  },
}

type OpenDeleteCreditAllocationDialogArgs = {
  owner: CreditAllocationWallet['owner']
  id: string
  onDeleted?: () => void
}

export const useDeleteCreditAllocationDialog = (): {
  openDeleteCreditAllocationDialog: (args: OpenDeleteCreditAllocationDialogArgs) => void
} => {
  const centralizedDialog = useCentralizedDialog()
  const client = useApolloClient()
  const { translate } = useInternationalization()

  const [destroyPlanWalletCreditAllocation] = useDestroyPlanWalletCreditAllocationMutation({
    refetchQueries: ['getPlanWalletCreditAllocationsCountForNav'],
  })
  const [destroyContractWalletCreditAllocation] = useDestroyContractWalletCreditAllocationMutation({
    refetchQueries: ['getContractWalletCreditAllocationsCountForNav'],
  })

  const destroyCreditAllocation = async (
    owner: CreditAllocationWallet['owner'],
    id: string,
  ): Promise<string | undefined> => {
    const variables = { input: { id } }

    if (owner === 'contract') {
      const { data } = await destroyContractWalletCreditAllocation({ variables })

      return data?.destroyContractWalletCreditAllocation?.id
    }

    const { data } = await destroyPlanWalletCreditAllocation({ variables })

    return data?.destroyPlanWalletCreditAllocation?.id
  }

  const openDeleteCreditAllocationDialog = ({
    owner,
    id,
    onDeleted,
  }: OpenDeleteCreditAllocationDialogArgs): void => {
    const { titleKey, descriptionKey, listFieldName, listQueryDocument } = OWNER_CONFIG[owner]

    void centralizedDialog.open({
      title: translate(titleKey),
      description: translate(descriptionKey),
      colorVariant: 'danger',
      cancelOrCloseText: 'cancel',
      closeOnError: false,
      onError: () => {
        addToast({ severity: 'danger', translateKey: 'text_622f7a3dc32ce100c46a5154' })
      },
      actionText: translate('text_1798547015981wp1t7e0z28j'),
      onAction: async () => {
        const deletedId = await destroyCreditAllocation(owner, id)

        if (!deletedId) return

        evictFromCache(client, {
          id: deletedId,
          __typename: 'WalletCreditAllocation',
          listFieldName,
          listQueryDocument,
        })

        addToast({ severity: 'success', translateKey: 'text_179854701598116hwt4jagmx' })
        onDeleted?.()
      },
    })
  }

  return { openDeleteCreditAllocationDialog }
}
