import { gql } from '@apollo/client'
import { useParams } from 'react-router'

import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import {
  AddStripeProviderDialogFragmentDoc,
  FeatureFlagEnum,
  ProviderTypeEnum,
  StripeForCreateAndEditSuccessRedirectUrlFragmentDoc,
  useGetStripeIntegrationsSettingsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { MenuPopper, PopperOpener } from '~/styles'

import { useAddStripeDialog } from './AddStripeDialog'
import {
  useAddEditSuccessRedirectUrlDialog,
  useDeleteSuccessRedirectUrlDialog,
} from './SuccessRedirectUrlDialogs'
import {
  STRIPE_CONNECTION_COUNT_LIMIT,
  useStripeAfterDeleteRedirect,
} from './useStripeAfterDeleteRedirect'

gql`
  fragment StripeIntegrationSettings on StripeProvider {
    id
    code
    name
    secretKey
    successRedirectUrl
    supports3ds
    requireTermsOfServiceConsent
    invoiceInStripe
  }

  query getStripeIntegrationsSettings($id: ID!, $limit: Int, $type: ProviderTypeEnum) {
    paymentProvider(id: $id) {
      ... on StripeProvider {
        id
        ...StripeIntegrationSettings
        ...AddStripeProviderDialog
        ...StripeForCreateAndEditSuccessRedirectUrl
      }
    }

    paymentProviders(limit: $limit, type: $type) {
      collection {
        ... on StripeProvider {
          id
        }
      }
    }
  }

  ${AddStripeProviderDialogFragmentDoc}
  ${StripeForCreateAndEditSuccessRedirectUrlFragmentDoc}
`

const StripeIntegrationSettings = () => {
  const { integrationId = '' } = useParams()
  const { hasPermissions } = usePermissions()
  const { hasFeatureFlag } = useOrganizationInfos()
  const { openAddStripeDialog } = useAddStripeDialog()
  const { openAddEditSuccessRedirectUrlDialog } = useAddEditSuccessRedirectUrlDialog()
  const { openDeleteSuccessRedirectUrlDialog } = useDeleteSuccessRedirectUrlDialog()
  const { translate } = useInternationalization()
  const { data, loading } = useGetStripeIntegrationsSettingsQuery({
    variables: {
      id: integrationId,
      limit: STRIPE_CONNECTION_COUNT_LIMIT,
      type: ProviderTypeEnum.Stripe,
    },
    skip: !integrationId,
  })
  const stripePaymentProvider =
    data?.paymentProvider?.__typename === 'StripeProvider' ? data.paymentProvider : undefined
  const isFirstLoad = loading && !data
  const deleteDialogCallback = useStripeAfterDeleteRedirect(
    data?.paymentProviders?.collection.length ?? 0,
  )
  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])
  // Stripe only gets the invoices of the product catalog.
  const canInvoiceInStripe = hasFeatureFlag(FeatureFlagEnum.ProductCatalog)

  return (
    <IntegrationsPage.Container>
      <section>
        <IntegrationsPage.Headline label={translate('text_657078c28394d6b1ae1b9725')}>
          {canEditIntegration && (
            <Button
              variant="inline"
              disabled={isFirstLoad}
              onClick={() => {
                openAddStripeDialog({
                  provider: stripePaymentProvider,
                  deleteCallback: deleteDialogCallback,
                })
              }}
            >
              {translate('text_62b1edddbf5f461ab9712787')}
            </Button>
          )}
        </IntegrationsPage.Headline>

        {isFirstLoad &&
          [0, 1, 2].map((i) => <IntegrationsPage.ItemSkeleton key={`item-skeleton-item-${i}`} />)}
        {!isFirstLoad && (
          <>
            <IntegrationsPage.DetailsItem
              icon="text"
              label={translate('text_626162c62f790600f850b76a')}
              value={stripePaymentProvider?.name}
            />
            <IntegrationsPage.DetailsItem
              icon="id"
              label={translate('text_62876e85e32e0300e1803127')}
              value={stripePaymentProvider?.code}
            />
            <IntegrationsPage.DetailsItem
              icon="key"
              label={translate('text_62b1edddbf5f461ab9712748')}
              value={stripePaymentProvider?.secretKey ?? undefined}
            />
            <IntegrationsPage.DetailsItem
              icon="switch"
              label={translate('text_1764107468210ibi78qsrukx')}
              value={
                stripePaymentProvider?.supports3ds
                  ? translate('text_1764160009979jzn4xunn1z8')
                  : translate('text_176416000997957yqelmt2m2')
              }
            />
            <IntegrationsPage.DetailsItem
              icon="checkmark"
              label={translate('text_1784801513985pk4c5o9i14q')}
              value={
                stripePaymentProvider?.requireTermsOfServiceConsent
                  ? translate('text_1764160009979jzn4xunn1z8')
                  : translate('text_176416000997957yqelmt2m2')
              }
            />
            {canInvoiceInStripe && (
              <IntegrationsPage.DetailsItem
                icon="switch"
                label={translate('text_1798651489625m2qudx20nwa')}
                value={
                  stripePaymentProvider?.invoiceInStripe
                    ? translate('text_1764160009979jzn4xunn1z8')
                    : translate('text_176416000997957yqelmt2m2')
                }
              />
            )}
          </>
        )}
      </section>

      <section>
        <IntegrationsPage.Headline label={translate('text_65367cb78324b77fcb6af21c')}>
          {canEditIntegration && (
            <Button
              variant="inline"
              disabled={!!stripePaymentProvider?.successRedirectUrl || isFirstLoad}
              onClick={() => {
                openAddEditSuccessRedirectUrlDialog({
                  mode: 'Add',
                  type: 'Stripe',
                  provider: stripePaymentProvider,
                })
              }}
            >
              {translate('text_65367cb78324b77fcb6af20e')}
            </Button>
          )}
        </IntegrationsPage.Headline>

        {isFirstLoad && <IntegrationsPage.ItemSkeleton />}
        {!isFirstLoad && (
          <>
            {!stripePaymentProvider?.successRedirectUrl ? (
              <Typography variant="caption" color="grey600">
                {translate('text_65367cb78324b77fcb6af226', {
                  connectionName: translate('text_62b1edddbf5f461ab971277d'),
                })}
              </Typography>
            ) : (
              <IntegrationsPage.DetailsItem
                icon="globe"
                label={translate('text_65367cb78324b77fcb6af1c6')}
                value={stripePaymentProvider?.successRedirectUrl}
              >
                {(canEditIntegration || canDeleteIntegration) && (
                  <Popper
                    className="relative"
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
                                type: 'Stripe',
                                provider: stripePaymentProvider,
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
                                type: 'Stripe',
                                provider: stripePaymentProvider,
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
          </>
        )}
      </section>
    </IntegrationsPage.Container>
  )
}

export default StripeIntegrationSettings
