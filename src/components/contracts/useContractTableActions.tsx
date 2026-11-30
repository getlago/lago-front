import { ActionItem } from '~/components/designSystem/Table/types'
import { ContractForContractDrawerFragment, ContractStatusEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useContractPermissionsActions } from '~/hooks/useContractPermissionsActions'

import { useCopyContractExternalId } from './useCopyContractExternalId'
import {
  getContractTerminationCopy,
  useTerminateContractDialog,
} from './useTerminateContractDialog'

export const CONTRACT_TABLE_TERMINATE_TEST_ID = 'terminate-contract'
export const CONTRACT_TABLE_CANCEL_TEST_ID = 'cancel-contract'
export const CONTRACT_TABLE_COPY_EXTERNAL_ID_TEST_ID = 'copy-contract-external-id'

export const useContractTableActions = () => {
  const { translate } = useInternationalization()
  const { canTerminateContract } = useContractPermissionsActions()
  const { copyContractExternalId, copyContractExternalIdLabel } = useCopyContractExternalId()
  const { openTerminateContractDialog } = useTerminateContractDialog()

  const getContractTableActions = <T extends ContractForContractDrawerFragment>(
    contract: T,
  ): ActionItem<T>[] => {
    const actions: ActionItem<T>[] = [
      {
        startIcon: 'duplicate',
        title: copyContractExternalIdLabel,
        dataTest: CONTRACT_TABLE_COPY_EXTERNAL_ID_TEST_ID,
        onAction: () => copyContractExternalId(contract.externalId),
      },
    ]

    const terminationCopy = getContractTerminationCopy(contract.status)

    if (terminationCopy && canTerminateContract(contract.status)) {
      actions.push({
        startIcon: 'stop',
        title: translate(terminationCopy.actionText),
        dataTest: [ContractStatusEnum.Pending, ContractStatusEnum.Draft].includes(contract.status)
          ? CONTRACT_TABLE_CANCEL_TEST_ID
          : CONTRACT_TABLE_TERMINATE_TEST_ID,
        onAction: () => openTerminateContractDialog(contract),
      })
    }

    return actions
  }

  return {
    getContractTableActions,
    contractTableActionsTooltip: translate('text_637f813d31381b1ed90ab326'),
  }
}
