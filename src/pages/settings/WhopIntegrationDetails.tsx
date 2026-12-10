import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { Alert } from '~/components/designSystem/Alert'
import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useAddWhopDialog } from '~/components/settings/integrations/AddWhopDialog'
import { useDeleteWhopIntegrationDialog } from '~/components/settings/integrations/DeleteWhopIntegrationDialog'
import {
  useAddEditSuccessRedirectUrlDialog,
  useDeleteSuccessRedirectUrlDialog,
} from '~/components/settings/integrations/SuccessRedirectUrlDialogs'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { INTEGRATIONS_ROUTE, useNavigate, WHOP_INTEGRATION_ROUTE } from '~/core/router'
import { ProviderTypeEnum, useWhopIntegrationDetailsQuery } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import Whop from '~/public/images/whop.svg'
import { MenuPopper, PopperOpener } from '~/styles'

const PROVIDER_CONNECTION_LIMIT = 2

export const WHOP_INTEGRATION_DETAILS_EDIT_BUTTON_TEST_ID = 'whop-integration-details-edit-button'

gql`
  fragment WhopIntegrationDetails on WhopProvider {
    id
    name
    code
    apiKey
    accountId
    sandbox
    successRedirectUrl
  }

  query whopIntegrationDetails($id: ID!, $limit: Int, $type: ProviderTypeEnum) {
    paymentProvider(id: $id) {
      ... on WhopProvider {
        id
        ...WhopIntegrationDetails
      }
    }

    paymentProviders(limit: $limit, type: $type) {
      collection {
        ... on WhopProvider {
          id
        }
      }
    }
  }
`

