import { gql, useApolloClient } from '@apollo/client'

import {
  CentralizedDialogProps,
  useCentralizedDialog,
} from '~/components/dialogs/CentralizedDialog'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DeleteWhopIntegrationDialogFragment,
  GetWhopIntegrationsListDocument,
  useDeleteWhopIntegrationMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

gql`
  fragment DeleteWhopIntegrationDialog on WhopProvider {
    id
    name
  }
  mutation deleteWhopIntegration($input: DestroyPaymentProviderInput!) {
    destroyPaymentProvider(input: $input) {
      id
    }
  }
`

type TDeleteWhopIntegrationDialogProps = {
  provider: DeleteWhopIntegrationDialogFragment | null
  callback?: () => void
}

type UseDeleteWhopIntegrationDialogReturn = {
  getDeleteWhopIntegrationDialogProps: (
    props: TDeleteWhopIntegrationDialogProps,
  ) => CentralizedDialogProps
  openDeleteWhopIntegrationDialog: (props: TDeleteWhopIntegrationDialogProps) => void
}

export const useDeleteWhopIntegrationDialog = (): UseDeleteWhopIntegrationDialogReturn => {
  const centralizedDialog = useCentralizedDialog()
  const { translate } = useInternationalization()
  const client = useApolloClient()

  const [deleteWhop] = useDeleteWhopIntegrationMutation()

  const getDeleteWhopIntegrationDialogProps = ({
    provider,
    callback,
  }: TDeleteWhopIntegrationDialogProps): CentralizedDialogProps => ({
    title: translate('text_1749799070145vfvz9sq757a', { name: provider?.name }),
    description: translate('text_1796937915768ryx57a389hz'),
    colorVariant: 'danger',
    actionText: translate('text_1749799070145czycjo9guoq'),
    closeOnError: false,
    onError: onNetworkError,
    onAction: async () => {
      if (!provider) return

      const result = await deleteWhop({
        variables: { input: { id: provider.id } },
      })

      const destroyedId = result.data?.destroyPaymentProvider?.id

      if (!destroyedId) return

      evictFromCache(client, {
        id: destroyedId,
        __typename: 'WhopProvider',
        listFieldName: 'paymentProviders',
        listQueryDocument: GetWhopIntegrationsListDocument,
      })

      callback?.()

      addToast({
        message: translate('text_17969379157685mqwpe2phvh'),
        severity: 'success',
      })
    },
  })

  const openDeleteWhopIntegrationDialog = (props: TDeleteWhopIntegrationDialogProps): void => {
    void centralizedDialog.open(getDeleteWhopIntegrationDialogProps(props))
  }

  return { getDeleteWhopIntegrationDialogProps, openDeleteWhopIntegrationDialog }
}
