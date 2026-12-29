import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { useAddFonoaDialog } from '~/components/settings/integrations/AddFonoaDialog'
import { useDeleteFonoaIntegrationDialog } from '~/components/settings/integrations/DeleteFonoaIntegrationDialog'
import FonoaIntegrationItemsList from '~/components/settings/integrations/FonoaIntegrationItemsList'
import FonoaIntegrationSettings from '~/components/settings/integrations/FonoaIntegrationSettings'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  FONOA_INTEGRATION_DETAILS_ROUTE,
  FONOA_INTEGRATION_ROUTE,
  INTEGRATIONS_ROUTE,
  useNavigate,
} from '~/core/router'
import {
  AddFonoaIntegrationDialogFragmentDoc,
  DeleteFonoaIntegrationDialogFragmentDoc,
  GetFonoaIntegrationsDetailsQuery,
  IntegrationTypeEnum,
  useGetFonoaIntegrationsDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import Fonoa from '~/public/images/fonoa.svg'

const PROVIDER_CONNECTION_LIMIT = 2

export enum FonoaIntegrationDetailsTabs {
  Settings = 'settings',
  Items = 'items',
}

gql`
  fragment FonoaIntegrationDetails on FonoaIntegration {
    id
    name
    ...DeleteFonoaIntegrationDialog
    ...AddFonoaIntegrationDialog
  }

  query getFonoaIntegrationsDetails(
    $id: ID!
    $limit: Int
    $integrationsType: [IntegrationTypeEnum!]
  ) {
    integration(id: $id) {
      ... on FonoaIntegration {
        id
        ...FonoaIntegrationDetails
      }
    }

    integrations(limit: $limit, types: $integrationsType) {
      collection {
        ... on FonoaIntegration {
          id
        }
      }
    }
  }

  ${DeleteFonoaIntegrationDialogFragmentDoc}
  ${AddFonoaIntegrationDialogFragmentDoc}
`

type FonoaIntegrationDetailsData = Extract<
  GetFonoaIntegrationsDetailsQuery['integration'],
  { __typename?: 'FonoaIntegration' }
>

const getFonoaIntegration = (
  integration: GetFonoaIntegrationsDetailsQuery['integration'],
): FonoaIntegrationDetailsData | undefined =>
  integration?.__typename === 'FonoaIntegration' ? integration : undefined

const FonoaIntegrationDetails = () => {
  const navigate = useNavigate()
  const { integrationId = '' } = useParams()
  const { openAddFonoaDialog } = useAddFonoaDialog()
  const { openDeleteFonoaIntegrationDialog } = useDeleteFonoaIntegrationDialog()
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { data, loading: queryLoading } = useGetFonoaIntegrationsDetailsQuery({
    variables: {
      id: integrationId,
      limit: PROVIDER_CONNECTION_LIMIT,
      integrationsType: [IntegrationTypeEnum.Fonoa],
    },
    skip: !integrationId,
  })
  const loading = queryLoading && !data
  const fonoaIntegration = getFonoaIntegration(data?.integration)
  const activeTabContent = useMainHeaderTabContent()
  const deleteDialogCallback = () => {
    if ((data?.integrations?.collection.length || 0) >= PROVIDER_CONNECTION_LIMIT) {
      navigate(
        generatePath(FONOA_INTEGRATION_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Lago,
        }),
      )
    } else {
      navigate(
        generatePath(INTEGRATIONS_ROUTE, { integrationGroup: IntegrationsTabsOptionsEnum.Lago }),
      )
    }
  }

  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify(data)}
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
          {
            label: translate('text_1797889460615oax2kituk62'),
            path: generatePath(FONOA_INTEGRATION_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
        ]}
        entity={{
          viewName: fonoaIntegration?.name || '',
          viewNameLoading: loading,
          metadata: `${translate('text_1797889460615oax2kituk62')} • ${translate('text_6668821d94e4da4dfd8b3840')}`,
          metadataLoading: loading,
          badges: [{ type: 'default', label: translate('text_62b1edddbf5f461ab971270d') }],
          icon: <Fonoa />,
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
                    if (!fonoaIntegration) return

                    openAddFonoaDialog({
                      integration: fonoaIntegration,
                      deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
                {
                  label: translate('text_65845f35d7d69c3ab4793dad'),
                  hidden: !canDeleteIntegration,
                  onClick: (closePopper) => {
                    if (!fonoaIntegration) return

                    openDeleteFonoaIntegrationDialog({
                      provider: fonoaIntegration,
                      callback: deleteDialogCallback,
                    })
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
            link: generatePath(FONOA_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: FonoaIntegrationDetailsTabs.Settings,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <FonoaIntegrationSettings />,
          },
          {
            title: translate('text_1761319649394ft46yvka31r'),
            link: generatePath(FONOA_INTEGRATION_DETAILS_ROUTE, {
              integrationId,
              tab: FonoaIntegrationDetailsTabs.Items,
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            content: <FonoaIntegrationItemsList integrationId={integrationId} />,
          },
        ]}
      />
      <>{activeTabContent}</>
    </>
  )
}

export default FonoaIntegrationDetails
