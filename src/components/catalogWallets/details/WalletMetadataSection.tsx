import { gql } from '@apollo/client'

import {
  METADATA_SAVE_SILENT_ERROR_CODES,
  MetadataPair,
  MetadataSaveResult,
  MetadataSection,
} from '~/components/metadata/MetadataSection'
import { ItemMetadataFormValues } from '~/components/metadata/useItemMetadataDrawer'
import {
  useGetContractWalletMetadataForEditionLazyQuery,
  useGetPlanWalletMetadataForEditionLazyQuery,
  useUpdateContractWalletMetadataMutation,
  useUpdatePlanWalletMetadataMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { WalletOwner } from './types'
import { WALLET_DETAILS_CONFIG } from './walletDetailsConfig'

gql`
  fragment PlanWalletMetadataForSection on PlanWallet {
    id
    metadata {
      key
      value
    }
  }

  fragment ContractWalletMetadataForSection on ContractWallet {
    id
    metadata {
      key
      value
    }
  }

  query getPlanWalletMetadataForEdition($id: ID!) {
    planWallet(id: $id) {
      id
      ...PlanWalletMetadataForSection
    }
  }

  query getContractWalletMetadataForEdition($id: ID!) {
    contractWallet(id: $id) {
      id
      ...ContractWalletMetadataForSection
    }
  }

  mutation updatePlanWalletMetadata($input: UpdatePlanWalletInput!) {
    updatePlanWallet(input: $input) {
      id
      ...PlanWalletMetadataForSection
    }
  }

  mutation updateContractWalletMetadata($input: UpdateContractWalletInput!) {
    updateContractWallet(input: $input) {
      id
      ...ContractWalletMetadataForSection
    }
  }
`

export const WALLET_METADATA_ACTION_TEST_ID = 'wallet-metadata-action'

const WALLET_METADATA_NAME = 'wallet-metadata'
const WALLET_METADATA_SUCCESS_TOAST_KEY = 'text_17980240029572hmvuf5r85y'

type WalletMetadataSectionProps = {
  owner: WalletOwner
  walletId: string
  metadata: MetadataPair[] | undefined
  canEdit: boolean
}

const toMetadataInput = (
  values: ItemMetadataFormValues,
): ItemMetadataFormValues['metadata'] | null => (values.metadata.length ? values.metadata : null)

export const WalletMetadataSection = ({
  owner,
  walletId,
  metadata,
  canEdit,
}: WalletMetadataSectionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { metadataCopyKeys } = WALLET_DETAILS_CONFIG[owner]

  const [readPlanWalletMetadata] = useGetPlanWalletMetadataForEditionLazyQuery({
    fetchPolicy: 'network-only',
    context: { silentError: true },
  })
  const [readContractWalletMetadata] = useGetContractWalletMetadataForEditionLazyQuery({
    fetchPolicy: 'network-only',
    context: { silentError: true },
  })
  const [updatePlanWalletMetadata] = useUpdatePlanWalletMetadataMutation({
    errorPolicy: 'all',
    context: { silentErrorCodes: METADATA_SAVE_SILENT_ERROR_CODES },
  })
  const [updateContractWalletMetadata] = useUpdateContractWalletMetadataMutation({
    errorPolicy: 'all',
    context: { silentErrorCodes: METADATA_SAVE_SILENT_ERROR_CODES },
  })

  const readFresh = async (): Promise<MetadataPair[]> => {
    if (owner === 'plan') {
      const result = await readPlanWalletMetadata({ variables: { id: walletId } })
      const wallet = result.data?.planWallet

      if (result.error || !wallet) throw result.error ?? new Error('Plan wallet not found')

      return wallet.metadata ?? []
    }

    const result = await readContractWalletMetadata({ variables: { id: walletId } })
    const wallet = result.data?.contractWallet

    if (result.error || !wallet) throw result.error ?? new Error('Contract wallet not found')

    return wallet.metadata ?? []
  }

  const save = async (values: ItemMetadataFormValues): Promise<MetadataSaveResult> => {
    const input = { id: walletId, metadata: toMetadataInput(values) }

    if (owner === 'plan') {
      const { data, errors } = await updatePlanWalletMetadata({ variables: { input } })

      if (errors?.length || !data?.updatePlanWallet) return { isSaved: false, errors }

      return { isSaved: true }
    }

    const { data, errors } = await updateContractWalletMetadata({ variables: { input } })

    if (errors?.length || !data?.updateContractWallet) return { isSaved: false, errors }

    return { isSaved: true }
  }

  return (
    <MetadataSection
      name={WALLET_METADATA_NAME}
      actionTestId={WALLET_METADATA_ACTION_TEST_ID}
      itemId={walletId}
      metadata={metadata}
      canEdit={canEdit}
      readFresh={readFresh}
      save={save}
      subtitle={translate(metadataCopyKeys.subtitle)}
      emptyStateSubtitle={translate(metadataCopyKeys.emptyStateSubtitle)}
      successToast={translate(WALLET_METADATA_SUCCESS_TOAST_KEY)}
      drawerDescription={translate(metadataCopyKeys.drawerDescription)}
      drawerLayout="table"
    />
  )
}
