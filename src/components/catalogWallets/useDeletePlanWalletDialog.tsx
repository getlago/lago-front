import { gql, useApolloClient } from '@apollo/client'

import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  GetPlanWalletsForWalletsSectionDocument,
  useDestroyPlanWalletMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

gql`
  mutation destroyPlanWallet($input: DestroyPlanWalletInput!) {
    destroyPlanWallet(input: $input) {
      id
    }
  }
`

export const useDeletePlanWalletDialog = (): {
  openDeletePlanWalletDialog: (id: string, onDeleted?: () => void) => void
} => {
  const centralizedDialog = useCentralizedDialog()
  const client = useApolloClient()
  const { translate } = useInternationalization()

  const [destroyPlanWallet] = useDestroyPlanWalletMutation({
    refetchQueries: ['getPlanWalletsCountForOverviewNav'],
  })

  const openDeletePlanWalletDialog = (id: string, onDeleted?: () => void): void => {
    void centralizedDialog.open({
      title: translate('text_1797929926974pww1i8wz234'),
      description: translate('text_1797929926974c9oac9za2an'),
      colorVariant: 'danger',
      cancelOrCloseText: 'cancel',
      closeOnError: false,
      onError: () => {
        addToast({ severity: 'danger', translateKey: 'text_622f7a3dc32ce100c46a5154' })
      },
      actionText: translate('text_1797929926972cxvf9rsr1s7'),
      onAction: async () => {
        const result = await destroyPlanWallet({ variables: { input: { id } } })
        const deletedId = result.data?.destroyPlanWallet?.id

        if (!deletedId) return

        evictFromCache(client, {
          id: deletedId,
          __typename: 'PlanWallet',
          listFieldName: 'planWallets',
          listQueryDocument: GetPlanWalletsForWalletsSectionDocument,
        })

        addToast({ severity: 'success', translateKey: 'text_1797929926974i6p5s7wrpmm' })
        onDeleted?.()
      },
    })
  }

  return { openDeletePlanWalletDialog }
}
