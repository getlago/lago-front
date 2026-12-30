import { gql, useApolloClient } from '@apollo/client'

import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  GetContractAlertsForAlertsSectionDocument,
  GetContractWalletAlertsForSectionDocument,
  GetPlanWalletAlertsForSectionDocument,
  useDestroyContractAlertMutation,
  useDestroyContractWalletAlertMutation,
  useDestroyPlanWalletAlertMutation,
  useDestroySubscriptionAlertMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

gql`
  mutation destroySubscriptionAlert($input: DestroySubscriptionAlertInput!) {
    destroySubscriptionAlert(input: $input) {
      id
    }
  }

  mutation destroyContractAlert($input: DestroyContractAlertInput!) {
    destroyContractAlert(input: $input) {
      id
    }
  }

  mutation destroyPlanWalletAlert($input: DestroyPlanWalletAlertInput!) {
    destroyPlanWalletAlert(input: $input) {
      id
    }
  }

  mutation destroyContractWalletAlert($input: DestroyContractWalletAlertInput!) {
    destroyContractWalletAlert(input: $input) {
      id
    }
  }
`

type AlertKind = 'subscription' | 'contract' | 'planWallet' | 'contractWallet'

type DialogCopy = {
  titleKey: string
  descriptionKey: string
  actionKey: string
  cancelOrCloseText: 'cancel' | 'close'
}

const DIALOG_COPY: Record<AlertKind, DialogCopy> = {
  subscription: {
    titleKey: 'text_1746611635509m6xkucwbclx',
    descriptionKey: 'text_1746611635509rkns7krj9zq',
    actionKey: 'text_6271200984178801ba8bdf0c',
    cancelOrCloseText: 'close',
  },
  contract: {
    titleKey: 'text_1746611635509m6xkucwbclx',
    descriptionKey: 'text_17957029944428x4cu34cga9',
    actionKey: 'text_17465469243924wwxl5pgoxi',
    cancelOrCloseText: 'cancel',
  },
  planWallet: {
    titleKey: 'text_17986397799091n5nz8avm17',
    descriptionKey: 'text_17986397799097f5kfdkm36y',
    actionKey: 'text_17465469243924wwxl5pgoxi',
    cancelOrCloseText: 'cancel',
  },
  contractWallet: {
    titleKey: 'text_17986397799094awo5sjih8n',
    descriptionKey: 'text_17986397799091kadn9ry45b',
    actionKey: 'text_17465469243924wwxl5pgoxi',
    cancelOrCloseText: 'cancel',
  },
}

type OpenDeleteAlertDialogArgs = {
  alertKind: AlertKind
  id: string
  onDeleted?: () => void
}

type UseDeleteAlertDialogReturn = {
  openDeleteAlertDialog: (args: OpenDeleteAlertDialogArgs) => void
}

export const useDeleteAlertDialog = (): UseDeleteAlertDialogReturn => {
  const centralizedDialog = useCentralizedDialog()
  const client = useApolloClient()
  const { translate } = useInternationalization()

  const [destroySubscriptionAlert] = useDestroySubscriptionAlertMutation({
    refetchQueries: ['getAlertsOfSubscription'],
  })
  const [destroyContractAlert] = useDestroyContractAlertMutation({
    refetchQueries: ['getContractAlertsCountForOverviewNav'],
  })

  const [destroyPlanWalletAlert] = useDestroyPlanWalletAlertMutation({
    refetchQueries: ['getPlanWalletAlertsCountForNav'],
  })
  const [destroyContractWalletAlert] = useDestroyContractWalletAlertMutation({
    refetchQueries: ['getContractWalletAlertsCountForNav'],
  })

  const destroyAlert = async ({ alertKind, id }: OpenDeleteAlertDialogArgs): Promise<boolean> => {
    if (alertKind === 'contract') {
      const result = await destroyContractAlert({ variables: { input: { id } } })
      const deletedId = result.data?.destroyContractAlert?.id

      if (!deletedId) return false

      evictFromCache(client, {
        id: deletedId,
        __typename: 'ContractAlert',
        listFieldName: 'contractAlerts',
        listQueryDocument: GetContractAlertsForAlertsSectionDocument,
      })

      return true
    }

    if (alertKind === 'planWallet') {
      const result = await destroyPlanWalletAlert({ variables: { input: { id } } })
      const deletedId = result.data?.destroyPlanWalletAlert?.id

      if (!deletedId) return false

      evictFromCache(client, {
        id: deletedId,
        __typename: 'WalletAlert',
        listFieldName: 'planWalletAlerts',
        listQueryDocument: GetPlanWalletAlertsForSectionDocument,
      })

      return true
    }

    if (alertKind === 'contractWallet') {
      const result = await destroyContractWalletAlert({ variables: { input: { id } } })
      const deletedId = result.data?.destroyContractWalletAlert?.id

      if (!deletedId) return false

      evictFromCache(client, {
        id: deletedId,
        __typename: 'WalletAlert',
        listFieldName: 'contractWalletAlerts',
        listQueryDocument: GetContractWalletAlertsForSectionDocument,
      })

      return true
    }

    const result = await destroySubscriptionAlert({ variables: { input: { id } } })

    return !!result.data?.destroySubscriptionAlert?.id
  }

  const openDeleteAlertDialog = (args: OpenDeleteAlertDialogArgs): void => {
    const { titleKey, descriptionKey, actionKey, cancelOrCloseText } = DIALOG_COPY[args.alertKind]

    centralizedDialog.open({
      title: translate(titleKey),
      description: translate(descriptionKey),
      colorVariant: 'danger',
      cancelOrCloseText,
      closeOnError: false,
      onError: () => {
        addToast({
          severity: 'danger',
          translateKey: 'text_622f7a3dc32ce100c46a5154',
        })
      },
      actionText: translate(actionKey),
      onAction: async () => {
        const isDeleted = await destroyAlert(args)

        if (isDeleted) {
          addToast({
            message: translate('text_1746611635508k9cmy2th6r1'),
            severity: 'success',
          })
          args.onDeleted?.()
        }
      },
    })
  }

  return { openDeleteAlertDialog }
}
