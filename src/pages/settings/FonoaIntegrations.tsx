import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useAddFonoaDialog } from '~/components/settings/integrations/AddFonoaDialog'
import { useDeleteFonoaIntegrationDialog } from '~/components/settings/integrations/DeleteFonoaIntegrationDialog'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { FONOA_INTEGRATION_DETAILS_ROUTE, INTEGRATIONS_ROUTE, useNavigate } from '~/core/router'
import {
  AddFonoaIntegrationDialogFragmentDoc,
  DeleteFonoaIntegrationDialogFragmentDoc,
  GetFonoaIntegrationsListQuery,
  IntegrationTypeEnum,
  useGetFonoaIntegrationsListQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import { FonoaIntegrationDetailsTabs } from '~/pages/settings/FonoaIntegrationDetails'
import Fonoa from '~/public/images/fonoa.svg'
import { MenuPopper, PopperOpener } from '~/styles'

gql`
  fragment FonoaIntegrations on FonoaIntegration {
    id
    name
    code
    ...AddFonoaIntegrationDialog
  }

  query getFonoaIntegrationsList($limit: Int, $types: [IntegrationTypeEnum!]) {
    integrations(limit: $limit, types: $types) {
      collection {
        ... on FonoaIntegration {
          id
          ...FonoaIntegrations
          ...AddFonoaIntegrationDialog
          ...DeleteFonoaIntegrationDialog
        }
      }
    }
  }

  ${AddFonoaIntegrationDialogFragmentDoc}
  ${DeleteFonoaIntegrationDialogFragmentDoc}
`

type IntegrationItem = NonNullable<
  GetFonoaIntegrationsListQuery['integrations']
>['collection'][number]

type FonoaConnection = Extract<IntegrationItem, { __typename?: 'FonoaIntegration' }>

const isFonoaConnection = (item: IntegrationItem): item is FonoaConnection =>
  item?.__typename === 'FonoaIntegration'

const FonoaIntegrations = () => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { openAddFonoaDialog } = useAddFonoaDialog()
  const { openDeleteFonoaIntegrationDialog } = useDeleteFonoaIntegrationDialog()
  const { hasPermissions } = usePermissions()
  const { data, loading: queryLoading } = useGetFonoaIntegrationsListQuery({
    variables: { limit: 1000, types: [IntegrationTypeEnum.Fonoa] },
  })
  const loading = queryLoading && !data
  const connections = data?.integrations?.collection.filter(isFonoaConnection)
  const deleteDialogCallback =
    connections && connections?.length === 1
      ? () =>
          navigate(
            generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          )
      : undefined

  const canCreateIntegration = hasPermissions(['organizationIntegrationsCreate'])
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
        ]}
        entity={{
          viewName: translate('text_1797889460615oax2kituk62'),
          viewNameLoading: loading,
          metadata: translate('text_6668821d94e4da4dfd8b3840'),
          metadataLoading: loading,
          badges: [{ type: 'default', label: translate('text_62b1edddbf5f461ab971270d') }],
          icon: <Fonoa />,
        }}
        actions={{
          items: [
            {
              type: 'action',
              label: translate('text_65846763e6140b469140e235'),
              variant: 'primary',
              hidden: !canCreateIntegration,
              onClick: () => {
                openAddFonoaDialog()
              },
            },
          ],
          loading,
        }}
      />

      <IntegrationsPage.Container>
        <section>
          <IntegrationsPage.Headline label={translate('text_65846763e6140b469140e239')} />

          {loading &&
            [1, 2].map((i) => <IntegrationsPage.ItemSkeleton key={`item-skeleton-item-${i}`} />)}

          {!loading &&
            connections?.map((connection) => {
              return (
                <IntegrationsPage.ListItem
                  key={`fonoa-connection-${connection.id}`}
                  to={generatePath(FONOA_INTEGRATION_DETAILS_ROUTE, {
                    integrationId: connection.id,
                    tab: FonoaIntegrationDetailsTabs.Settings,
                    integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                  })}
                  label={connection.name}
                  subLabel={connection.code}
                >
                  {(canEditIntegration || canDeleteIntegration) && (
                    <Popper
                      PopperProps={{ placement: 'bottom-end' }}
                      opener={({ isOpen }) => (
                        <PopperOpener className="right-0 md:right-0">
                          <Tooltip
                            placement="top-end"
                            disableHoverListener={isOpen}
                            title={translate('text_626162c62f790600f850b7b6')}
                          >
                            <Button
                              icon="dots-horizontal"
                              variant="quaternary"
                              data-test="plan-item-options"
                            />
                          </Tooltip>
                        </PopperOpener>
                      )}
                    >
                      {({ closePopper }) => (
                        <MenuPopper>
                          {canEditIntegration && (
                            <Button
                              startIcon="pen"
                              variant="quaternary"
                              align="left"
                              onClick={() => {
                                openAddFonoaDialog({
                                  integration: connection,
                                  deleteDialogCallback,
                                })
                                closePopper()
                              }}
                            >
                              {translate('text_65845f35d7d69c3ab4793dac')}
                            </Button>
                          )}
                          {canDeleteIntegration && (
                            <Button
                              startIcon="trash"
                              variant="quaternary"
                              align="left"
                              onClick={() => {
                                openDeleteFonoaIntegrationDialog({
                                  provider: connection,
                                  callback: deleteDialogCallback,
                                })
                                closePopper()
                              }}
                            >
                              {translate('text_645d071272418a14c1c76a81')}
                            </Button>
                          )}
                        </MenuPopper>
                      )}
                    </Popper>
                  )}
                </IntegrationsPage.ListItem>
              )
            })}
        </section>
      </IntegrationsPage.Container>
    </>
  )
}

export default FonoaIntegrations
