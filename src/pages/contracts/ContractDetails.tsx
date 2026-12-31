import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { isContractOpenForWalletCredit } from '~/components/catalogWallets/isContractOpenForWalletCredit'
import { useCopyContractExternalId } from '~/components/contracts/useCopyContractExternalId'
import {
  PUBLISH_CONTRACT_ACTION_LABEL_KEY,
  usePublishContract,
} from '~/components/contracts/usePublishContract'
import {
  getContractTerminationCopy,
  useTerminateContractDialog,
} from '~/components/contracts/useTerminateContractDialog'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { contractStatusMapping } from '~/core/constants/statusContractMapping'
import { ContractDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { CONTRACT_DETAILS_ROUTE, CONTRACT_DETAILS_TAB_ROUTE, CONTRACTS_ROUTE } from '~/core/router'
import {
  ContractForContractDrawerFragmentDoc,
  ContractStatusEnum,
  LagoApiError,
  useGetContractForDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useContractPermissionsActions } from '~/hooks/useContractPermissionsActions'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'
import { usePermissions } from '~/hooks/usePermissions'

import { ContractActivityLogs } from './details/ContractActivityLogs'
import { isContractAlertsReadOnly } from './details/ContractAlertsSection'
import { ContractDetailsOverview } from './details/ContractDetailsOverview'
import { ContractUsageSection } from './details/ContractUsageSection'

gql`
  fragment ContractForContractDetails on Contract {
    id
    externalId
    name
    status
    terminatedAt
    appliedRateCardsCount
    currency
    plan {
      id
      name
    }
    customer {
      id
      applicableTimezone
    }
    ...ContractForContractDrawer
  }

  query getContractForDetails($id: ID!) {
    contract(id: $id) {
      ...ContractForContractDetails
    }
  }

  ${ContractForContractDrawerFragmentDoc}
`

export const CONTRACT_DETAILS_ACTIONS_TEST_ID = 'contract-details-actions'
export const CONTRACT_DETAILS_COPY_ID_TEST_ID = 'contract-details-copy-external-id'
export const CONTRACT_DETAILS_PUBLISH_TEST_ID = 'contract-details-publish'
export const CONTRACT_DETAILS_TERMINATE_TEST_ID = 'contract-details-terminate'
export const CONTRACT_DETAILS_CANCEL_TEST_ID = 'contract-details-cancel'

const ContractDetails = (): JSX.Element => {
  const { id = '' } = useParams()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()
  const { canTerminateContract, canEditContract } = useContractPermissionsActions()
  const { copyContractExternalId, copyContractExternalIdLabel } = useCopyContractExternalId()
  const { openTerminateContractDialog } = useTerminateContractDialog()
  const { publishContract } = usePublishContract()

  const { data, loading, error } = useGetContractForDetailsQuery({
    variables: { id },
    skip: !id,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  useNotFoundRedirect({
    error,
    loading,
    notFound: !!data && !data.contract,
    redirectTo: CONTRACTS_ROUTE,
    translateKey: 'text_1789723302114t5f7dka9914',
  })

  const contract = data?.contract
  const baseDetailsPath = generatePath(CONTRACT_DETAILS_ROUTE, { id })
  const buildTabLink = (tab: ContractDetailsTabsOptionsEnum): string =>
    generatePath(CONTRACT_DETAILS_TAB_ROUTE, { id, tab })
  const overviewLink = buildTabLink(ContractDetailsTabsOptionsEnum.overview)
  const terminationCopy = contract ? getContractTerminationCopy(contract.status) : null

  const actions: MainHeaderAction[] = [
    {
      type: 'dropdown',
      label: translate('text_626162c62f790600f850b6fe'),
      dataTest: CONTRACT_DETAILS_ACTIONS_TEST_ID,
      items: contract
        ? [
            {
              label: copyContractExternalIdLabel,
              dataTest: CONTRACT_DETAILS_COPY_ID_TEST_ID,
              onClick: (closePopper) => {
                copyContractExternalId(contract.externalId)
                closePopper()
              },
            },
            ...(contract.status === ContractStatusEnum.Draft && canEditContract(contract.status)
              ? [
                  {
                    label: translate(PUBLISH_CONTRACT_ACTION_LABEL_KEY),
                    dataTest: CONTRACT_DETAILS_PUBLISH_TEST_ID,
                    onClick: async (closePopper: () => void) => {
                      await publishContract(contract.id)
                      closePopper()
                    },
                  },
                ]
              : []),
            ...(terminationCopy && canTerminateContract(contract.status)
              ? [
                  {
                    label: translate(terminationCopy.actionText),
                    dataTest: [ContractStatusEnum.Pending, ContractStatusEnum.Draft].includes(
                      contract.status,
                    )
                      ? CONTRACT_DETAILS_CANCEL_TEST_ID
                      : CONTRACT_DETAILS_TERMINATE_TEST_ID,
                    onClick: (closePopper: () => void) => {
                      closePopper()
                      openTerminateContractDialog(contract)
                    },
                  },
                ]
              : []),
          ]
        : [],
    },
  ]

  const activeTabContent = useMainHeaderTabContent()
  const status = contractStatusMapping(contract?.status)

  return (
    <>
      <MainHeader.Configure
        snapshotKey={`${contract?.externalId}|${contract?.name}|${contract?.plan?.name}|${contract?.status}|${contract?.appliedRateCardsCount}|${contract?.endedAt}|${contract?.terminatedAt}`}
        breadcrumb={[
          { label: translate('text_17894894166553ysarr965xr'), path: CONTRACTS_ROUTE },
          { label: translate('text_17891318128636r6g9igqqeq') },
        ]}
        entity={{
          viewName: contract?.name || contract?.plan?.name || '',
          viewNameLoading: loading,
          metadata: contract?.externalId ? (
            <TypographyWithCopy variant="body">{contract.externalId}</TypographyWithCopy>
          ) : undefined,
          metadataLoading: loading,
          badges: contract ? [status] : undefined,
        }}
        actions={{ items: actions, loading }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: overviewLink,
            match: [baseDetailsPath, overviewLink, `${overviewLink}/:section`],
            content: (
              <DetailsPage.Container className="pb-0 pt-6">
                <ContractDetailsOverview
                  currency={contract?.currency}
                  rateCardsCount={contract?.appliedRateCardsCount}
                  isRateCardsLocked={
                    contract?.status !== ContractStatusEnum.Pending &&
                    contract?.status !== ContractStatusEnum.Draft
                  }
                  isAlertsReadOnly={isContractAlertsReadOnly(contract?.status)}
                  isWalletTopUpOpen={isContractOpenForWalletCredit(contract)}
                  loading={loading}
                />
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1725983967306cf8dwr2r4u2'),
            link: buildTabLink(ContractDetailsTabsOptionsEnum.usage),
            content: (
              <DetailsPage.Container className="pb-0 pt-6">
                {contract?.id ? (
                  <ContractUsageSection
                    contractId={contract.id}
                    currency={contract.currency}
                    customerTimezone={contract.customer.applicableTimezone}
                  />
                ) : (
                  <DetailsPage.Skeleton />
                )}
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: buildTabLink(ContractDetailsTabsOptionsEnum.activityLogs),
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-6">
                <ContractActivityLogs contractId={id} />
              </DetailsPage.Container>
            ),
            hidden: !isPremium || !hasPermissions(['auditLogsView']),
          },
        ]}
      />

      {activeTabContent}
    </>
  )
}

export default ContractDetails
