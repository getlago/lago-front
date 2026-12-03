import { gql } from '@apollo/client'

import { addToast } from '~/core/apolloClient'
import { LagoGQLError } from '~/core/apolloClient/errorUtils'
import { LagoApiError, usePublishContractMutation } from '~/generated/graphql'

gql`
  mutation publishContract($input: PublishContractInput!) {
    publishContract(input: $input) {
      id
      status
    }
  }
`

export const PUBLISH_CONTRACT_ACTION_LABEL_KEY = 'text_1796063666123s6sq49hxtch'
export const PUBLISH_CONTRACT_SUCCESS_KEY = 'text_1796063666123snp9k2a570c'
export const PUBLISH_CONTRACT_ERROR_KEY = 'text_1796063666123z4wkehc3ly8'

type UsePublishContract = () => {
  publishContract: (id: string) => Promise<void>
}

export const usePublishContract: UsePublishContract = () => {
  const [publishContractMutation] = usePublishContractMutation({
    context: { silentErrorCodes: [LagoApiError.UnprocessableEntity] },
    refetchQueries: ['getContractsList', 'getCustomerContractsList'],
  })

  const publishContract = async (id: string): Promise<void> => {
    try {
      const result = await publishContractMutation({ variables: { input: { id } } })

      if (result.errors?.length) {
        // A non-UnprocessableEntity error already gets its toast from the global
        // error link; only the silenced code needs one raised here.
        const isSilencedValidationError =
          (result.errors[0]?.extensions as LagoGQLError['extensions'] | undefined)?.code ===
          LagoApiError.UnprocessableEntity

        if (!isSilencedValidationError) {
          return
        }

        throw new Error('Publish contract mutation returned a validation error')
      }

      // `silentErrorCodes` swallows the rejection, so without this the failed publish
      // would look like a no-op.
      if (!result.data?.publishContract) {
        throw new Error('Publish contract mutation returned no contract')
      }

      addToast({
        severity: 'success',
        translateKey: PUBLISH_CONTRACT_SUCCESS_KEY,
      })
    } catch {
      addToast({
        severity: 'danger',
        translateKey: PUBLISH_CONTRACT_ERROR_KEY,
      })
    }
  }

  return { publishContract }
}
