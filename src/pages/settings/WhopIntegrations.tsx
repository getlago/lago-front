import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useAddWhopDialog } from '~/components/settings/integrations/AddWhopDialog'
import { useDeleteWhopIntegrationDialog } from '~/components/settings/integrations/DeleteWhopIntegrationDialog'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { INTEGRATIONS_ROUTE, useNavigate, WHOP_INTEGRATION_DETAILS_ROUTE } from '~/core/router'
import {
  DeleteWhopIntegrationDialogFragment,
  DeleteWhopIntegrationDialogFragmentDoc,
  ProviderTypeEnum,
  useGetWhopIntegrationsListQuery,
  WhopIntegrationsFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import Whop from '~/public/images/whop.svg'
import { MenuPopper, PopperOpener } from '~/styles'

gql`
  fragment WhopIntegrations on WhopProvider {
    id
    name
    code
    apiKey
    accountId
    sandbox
    successRedirectUrl
  }

  query getWhopIntegrationsList($limit: Int, $type: ProviderTypeEnum) {
    paymentProviders(limit: $limit, type: $type) {
      collection {
        ... on WhopProvider {
          id
          ...WhopIntegrations
          ...DeleteWhopIntegrationDialog
        }
      }
    }
  }

  ${DeleteWhopIntegrationDialogFragmentDoc}
`

const WhopIntegrations = () => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { openAddWhopDialog } = useAddWhopDialog()
  const { openDeleteWhopIntegrationDialog } = useDeleteWhopIntegrationDialog()
  const { hasPermissions } = usePermissions()

  const { data, loading } = useGetWhopIntegrationsListQuery({
    variables: { limit: 1000, type: ProviderTypeEnum.Whop },
  })
  const isFirstLoad = loading && !data
  const connections = data?.paymentProviders?.collection?.filter(
    (provider): provider is WhopIntegrationsFragment & DeleteWhopIntegrationDialogFragment =>
      provider.__typename === 'WhopProvider',
  )
  const deleteDialogCallback =
    connections && connections.length === 1
      ? () =>
          navigate(
            generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Community,
            }),
          )
      : undefined

  const canCreateIntegration = hasPermissions(['organizationIntegrationsCreate'])
  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])

  return (
    <>
      <MainHeader.Configure
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Community,
            }),
          },
        ]}
        entity={{
          viewName: translate('text_17969379157672lqjahn6hwg'),
          viewNameLoading: isFirstLoad,
          metadata: translate('text_62b1edddbf5f461ab971271f'),
          metadataLoading: isFirstLoad,
          badges: [{ type: 'default', label: translate('text_634ea0ecc6147de10ddb662d') }],
          icon: <Whop />,
        }}
        actions={{
          items: [
            {
              type: 'action',
              label: translate('text_65846763e6140b469140e235'),
              variant: 'primary',
              hidden: !canCreateIntegration,
              onClick: () => {
                openAddWhopDialog()
              },
            },
          ],
          loading: isFirstLoad,
        }}
      />

      <IntegrationsPage.Container>
        <section>
          <IntegrationsPage.Headline label={translate('text_65846763e6140b469140e239')} />

          {isFirstLoad &&
            [1, 2].map((i) => <IntegrationsPage.ItemSkeleton key={`item-skeleton-item-${i}`} />)}

          {!isFirstLoad &&
            connections?.map((connection, index) => {
              return (
                <IntegrationsPage.ListItem
                  key={`whop-connection-${index}`}
                  to={generatePath(WHOP_INTEGRATION_DETAILS_ROUTE, {
                    integrationId: connection.id,
                    integrationGroup: IntegrationsTabsOptionsEnum.Community,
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
                                openAddWhopDialog({
                                  provider: connection,
                                  deleteCallback: deleteDialogCallback,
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
                                openDeleteWhopIntegrationDialog({
                                  provider: connection,
                                  callback: deleteDialogCallback,
                                })
                                closePopper()
                              }}
                            >
                              {translate('text_65845f35d7d69c3ab4793dad')}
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

export default WhopIntegrations