const WhopIntegrationDetails = () => {
  const navigate = useNavigate()
  const { integrationId } = useParams()
  const { hasPermissions } = usePermissions()
  const { openAddWhopDialog } = useAddWhopDialog()
  const { openDeleteWhopIntegrationDialog } = useDeleteWhopIntegrationDialog()
  const { openAddEditSuccessRedirectUrlDialog } = useAddEditSuccessRedirectUrlDialog()
  const { openDeleteSuccessRedirectUrlDialog } = useDeleteSuccessRedirectUrlDialog()
  const { translate } = useInternationalization()
  const { data, loading } = useWhopIntegrationDetailsQuery({
    variables: {
      id: integrationId ?? '',
      limit: PROVIDER_CONNECTION_LIMIT,
      type: ProviderTypeEnum.Whop,
    },
    skip: !integrationId,
  })
  const isFirstLoad = loading && !data
  const whopPaymentProvider =
    data?.paymentProvider?.__typename === 'WhopProvider' ? data.paymentProvider : undefined

  const deleteDialogCallback = () => {
    if ((data?.paymentProviders?.collection.length || 0) >= PROVIDER_CONNECTION_LIMIT) {
      navigate(
        generatePath(WHOP_INTEGRATION_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Community,
        }),
      )
    } else {
      navigate(
        generatePath(INTEGRATIONS_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Community,
        }),
      )
    }
  }

  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])

  if (!integrationId) return null

  return (
    <div>
      <MainHeader.Configure
        snapshotKey={JSON.stringify(data)}
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Community,
            }),
          },
          {
            label: translate('text_17969379157672lqjahn6hwg'),
            path: generatePath(WHOP_INTEGRATION_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Community,
            }),
          },
        ]}
        entity={{
          viewName: whopPaymentProvider?.name || '',
          viewNameLoading: isFirstLoad,
          metadata: translate('text_1796937915768d20i94x4rch'),
          metadataLoading: isFirstLoad,
          badges: [{ type: 'default', label: translate('text_17969379157672lqjahn6hwg') }],
          icon: <Whop />,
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
                    openAddWhopDialog({
                      provider: whopPaymentProvider,
                      deleteCallback: deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
                {
                  label: translate('text_65845f35d7d69c3ab4793dad'),
                  hidden: !canDeleteIntegration,
                  onClick: (closePopper) => {
                    openDeleteWhopIntegrationDialog({
                      provider: whopPaymentProvider ?? null,
                      callback: deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
              ],
            },
          ],
          loading: isFirstLoad,
        }}
      />

      <div className="mb-12 flex max-w-[672px] flex-col gap-8 px-4 py-0 md:px-12">
        <Alert type="warning">{translate('text_1733303404277q80b216p5zr')}</Alert>

        <section>
          <div className="flex h-18 w-full items-center justify-between">
            <Typography className="flex h-18 w-full items-center" variant="subhead1">
              {translate('text_664c732c264d7eed1c74fdc5')}
            </Typography>

            {canEditIntegration && (
              <Button
                variant="quaternary"
                align="left"
                disabled={isFirstLoad}
                data-test={WHOP_INTEGRATION_DETAILS_EDIT_BUTTON_TEST_ID}
                onClick={() => {
                  openAddWhopDialog({
                    provider: whopPaymentProvider,
                    deleteCallback: deleteDialogCallback,
                  })
                }}
              >
                {translate('text_62b1edddbf5f461ab9712787')}
              </Button>
            )}
          </div>
          {isFirstLoad && (
            <>
              {[0, 1, 2].map((i) => (
                <IntegrationsPage.ItemSkeleton key={`item-skeleton-${i}`} />
              ))}
              <div style={{ height: 24 }} />
              <Skeleton className="mb-4 w-60" variant="text" />
            </>
          )}
          {!isFirstLoad && (
            <>
              <IntegrationsPage.DetailsItem
                icon="text"
                label={translate('text_626162c62f790600f850b76a')}
                value={whopPaymentProvider?.name}
              />
              <IntegrationsPage.DetailsItem
                icon="id"
                label={translate('text_62876e85e32e0300e1803127')}
                value={whopPaymentProvider?.code}
              />
              <IntegrationsPage.DetailsItem
                icon="key"
                label={translate('text_17969379157683bz2be1ez61')}
                value={whopPaymentProvider?.apiKey ?? undefined}
              />
              <IntegrationsPage.DetailsItem
                icon="company"
                label={translate('text_1796937915768z05p20y4xtl')}
                value={whopPaymentProvider?.accountId ?? undefined}
              />
              <IntegrationsPage.DetailsItem
                icon="globe"
                label={translate('text_1795434241689u9e37d7nlyt')}
                value={translate(
                  whopPaymentProvider?.sandbox
                    ? 'text_1794221187063c6xcfwvtt6l'
                    : 'text_17954342416893m90kxj9h0j',
                )}
              />

              <Typography className="mt-3" variant="caption">
                {translate('text_1796937915768kh2m2f9n2cl')}
              </Typography>
            </>
          )}
        </section>

        <section>
          <IntegrationsPage.Headline label={translate('text_65367cb78324b77fcb6af21c')}>
            {canEditIntegration && (
              <Button
                variant="quaternary"
                disabled={!!whopPaymentProvider?.successRedirectUrl}
                onClick={() => {
                  openAddEditSuccessRedirectUrlDialog({
                    mode: 'Add',
                    type: 'Whop',
                    provider: whopPaymentProvider,
                  })
                }}
              >
                {translate('text_65367cb78324b77fcb6af20e')}
              </Button>
            )}
          </IntegrationsPage.Headline>

          {isFirstLoad && <IntegrationsPage.ItemSkeleton />}
          {!isFirstLoad && !whopPaymentProvider?.successRedirectUrl && (
            <Typography variant="caption" color="grey600">
              {translate('text_65367cb78324b77fcb6af226', {
                connectionName: translate('text_17969379157672lqjahn6hwg'),
              })}
            </Typography>
          )}
          {!isFirstLoad && whopPaymentProvider?.successRedirectUrl && (
            <IntegrationsPage.DetailsItem
              icon="globe"
              label={translate('text_65367cb78324b77fcb6af1c6')}
              value={whopPaymentProvider?.successRedirectUrl}
            >
              {(canEditIntegration || canDeleteIntegration) && (
                <Popper
                  className="relative h-full"
                  PopperProps={{ placement: 'bottom-end' }}
                  opener={({ isOpen }) => (
                    <PopperOpener className="-top-4 right-0 md:right-0">
                      <Tooltip
                        placement="top-end"
                        disableHoverListener={isOpen}
                        title={translate('text_629728388c4d2300e2d3810d')}
                      >
                        <Button icon="dots-horizontal" variant="quaternary" />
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
                          fullWidth
                          align="left"
                          onClick={() => {
                            openAddEditSuccessRedirectUrlDialog({
                              mode: 'Edit',
                              type: 'Whop',
                              provider: whopPaymentProvider,
                            })
                            closePopper()
                          }}
                        >
                          {translate('text_65367cb78324b77fcb6af24d')}
                        </Button>
                      )}

                      {canDeleteIntegration && (
                        <Button
                          startIcon="trash"
                          variant="quaternary"
                          align="left"
                          fullWidth
                          onClick={() => {
                            openDeleteSuccessRedirectUrlDialog({
                              type: 'Whop',
                              provider: whopPaymentProvider,
                            })
                            closePopper()
                          }}
                        >
                          {translate('text_65367cb78324b77fcb6af243')}
                        </Button>
                      )}
                    </MenuPopper>
                  )}
                </Popper>
              )}
            </IntegrationsPage.DetailsItem>
          )}
        </section>
      </div>
    </div>
  )
}

export default WhopIntegrationDetails
