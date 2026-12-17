import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { useAddQuickbooksDialog } from '~/components/settings/integrations/AddQuickbooksDialog'
import { useDeleteQuickbooksIntegrationDialog } from '~/components/settings/integrations/DeleteQuickbooksIntegrationDialog'
import QuickbooksIntegrationItemsList from '~/components/settings/integrations/QuickbooksIntegrationItemsList'
import QuickbooksIntegrationSettings from '~/components/settings/integrations/QuickbooksIntegrationSettings'
import { useNangoConnect } from '~/components/settings/integrations/useNangoConnect'
import {
  QUICKBOOKS_CONNECTION_COUNT_LIMIT,
  useQuickbooksAfterDeleteRedirect,
} from '~/components/settings/integrations/useQuickbooksAfterDeleteRedirect'
import { notifyQuickbooksAuthError } from '~/components/settings/integrations/utils'
import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  INTEGRATIONS_ROUTE,
  QUICKBOOKS_INTEGRATION_DETAILS_ROUTE,
  QUICKBOOKS_INTEGRATION_ROUTE,
} from '~/core/router'
import {
  DeleteQuickbooksIntegrationDialogFragmentDoc,
  IntegrationTypeEnum,
  LagoApiError,
  QuickbooksForCreateDialogFragmentDoc,
  QuickbooksIntegrationItemsFragmentDoc,
  useGetQuickbooksIntegrationsDetailsQuery,
  useVerifyQuickbooksIntegrationConnectionMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import Quickbooks from '~/public/images/quickbooks.svg'

export enum QuickbooksIntegrationDetailsTabs {
  Settings = 'settings',
  Items = 'items',
}

gql`
  fragment QuickbooksIntegrationDetails on QuickbooksIntegration {
    id
    name
    connectionId
    sandbox
    ...DeleteQuickbooksIntegrationDialog
    ...QuickbooksForCreateDialog
    ...QuickbooksIntegrationItems
  }

  query getQuickbooksIntegrationsDetails(
    $id: ID!
    $limit: Int
    $integrationsType: [IntegrationTypeEnum!]
  ) {
    integration(id: $id) {
      ... on QuickbooksIntegration {
        id
        ...QuickbooksIntegrationDetails
      }
    }

    integrations(limit: $limit, types: $integrationsType) {
      collection {
        ... on QuickbooksIntegration {
          id
        }
      }
    }
  }

  mutation verifyQuickbooksIntegrationConnection(
    $input: VerifyQuickbooksIntegrationConnectionInput!
  ) {
    verifyQuickbooksIntegrationConnection(input: $input) {
      id
    }
  }

  ${DeleteQuickbooksIntegrationDialogFragmentDoc}
  ${QuickbooksForCreateDialogFragmentDoc}
  ${QuickbooksIntegrationItemsFragmentDoc}
`

const QuickbooksIntegrationDetails = () => {
  const { integrationId = '' } = useParams()
  const { openAddQuickbooksDialog } = useAddQuickbooksDialog()
  const { openDeleteQuickbooksIntegrationDialog } = useDeleteQuickbooksIntegrationDialog()
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])
  const { data, loading } = useGetQuickbooksIntegrationsDetailsQuery({
    variables: {
      id: integrationId,
      limit: QUICKBOOKS_CONNECTION_COUNT_LIMIT,
      integrationsType: [IntegrationTypeEnum.Quickbooks],
    },
    skip: !integrationId,
  })
  const quickbooksIntegration =
    data?.integration?.__typename === 'QuickbooksIntegration' ? data.integration : undefined
  const isFirstLoad = loading && !data
  const activeTabContent = useMainHeaderTabContent()
  const { reconnect } = useNangoConnect()
  const [verifyConnection] = useVerifyQuickbooksIntegrationConnectionMutation({
    context: { silentErrorCodes: [LagoApiError.RealmIdChanged] },
  })
  const deleteDialogCallback = useQuickbooksAfterDeleteRedirect(
    data?.integrations?.collection.length ?? 0,
  )

  const openDeleteDialog = () => {
    openDeleteQuickbooksIntegrationDialog({
      provider: quickbooksIntegration ?? null,
      callback: deleteDialogCallback,
    })
  }

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify(quickbooksIntegration)}
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
          {
            label: translate('text_179543424168937zditnx1d9'),
            path: generatePath(QUICKBOOKS_INTEGRATION_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
        ]}
        entity={{
          viewName: quickbooksIntegration?.name || '',
          viewNameLoading: isFirstLoad,
          metadata: translate('text_1795434241689stydxtzzm1w'),
          metadataLoading: isFirstLoad,
          badges: [{ type: 'default', label: translate('text_62b1edddbf5f461ab971270d') }],
          icon: <Quickbooks />,
        }}
        actions={{
          items: [
            {
              type: 'dropdown',
              label: translate('text_626162c62f790600f850b6fe'),
              items: [
                {
                  label: translate('text_65845f35d7d69c3ab4793dac'),
                  hidden: !canEditIntegration,
                  onClick: (closePopper) => {
                    openAddQuickbooksDialog({
                      provider: quickbooksIntegration,
                      deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
                {
                  label: translate('text_62b31e1f6a5b8b1b745ece41'),
                  hidden: !canEditIntegration,
                  onClick: async (closePopper) => {
                    if (!quickbooksIntegration) return closePopper()

                    try {
                      await reconnect({ integrationId: quickbooksIntegration.id })
                    } catch (error) {
                      notifyQuickbooksAuthError(error)

                      return closePopper()
                    }

                    const { data: verifyData, errors } = await verifyConnection({
                      variables: { input: { id: quickbooksIntegration.id } },
                    })

                    if (verifyData?.verifyQuickbooksIntegrationConnection?.id) {
                      addToast({
                        message: translate('text_174677760992972pm9p2l5on'),
                        severity: 'success',
                      })
                    } else if (hasDefinedGQLError('RealmIdChanged', errors)) {
                      addToast({
                        message: translate('text_1795532229868ts0tccvyxrb'),
                        severity: 'danger',
                      })
                    }

                    closePopper()
                  },
                },
                {
                  label: translate('text_65845f35d7d69c3ab4793dad'),
                  hidden: !canDeleteIntegration,
                  onClick: (closePopper) => {
                    openDeleteDialog()
                    closePopper()
                  },
                },
              ],
            },
          ],
          loading: isFirstLoad,
        }}
        tabs={[
          {
            title: translate('text_62728ff857d47b013204c726'),
            link: generatePath(QUICKBOOKS_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: QuickbooksIntegrationDetailsTabs.Settings,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <QuickbooksIntegrationSettings />,
          },
          {
            title: translate('text_1761319649394ft46yvka31r'),
            link: generatePath(QUICKBOOKS_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: QuickbooksIntegrationDetailsTabs.Items,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <QuickbooksIntegrationItemsList integrationId={integrationId} />,
          },
        ]}
      />

      <>{activeTabContent}</>
    </>
  )
}

export default QuickbooksIntegrationDetails
