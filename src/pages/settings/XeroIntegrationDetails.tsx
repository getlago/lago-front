import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { useAddXeroDialog } from '~/components/settings/integrations/AddXeroDialog'
import { useDeleteXeroIntegrationDialog } from '~/components/settings/integrations/DeleteXeroIntegrationDialog'
import { useNangoConnect } from '~/components/settings/integrations/useNangoConnect'
import XeroIntegrationItemsList from '~/components/settings/integrations/XeroIntegrationItemsList'
import XeroIntegrationSettings from '~/components/settings/integrations/XeroIntegrationSettings'
import { addToast } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  INTEGRATIONS_ROUTE,
  useNavigate,
  XERO_INTEGRATION_DETAILS_ROUTE,
  XERO_INTEGRATION_ROUTE,
} from '~/core/router'
import {
  DeleteXeroIntegrationDialogFragmentDoc,
  IntegrationTypeEnum,
  useGetXeroIntegrationsDetailsQuery,
  XeroForCreateDialogDialogFragmentDoc,
  XeroIntegrationDetailsFragment,
  XeroIntegrationItemsFragmentDoc,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import Xero from '~/public/images/xero.svg'

const PROVIDER_CONNECTION_LIMIT = 2

export enum XeroIntegrationDetailsTabs {
  Settings = 'settings',
  Items = 'items',
}

gql`
  fragment XeroIntegrationDetails on XeroIntegration {
    id
    name
    ...DeleteXeroIntegrationDialog
    ...XeroForCreateDialogDialog
    ...XeroIntegrationItems
  }

  query getXeroIntegrationsDetails(
    $id: ID!
    $limit: Int
    $integrationsType: [IntegrationTypeEnum!]
  ) {
    integration(id: $id) {
      ... on XeroIntegration {
        id
        ...XeroIntegrationDetails
      }
    }

    integrations(limit: $limit, types: $integrationsType) {
      collection {
        ... on XeroIntegration {
          id
        }
      }
    }
  }

  ${DeleteXeroIntegrationDialogFragmentDoc}
  ${XeroForCreateDialogDialogFragmentDoc}
  ${XeroIntegrationItemsFragmentDoc}
`

const XeroIntegrationDetails = () => {
  const navigate = useNavigate()
  const { reconnect } = useNangoConnect()
  const { integrationId = '' } = useParams()
  const { openAddXeroDialog } = useAddXeroDialog()
  const { openDeleteXeroIntegrationDialog } = useDeleteXeroIntegrationDialog()
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const { data, loading } = useGetXeroIntegrationsDetailsQuery({
    variables: {
      id: integrationId as string,
      limit: PROVIDER_CONNECTION_LIMIT,
      integrationsType: [IntegrationTypeEnum.Xero],
    },
    skip: !integrationId,
  })
  const xeroIntegration = data?.integration as XeroIntegrationDetailsFragment
  const activeTabContent = useMainHeaderTabContent()
  const deleteDialogCallback = () => {
    if ((data?.integrations?.collection.length || 0) >= PROVIDER_CONNECTION_LIMIT) {
      navigate(
        generatePath(XERO_INTEGRATION_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Lago,
        }),
      )
    } else {
      navigate(
        generatePath(INTEGRATIONS_ROUTE, { integrationGroup: IntegrationsTabsOptionsEnum.Lago }),
      )
    }
  }
  const openDeleteDialog = () => {
    openDeleteXeroIntegrationDialog({
      provider: xeroIntegration,
      callback: deleteDialogCallback,
    })
  }

  return (
    <>
      <MainHeader.Configure
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
          {
            label: translate('text_6672ebb8b1b50be550eccaf8'),
            path: generatePath(XERO_INTEGRATION_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
        ]}
        entity={{
          viewName: xeroIntegration?.name || '',
          viewNameLoading: loading,
          metadata: `${translate('text_6672ebb8b1b50be550eccaf8')} • ${translate('text_661ff6e56ef7e1b7c542b245')}`,
          metadataLoading: loading,
          badges: [{ type: 'default', label: translate('text_62b1edddbf5f461ab971270d') }],
          icon: <Xero />,
        }}
        actions={{
          items: [
            {
              type: 'dropdown',
              label: translate('text_626162c62f790600f850b6fe'),
              items: [
                {
                  label: translate('text_65845f35d7d69c3ab4793dac'),
                  onClick: (closePopper) => {
                    openAddXeroDialog({
                      provider: xeroIntegration,
                      deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
                {
                  label: translate('text_62b31e1f6a5b8b1b745ece41'),
                  hidden: !canEditIntegration,
                  onClick: async (closePopper) => {
                    if (!xeroIntegration?.id) return closePopper()

                    try {
                      await reconnect({ integrationId: xeroIntegration.id })

                      addToast({
                        message: translate('text_174677760992972pm9p2l5on'),
                        severity: 'success',
                      })
                    } catch {
                      addToast({
                        message: translate('text_62b31e1f6a5b8b1b745ece48'),
                        severity: 'danger',
                      })
                    } finally {
                      closePopper()
                    }
                  },
                },
                {
                  label: translate('text_65845f35d7d69c3ab4793dad'),
                  onClick: (closePopper) => {
                    openDeleteDialog()
                    closePopper()
                  },
                },
              ],
            },
          ],
          loading,
        }}
        tabs={[
          {
            title: translate('text_62728ff857d47b013204c726'),
            link: generatePath(XERO_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: XeroIntegrationDetailsTabs.Settings,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <XeroIntegrationSettings />,
          },
          {
            title: translate('text_1761319649394ft46yvka31r'),
            link: generatePath(XERO_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: XeroIntegrationDetailsTabs.Items,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <XeroIntegrationItemsList integrationId={integrationId} />,
          },
        ]}
      />

      <>{activeTabContent}</>
    </>
  )
}

export default XeroIntegrationDetails
