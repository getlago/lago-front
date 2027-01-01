import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderTab } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { useAddStripeDialog } from '~/components/settings/integrations/AddStripeDialog'
import { useDeleteStripeIntegrationDialog } from '~/components/settings/integrations/DeleteStripeIntegrationDialog'
import StripeIntegrationItemsList from '~/components/settings/integrations/StripeIntegrationItemsList'
import StripeIntegrationSettings from '~/components/settings/integrations/StripeIntegrationSettings'
import {
  STRIPE_CONNECTION_COUNT_LIMIT,
  useStripeAfterDeleteRedirect,
} from '~/components/settings/integrations/useStripeAfterDeleteRedirect'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  INTEGRATIONS_ROUTE,
  STRIPE_INTEGRATION_DETAILS_ROUTE,
  STRIPE_INTEGRATION_DETAILS_TAB_ROUTE,
  STRIPE_INTEGRATION_ROUTE,
} from '~/core/router'
import {
  AddStripeProviderDialogFragmentDoc,
  DeleteStripeIntegrationDialogFragmentDoc,
  FeatureFlagEnum,
  ProviderTypeEnum,
  useGetStripeIntegrationsDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import Stripe from '~/public/images/stripe.svg'

export enum StripeIntegrationDetailsTabs {
  Mapping = 'mapping',
}

gql`
  fragment StripeIntegrationDetails on StripeProvider {
    id
    name
    invoiceInStripe
    invoicingIntegrationId
  }

  query getStripeIntegrationsDetails($id: ID!, $limit: Int, $type: ProviderTypeEnum) {
    paymentProvider(id: $id) {
      ... on StripeProvider {
        id
        ...StripeIntegrationDetails
        ...DeleteStripeIntegrationDialog
        ...AddStripeProviderDialog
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

  ${DeleteStripeIntegrationDialogFragmentDoc}
  ${AddStripeProviderDialogFragmentDoc}
`

const StripeIntegrationDetails = () => {
  const { integrationId = '' } = useParams()
  const { hasPermissions } = usePermissions()
  const { hasFeatureFlag } = useOrganizationInfos()
  const { openAddStripeDialog } = useAddStripeDialog()
  const { openDeleteStripeIntegrationDialog } = useDeleteStripeIntegrationDialog()
  const { translate } = useInternationalization()
  const { data, loading } = useGetStripeIntegrationsDetailsQuery({
    variables: {
      id: integrationId,
      limit: STRIPE_CONNECTION_COUNT_LIMIT,
      type: ProviderTypeEnum.Stripe,
    },
    skip: !integrationId,
  })
  const stripePaymentProvider =
    data?.paymentProvider?.__typename === 'StripeProvider' ? data.paymentProvider : undefined
  const deleteDialogCallback = useStripeAfterDeleteRedirect(
    data?.paymentProviders?.collection.length ?? 0,
  )
  const activeTabContent = useMainHeaderTabContent()

  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])
  // The mappings belong to the invoicing integration, which exists once the option was turned on.
  // Stripe only gets the invoices of the product catalog.
  const invoicingIntegrationId =
    hasFeatureFlag(FeatureFlagEnum.ProductCatalog) && stripePaymentProvider?.invoiceInStripe
      ? stripePaymentProvider.invoicingIntegrationId
      : undefined

  // Without mappings the page keeps a single tab, which the header does not draw.
  const tabs: MainHeaderTab[] = [
    {
      title: translate('text_62728ff857d47b013204c726'),
      link: generatePath(STRIPE_INTEGRATION_DETAILS_ROUTE, {
        integrationId,
        integrationGroup: IntegrationsTabsOptionsEnum.Lago,
      }),
      content: <StripeIntegrationSettings />,
    },
  ]

  if (invoicingIntegrationId) {
    tabs.push({
      title: translate('text_1798653305674qsmjwlhaxbi'),
      link: generatePath(STRIPE_INTEGRATION_DETAILS_TAB_ROUTE, {
        integrationId,
        tab: StripeIntegrationDetailsTabs.Mapping,
        integrationGroup: IntegrationsTabsOptionsEnum.Lago,
      }),
      content: <StripeIntegrationItemsList integrationId={invoicingIntegrationId} />,
    })
  }

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify(stripePaymentProvider)}
        breadcrumb={[
          {
            label: translate('text_62b1edddbf5f461ab9712750'),
            path: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
          {
            label: translate('text_62b1edddbf5f461ab971277d'),
            path: generatePath(STRIPE_INTEGRATION_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
          },
        ]}
        entity={{
          viewName: stripePaymentProvider?.name || '',
          viewNameLoading: loading,
          metadata: `${translate('text_62b1edddbf5f461ab9712707')} • ${translate('text_62b1edddbf5f461ab971271f')}`,
          metadataLoading: loading,
          badges: [{ type: 'default', label: translate('text_62b1edddbf5f461ab971270d') }],
          icon: <Stripe />,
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
                    openAddStripeDialog({
                      provider: stripePaymentProvider,
                      deleteCallback: deleteDialogCallback,
                    })
                    closePopper()
                  },
                },
                {
                  label: translate('text_65845f35d7d69c3ab4793dad'),
                  hidden: !canDeleteIntegration,
                  onClick: (closePopper) => {
                    openDeleteStripeIntegrationDialog({
                      provider: stripePaymentProvider ?? null,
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
        tabs={tabs}
      />

      <>{activeTabContent}</>
    </>
  )
}

export default StripeIntegrationDetails
