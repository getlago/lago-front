import { gql, useApolloClient } from '@apollo/client'

import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DeleteFonoaIntegrationDialogFragment,
  GetFonoaIntegrationsListDocument,
  useDestroyFonoaIntegrationMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

gql`
  fragment DeleteFonoaIntegrationDialog on FonoaIntegration {
    id
    name
  }

  mutation destroyFonoaIntegration($input: DestroyIntegrationInput!) {
    destroyIntegration(input: $input) {
      id
    }
  }
`

type OpenDeleteFonoaIntegrationDialogData = {
  provider: DeleteFonoaIntegrationDialogFragment
  callback?: () => void
}

export const useDestroyFonoaIntegration = () => {
  const { translate } = useInternationalization()
  const client = useApolloClient()
  const [destroyFonoaIntegration] = useDestroyFonoaIntegrationMutation()

  const destroyIntegration = async (id: string, callback?: () => void) => {
    const res = await destroyFonoaIntegration({ variables: { input: { id } } })
    const destroyedId = res.data?.destroyIntegration?.id

    if (!destroyedId) return

    evictFromCache(client, {
      id: destroyedId,
      __typename: 'FonoaIntegration',
      listFieldName: 'integrations',
      listQueryDocument: GetFonoaIntegrationsListDocument,
    })

    callback?.()

    addToast({
      message: translate('text_17978894606152ny8cyxbl9v'),
      severity: 'success',
    })
  }

  return { destroyIntegration }
}

export const useDeleteFonoaIntegrationDialog = () => {
  const centralizedDialog = useCentralizedDialog()
  const { translate } = useInternationalization()
  const { destroyIntegration } = useDestroyFonoaIntegration()

  const openDeleteFonoaIntegrationDialog = ({
    provider,
    callback,
  }: OpenDeleteFonoaIntegrationDialogData) => {
    void centralizedDialog.open({
      title: translate('text_658461066530343fe1808cd7', { name: provider.name }),
      description: translate('text_1797889460615ikvsm7obqqu'),
      actionText: translate('text_645d071272418a14c1c76a81'),
      colorVariant: 'danger',
      closeOnError: false,
      onError: onNetworkError,
      onAction: async () => {
        await destroyIntegration(provider.id, callback)
      },
    })
  }

  return { openDeleteFonoaIntegrationDialog }
}
