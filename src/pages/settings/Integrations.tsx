import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { Alert } from '~/components/designSystem/Alert'
import { Avatar } from '~/components/designSystem/Avatar'
import { Button } from '~/components/designSystem/Button'
import { Chip } from '~/components/designSystem/Chip'
import { Selector, SelectorActions } from '~/components/designSystem/Selector'
import { usePremiumWarningDialog } from '~/components/dialogs/PremiumWarningDialog'
import {
  SettingsListItem,
  SettingsListItemLoadingSkeleton,
  SettingsListWrapper,
  SettingsPaddedContainer,
} from '~/components/layouts/Settings'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import { useAddAdyenDialog } from '~/components/settings/integrations/AddAdyenDialog'
import { useAddAnrokDialog } from '~/components/settings/integrations/AddAnrokDialog'
import { useAddAvalaraDialog } from '~/components/settings/integrations/AddAvalaraDialog'
import { useAddCashfreeDialog } from '~/components/settings/integrations/AddCashfreeDialog'
import { useAddFlutterwaveDialog } from '~/components/settings/integrations/AddFlutterwaveDialog'
import { useAddFonoaDialog } from '~/components/settings/integrations/AddFonoaDialog'
import { useAddGocardlessDialog } from '~/components/settings/integrations/AddGocardlessDialog'
import { useAddHubspotDialog } from '~/components/settings/integrations/AddHubspotDialog'
import { useAddLagoTaxManagementDialog } from '~/components/settings/integrations/AddLagoTaxManagementDialog'
import { useAddMoneyhashDialog } from '~/components/settings/integrations/AddMoneyhashDialog'
import { useAddNetsuiteDialog } from '~/components/settings/integrations/AddNetsuiteDialog'
import { useAddQuickbooksDialog } from '~/components/settings/integrations/AddQuickbooksDialog'
import { useAddSalesforceDialog } from '~/components/settings/integrations/AddSalesforceDialog'
import { useAddStripeDialog } from '~/components/settings/integrations/AddStripeDialog'
import { useAddWhopDialog } from '~/components/settings/integrations/AddWhopDialog'
import { useAddX402Dialog } from '~/components/settings/integrations/AddX402Dialog'
import { useAddXeroDialog } from '~/components/settings/integrations/AddXeroDialog'
import { useAddAgentStorefrontDialog } from '~/components/settings/integrations/agentStorefront/AddAgentStorefrontDialog'
import {
  DOCUMENTATION_AIRBYTE,
  DOCUMENTATION_HIGHTTOUCH,
  DOCUMENTATION_OSO,
  DOCUMENTATION_SEGMENT,
} from '~/core/constants/externalUrls'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  ADYEN_INTEGRATION_ROUTE,
  AGENT_STOREFRONT_INTEGRATION_ROUTE,
  ANROK_INTEGRATION_ROUTE,
  AVALARA_INTEGRATION_ROUTE,
  CASHFREE_INTEGRATION_ROUTE,
  FLUTTERWAVE_INTEGRATION_ROUTE,
  FONOA_INTEGRATION_ROUTE,
  GOCARDLESS_INTEGRATION_ROUTE,
  HUBSPOT_INTEGRATION_ROUTE,
  INTEGRATIONS_ROUTE,
  MONEYHASH_INTEGRATION_ROUTE,
  NETSUITE_INTEGRATION_ROUTE,
  QUICKBOOKS_INTEGRATION_ROUTE,
  SALESFORCE_INTEGRATION_ROUTE,
  STRIPE_INTEGRATION_ROUTE,
  TAX_MANAGEMENT_INTEGRATION_ROUTE,
  useNavigate,
  WHOP_INTEGRATION_ROUTE,
  X402_INTEGRATION_ROUTE,
  XERO_INTEGRATION_ROUTE,
} from '~/core/router'
import {
  FeatureFlagEnum,
  PremiumIntegrationTypeEnum,
  useGetBillingEntitiesQuery,
  useIntegrationsSettingQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'
import Adyen from '~/public/images/adyen.svg'
import AgentStorefront from '~/public/images/agentic-storefront.svg'
import Airbyte from '~/public/images/airbyte.svg'
import Anrok from '~/public/images/anrok.svg'
import Avalara from '~/public/images/avalara.svg'
import Cashfree from '~/public/images/cashfree.svg'
import Coinbase from '~/public/images/coinbase.svg'
import Flutterwave from '~/public/images/flutterwave.svg'
import Fonoa from '~/public/images/fonoa.svg'
import GoCardless from '~/public/images/gocardless.svg'
import HightTouch from '~/public/images/hightouch.svg'
import Hubspot from '~/public/images/hubspot.svg'
import LagoTaxManagement from '~/public/images/lago-tax-management.svg'
import Moneyhash from '~/public/images/moneyhash.svg'
import Netsuite from '~/public/images/netsuite.svg'
import Oso from '~/public/images/oso.svg'
import Quickbooks from '~/public/images/quickbooks.svg'
import Salesforce from '~/public/images/salesforce.svg'
import Segment from '~/public/images/segment.svg'
import Stripe from '~/public/images/stripe.svg'
import Whop from '~/public/images/whop.svg'
import Xero from '~/public/images/xero.svg'

export const INTEGRATIONS_STRIPE_TEST_ID = 'integrations-stripe'
export const INTEGRATIONS_FONOA_TEST_ID = 'integrations-fonoa'
export const INTEGRATIONS_X402_TEST_ID = 'integrations-x402'
export const INTEGRATIONS_HUBSPOT_TEST_ID = 'integrations-hubspot'
export const INTEGRATIONS_NETSUITE_TEST_ID = 'integrations-netsuite'
export const INTEGRATIONS_SALESFORCE_TEST_ID = 'integrations-salesforce'
export const INTEGRATIONS_SEGMENT_TEST_ID = 'integrations-segment'
export const INTEGRATIONS_AGENT_STOREFRONT_TEST_ID = 'integrations-agent-storefront'
export const INTEGRATIONS_QUICKBOOKS_TEST_ID = 'integrations-quickbooks'
export const INTEGRATIONS_GOCARDLESS_TEST_ID = 'integrations-gocardless'
export const INTEGRATIONS_MONEYHASH_TEST_ID = 'integrations-moneyhash'
export const INTEGRATIONS_WHOP_TEST_ID = 'integrations-whop'

gql`
  query integrationsSetting($limit: Int, $withX402: Boolean!) {
    x402Connections(limit: 1) @include(if: $withX402) {
      collection {
        id
      }
    }

    paymentProviders(limit: $limit) {
      collection {
        ... on MoneyhashProvider {
          id
        }

        ... on StripeProvider {
          id
        }

        ... on GocardlessProvider {
          id
        }

        ... on AdyenProvider {
          id
        }

        ... on CashfreeProvider {
          id
        }

        ... on FlutterwaveProvider {
          id
        }

        ... on WhopProvider {
          id
        }
      }
    }

    integrations(limit: $limit) {
      collection {
        ... on AnrokIntegration {
          id
        }
        ... on AvalaraIntegration {
          id
        }
        ... on FonoaIntegration {
          id
        }
        ... on NetsuiteIntegration {
          id
        }
        ... on XeroIntegration {
          id
        }
        ... on QuickbooksIntegration {
          id
        }
        ... on HubspotIntegration {
          id
        }
        ... on SalesforceIntegration {
          id
        }
        ... on AgentStorefrontIntegration {
          id
        }
      }
    }
  }
`

const Integrations = () => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const { currentUser, isPremium, loading: isCurrentUserLoading } = useCurrentUser()
  const { organization, hasFeatureFlag } = useOrganizationInfos()
  const premiumIntegrations = organization?.premiumIntegrations
  const isProductCatalogEnabled = hasFeatureFlag(FeatureFlagEnum.ProductCatalog)
  const isX402Enabled = isPremium && hasFeatureFlag(FeatureFlagEnum.X402Payments)
  // `withX402` reads the license and the flag: query once both are known, not once per answer.
  const isWaitingForX402Access = !organization || (isCurrentUserLoading && !currentUser)

  const { open: openPremiumWarningDialog } = usePremiumWarningDialog()
  const { openAddAnrokDialog } = useAddAnrokDialog()
  const { openAddAvalaraDialog } = useAddAvalaraDialog()
  const { openAddFonoaDialog } = useAddFonoaDialog()
  const { openAddStripeDialog } = useAddStripeDialog()
  const { openAddAdyenDialog } = useAddAdyenDialog()
  const { openAddGocardlessDialog } = useAddGocardlessDialog()
  const { openAddCashfreeDialog } = useAddCashfreeDialog()
  const { openAddLagoTaxManagementDialog } = useAddLagoTaxManagementDialog()
  const { openAddNetsuiteDialog } = useAddNetsuiteDialog()
  const { openAddSalesforceDialog } = useAddSalesforceDialog()
  const { openAddXeroDialog } = useAddXeroDialog()
  const { openAddQuickbooksDialog } = useAddQuickbooksDialog()
  const { hasPermissions } = usePermissions()
  const canCreateIntegration = hasPermissions(['organizationIntegrationsCreate'])
  const { openAddFlutterwaveDialog } = useAddFlutterwaveDialog()
  const { openAddHubspotDialog } = useAddHubspotDialog()
  const { openAddMoneyhashDialog } = useAddMoneyhashDialog()
  const { openAddWhopDialog } = useAddWhopDialog()
  const { openAddAgentStorefrontDialog } = useAddAgentStorefrontDialog()
  const { openAddX402Dialog } = useAddX402Dialog()
  const { isSandbox } = useSandbox()

  const { data, loading } = useIntegrationsSettingQuery({
    variables: { limit: 1000, withX402: isX402Enabled },
    skip: isWaitingForX402Access,
    nextFetchPolicy: 'cache-and-network',
  })
  const isLoading = loading || isWaitingForX402Access
  const hasX402Integration = !!data?.x402Connections?.collection.length
  const isLagoTabLoading = isLoading && !data

  const { data: billingEntitiesData } = useGetBillingEntitiesQuery()

  const hasBillingEntitiesWithTaxManagement =
    billingEntitiesData?.billingEntities?.collection?.find(
      (billingEntity) => billingEntity?.euTaxManagement,
    )

  const hasAdyenIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'AdyenProvider',
  )
  const hasStripeIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'StripeProvider',
  )
  const hasGocardlessIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'GocardlessProvider',
  )
  const hasCashfreeIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'CashfreeProvider',
  )
  const hasMoneyhashIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'MoneyhashProvider',
  )
  const hasFlutterwaveIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'FlutterwaveProvider',
  )
  const hasWhopIntegration = data?.paymentProviders?.collection?.some(
    (provider) => provider?.__typename === 'WhopProvider',
  )
  const showGocardless = !isSandbox || !!hasGocardlessIntegration
  const showMoneyhash = !isSandbox || !!hasMoneyhashIntegration
  const hasTaxManagement = !!hasBillingEntitiesWithTaxManagement
  const hasAccessToAvalaraPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Avalara,
  )
  const hasAccessToFonoaPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Fonoa,
  )
  const hasAccessToNetsuitePremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Netsuite,
  )
  const hasAccessToXeroPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Xero,
  )
  const hasAccessToQuickbooksPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Quickbooks,
  )
  const hasAccessToHubspotPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Hubspot,
  )
  const hasAccessToSalesforcePremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Salesforce,
  )
  const hasAccessToAgentStorefrontPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.AgentStorefront,
  )
  const hasNetsuiteIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'NetsuiteIntegration',
  )
  const hasAnrokIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'AnrokIntegration',
  )
  const hasAvalaraIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'AvalaraIntegration',
  )
  const hasFonoaIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'FonoaIntegration',
  )
  const hasXeroIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'XeroIntegration',
  )
  const hasQuickbooksIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'QuickbooksIntegration',
  )
  const hasHubspotIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'HubspotIntegration',
  )
  const hasSalesforceIntegration = data?.integrations?.collection.some(
    (integration) => integration.__typename === 'SalesforceIntegration',
  )
  const hasAgentStorefrontIntegration = data?.integrations?.collection?.some(
    (integration) => integration?.__typename === 'AgentStorefrontIntegration',
  )

  // Every value the Lago tab renders from, so the header refreshes its content when one changes.
  const lagoTabSnapshotKey = JSON.stringify([
    isLagoTabLoading,
    isPremium,
    canCreateIntegration,
    isProductCatalogEnabled,
    isX402Enabled,
    hasX402Integration,
    hasTaxManagement,
    premiumIntegrations,
    data?.paymentProviders?.collection.map((provider) => provider.__typename),
    data?.integrations?.collection.map((integration) => integration.__typename),
  ])

  const activeTabContent = useMainHeaderTabContent()

  const getEndContent = ({
    showSparkles,
    showConnectedBadge,
  }: {
    showSparkles?: boolean
    showConnectedBadge?: boolean
  }) => {
    if (showSparkles === true) {
      return <Button icon="sparkles" variant="quaternary" disabled />
    }

    if (showConnectedBadge === true) {
      return (
        <>
          <Chip label={translate('text_62b1edddbf5f461ab97127ad')} />
          <Button icon="chevron-right" variant="quaternary" />
        </>
      )
    }

    return <Button icon="chevron-right" variant="quaternary" />
  }

  const getHoverActions = (isConnected: boolean | undefined, route: string) => {
    if (!isConnected) return undefined

    return (
      <>
        <Chip label={translate('text_62b1edddbf5f461ab97127ad')} />
        <SelectorActions actions={[{ icon: 'pen', onClick: () => navigate(route) }]} />
      </>
    )
  }

  return (
    <>
      <MainHeader.Configure
        entity={{
          viewName: translate('text_62b1edddbf5f461ab9712750'),
          viewNameLoading: isLoading,
          metadata: translate('text_62b1edddbf5f461ab9712765'),
          metadataLoading: isLoading,
        }}
        tabs={[
          {
            title: translate('text_1733303404276jppxvximavl'),
            link: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
            }),
            match: [
              generatePath(INTEGRATIONS_ROUTE, {
                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
              }),
            ],
            snapshotKey: lagoTabSnapshotKey,
            content: (
              <SettingsPaddedContainer className="gap-8">
                <SettingsListWrapper>
                  {isLagoTabLoading ? (
                    <SettingsListItemLoadingSkeleton count={2} />
                  ) : (
                    <SettingsListItem>
                      <Selector
                        title={translate('text_645d071272418a14c1c76a6d')}
                        subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            <Adyen />
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasAdyenIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasAdyenIntegration,
                          generatePath(ADYEN_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        onClick={() => {
                          if (hasAdyenIntegration) {
                            navigate(
                              generatePath(ADYEN_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else {
                            const element = document.activeElement as HTMLElement

                            element.blur && element.blur()
                            openAddAdyenDialog()
                          }
                        }}
                        fullWidth
                      />
                      <Selector
                        fullWidth
                        title={translate('text_6668821d94e4da4dfd8b3834')}
                        subtitle={translate('text_6668821d94e4da4dfd8b3840')}
                        endContent={getEndContent({
                          showSparkles: !isPremium,
                          showConnectedBadge: hasAnrokIntegration,
                        })}
                        hoverActions={getHoverActions(
                          isPremium && hasAnrokIntegration,
                          generatePath(ANROK_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            {<Anrok />}
                          </Avatar>
                        }
                        onClick={() => {
                          if (!isPremium) {
                            openPremiumWarningDialog({
                              title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                              description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                              mailtoSubject: translate('text_666887641443e4a75b9ead3d'),
                              mailtoBody: translate('text_666887641443e4a75b9ead3e'),
                            })
                          } else if (hasAnrokIntegration) {
                            navigate(
                              generatePath(ANROK_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else {
                            openAddAnrokDialog()
                          }
                        }}
                      />
                      <Selector
                        fullWidth
                        title={translate('text_1744293609277s53zn6jcoq4')}
                        subtitle={translate('text_6668821d94e4da4dfd8b3840')}
                        endContent={getEndContent({
                          showSparkles: !hasAccessToAvalaraPremiumIntegration,
                          showConnectedBadge: hasAvalaraIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasAccessToAvalaraPremiumIntegration && hasAvalaraIntegration,
                          generatePath(AVALARA_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            {<Avalara />}
                          </Avatar>
                        }
                        onClick={() => {
                          if (!hasAccessToAvalaraPremiumIntegration) {
                            openPremiumWarningDialog({
                              title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                              description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                              mailtoSubject: translate('text_1744296980972iaigqgcpb8t'),
                              mailtoBody: translate('text_1744296980972op5ch5zpl78'),
                            })
                          } else if (hasAvalaraIntegration) {
                            navigate(
                              generatePath(AVALARA_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else {
                            openAddAvalaraDialog()
                          }
                        }}
                      />
                      <Selector
                        fullWidth
                        data-test={INTEGRATIONS_FONOA_TEST_ID}
                        title={translate('text_1797889460615oax2kituk62')}
                        subtitle={translate('text_6668821d94e4da4dfd8b3840')}
                        endContent={getEndContent({
                          showSparkles: !hasAccessToFonoaPremiumIntegration,
                          showConnectedBadge: hasFonoaIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasAccessToFonoaPremiumIntegration && hasFonoaIntegration,
                          generatePath(FONOA_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            <Fonoa />
                          </Avatar>
                        }
                        onClick={() => {
                          if (!hasAccessToFonoaPremiumIntegration) {
                            void openPremiumWarningDialog({
                              title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                              description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                              mailtoSubject: translate('text_179788946061580sik4k3491'),
                              mailtoBody: translate('text_1797889460615sszpmn5gpbk'),
                            })
                          } else if (hasFonoaIntegration) {
                            navigate(
                              generatePath(FONOA_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else if (canCreateIntegration) {
                            openAddFonoaDialog()
                          }
                        }}
                      />
                      {isX402Enabled && (
                        <Selector
                          fullWidth
                          data-test={INTEGRATIONS_X402_TEST_ID}
                          title={translate('text_1793132394868hxknwaa4mx4')}
                          subtitle={translate('text_62b1edddbf5f461ab9712795')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              <Coinbase />
                            </Avatar>
                          }
                          endContent={getEndContent({ showConnectedBadge: hasX402Integration })}
                          hoverActions={getHoverActions(
                            hasX402Integration,
                            generatePath(X402_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          onClick={() => {
                            if (hasX402Integration) {
                              navigate(
                                generatePath(X402_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddX402Dialog()
                            }
                          }}
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          title={translate('text_63e26d8308d03687188221a5')}
                          subtitle={translate('text_63e26d8308d03687188221a6')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Oso />}
                            </Avatar>
                          }
                          endContent={<Button icon="outside" variant="quaternary" />}
                          onClick={() => {
                            window.open(DOCUMENTATION_OSO, '_blank')
                          }}
                          fullWidth
                        />
                      )}
                      {showGocardless && (
                        <Selector
                          data-test={INTEGRATIONS_GOCARDLESS_TEST_ID}
                          title={translate('text_634ea0ecc6147de10ddb6625')}
                          subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              <GoCardless />
                            </Avatar>
                          }
                          endContent={getEndContent({
                            showConnectedBadge: hasGocardlessIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasGocardlessIntegration,
                            generatePath(GOCARDLESS_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          onClick={() => {
                            if (hasGocardlessIntegration) {
                              navigate(
                                generatePath(GOCARDLESS_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddGocardlessDialog()
                            }
                          }}
                          fullWidth
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          title={translate('text_641b41f3cec373009a265e9e')}
                          subtitle={translate('text_641b41fa604ef10070cab5ea')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<HightTouch />}
                            </Avatar>
                          }
                          endContent={<Button icon="outside" variant="quaternary" />}
                          onClick={() => {
                            window.open(DOCUMENTATION_HIGHTTOUCH, '_blank')
                          }}
                          fullWidth
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          data-test={INTEGRATIONS_HUBSPOT_TEST_ID}
                          title={translate('text_1727189568053s79ks5q07tr')}
                          subtitle={translate('text_1727189568053q2gpkjzpmxr')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Hubspot />}
                            </Avatar>
                          }
                          endContent={getEndContent({
                            showSparkles: !hasAccessToHubspotPremiumIntegration,
                            showConnectedBadge: hasHubspotIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasAccessToHubspotPremiumIntegration && hasHubspotIntegration,
                            generatePath(HUBSPOT_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          onClick={() => {
                            if (!hasAccessToHubspotPremiumIntegration) {
                              openPremiumWarningDialog({
                                title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                                description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                                mailtoSubject: translate('text_172718956805392syzumhdlm'),
                                mailtoBody: translate('text_1727189568053f91r4b3f4rl'),
                              })
                            } else if (hasHubspotIntegration) {
                              navigate(
                                generatePath(HUBSPOT_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddHubspotDialog()
                            }
                          }}
                          fullWidth
                        />
                      )}
                      <Selector
                        data-test={INTEGRATIONS_AGENT_STOREFRONT_TEST_ID}
                        fullWidth
                        title={translate('text_1795083825203aqsrrdi5tii')}
                        subtitle={translate('text_1795083825204u0cvlpt2mav')}
                        endContent={getEndContent({
                          showSparkles: !hasAccessToAgentStorefrontPremiumIntegration,
                          showConnectedBadge: hasAgentStorefrontIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasAccessToAgentStorefrontPremiumIntegration &&
                            hasAgentStorefrontIntegration,
                          generatePath(AGENT_STOREFRONT_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            {<AgentStorefront />}
                          </Avatar>
                        }
                        onClick={() => {
                          if (!hasAccessToAgentStorefrontPremiumIntegration) {
                            void openPremiumWarningDialog({
                              title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                              description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                              mailtoSubject: translate('text_1795083825205440vn60teym'),
                              mailtoBody: translate('text_1795083825206u05enrn2opg'),
                            })
                          } else if (hasAgentStorefrontIntegration || !canCreateIntegration) {
                            navigate(
                              generatePath(AGENT_STOREFRONT_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else {
                            openAddAgentStorefrontDialog()
                          }
                        }}
                      />
                      {!isProductCatalogEnabled && (
                        <Selector
                          data-test={INTEGRATIONS_NETSUITE_TEST_ID}
                          fullWidth
                          title={translate('text_661ff6e56ef7e1b7c542b239')}
                          subtitle={translate('text_661ff6e56ef7e1b7c542b245')}
                          endContent={getEndContent({
                            showSparkles: !hasAccessToNetsuitePremiumIntegration,
                            showConnectedBadge: hasNetsuiteIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasAccessToNetsuitePremiumIntegration && hasNetsuiteIntegration,
                            generatePath(NETSUITE_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Netsuite />}
                            </Avatar>
                          }
                          onClick={() => {
                            if (!hasAccessToNetsuitePremiumIntegration) {
                              openPremiumWarningDialog({
                                title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                                description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                                mailtoSubject: translate('text_661ff6e56ef7e1b7c542b220'),
                                mailtoBody: translate('text_661ff6e56ef7e1b7c542b238'),
                              })
                            } else if (hasNetsuiteIntegration) {
                              navigate(
                                generatePath(NETSUITE_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddNetsuiteDialog()
                            }
                          }}
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          data-test={INTEGRATIONS_SALESFORCE_TEST_ID}
                          fullWidth
                          title={translate('text_1731507195246vu9kt6xnhv6')}
                          subtitle={translate('text_1731507195246zr2p61vihmw')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Salesforce />}
                            </Avatar>
                          }
                          endContent={getEndContent({
                            showConnectedBadge: hasSalesforceIntegration,
                            showSparkles: !hasAccessToSalesforcePremiumIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasAccessToSalesforcePremiumIntegration && hasSalesforceIntegration,
                            generatePath(SALESFORCE_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          onClick={() => {
                            if (!hasAccessToSalesforcePremiumIntegration) {
                              openPremiumWarningDialog({
                                title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                                description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                                mailtoSubject: translate('text_173150719524652xb2nd3f7r'),
                                mailtoBody: translate('text_1731507195246xxr17pdnb7s'),
                              })
                            } else if (hasSalesforceIntegration) {
                              navigate(
                                generatePath(SALESFORCE_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddSalesforceDialog()
                            }
                          }}
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          data-test={INTEGRATIONS_SEGMENT_TEST_ID}
                          title={translate('text_641b42035d62fd004e07cdde')}
                          subtitle={translate('text_641b420ccd75240062f2386e')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Segment />}
                            </Avatar>
                          }
                          endContent={<Button icon="outside" variant="quaternary" />}
                          onClick={() => {
                            window.open(DOCUMENTATION_SEGMENT, '_blank')
                          }}
                          fullWidth
                        />
                      )}
                      <Selector
                        data-test={INTEGRATIONS_STRIPE_TEST_ID}
                        title={translate('text_62b1edddbf5f461ab971277d')}
                        subtitle={translate('text_62b1edddbf5f461ab9712795')}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            <Stripe />
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasStripeIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasStripeIntegration,
                          generatePath(STRIPE_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        onClick={() => {
                          if (hasStripeIntegration) {
                            navigate(
                              generatePath(STRIPE_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else {
                            const element = document.activeElement as HTMLElement

                            element.blur && element.blur()
                            openAddStripeDialog()
                          }
                        }}
                        fullWidth
                      />
                      <Selector
                        data-test={INTEGRATIONS_WHOP_TEST_ID}
                        title={translate('text_17969379157672lqjahn6hwg')}
                        subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                        icon={
                          <Avatar size="big" variant="connector-full" className="bg-white">
                            <Whop />
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasWhopIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasWhopIntegration,
                          generatePath(WHOP_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                          }),
                        )}
                        onClick={() => {
                          if (hasWhopIntegration) {
                            navigate(
                              generatePath(WHOP_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          } else if (canCreateIntegration) {
                            openAddWhopDialog()
                          }
                        }}
                        fullWidth
                      />
                      {!isProductCatalogEnabled && (
                        <Selector
                          fullWidth
                          title={translate('text_6672ebb8b1b50be550eccaf8')}
                          subtitle={translate('text_661ff6e56ef7e1b7c542b245')}
                          endContent={getEndContent({
                            showSparkles: !hasAccessToXeroPremiumIntegration,
                            showConnectedBadge: hasXeroIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasAccessToXeroPremiumIntegration && hasXeroIntegration,
                            generatePath(XERO_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              {<Xero />}
                            </Avatar>
                          }
                          onClick={() => {
                            if (!hasAccessToXeroPremiumIntegration) {
                              openPremiumWarningDialog({
                                title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                                description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                                mailtoSubject: translate('text_6672ebb8b1b50be550ecca09'),
                                mailtoBody: translate('text_6672ebb8b1b50be550ecca13'),
                              })
                            } else if (hasXeroIntegration) {
                              navigate(
                                generatePath(XERO_INTEGRATION_ROUTE, {
                                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                                }),
                              )
                            } else {
                              openAddXeroDialog()
                            }
                          }}
                        />
                      )}
                      {!isProductCatalogEnabled && (
                        <Selector
                          data-test={INTEGRATIONS_QUICKBOOKS_TEST_ID}
                          fullWidth
                          title={translate('text_179543424168937zditnx1d9')}
                          subtitle={translate('text_661ff6e56ef7e1b7c542b245')}
                          endContent={getEndContent({
                            showSparkles: !hasAccessToQuickbooksPremiumIntegration,
                            showConnectedBadge: hasQuickbooksIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasAccessToQuickbooksPremiumIntegration && hasQuickbooksIntegration,
                            generatePath(QUICKBOOKS_INTEGRATION_ROUTE, {
                              integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                            }),
                          )}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              <Quickbooks />
                            </Avatar>
                          }
                          onClick={() => {
                            if (!hasAccessToQuickbooksPremiumIntegration) {
                              void openPremiumWarningDialog({
                                title: translate('text_661ff6e56ef7e1b7c542b1ea'),
                                description: translate('text_661ff6e56ef7e1b7c542b1f6'),
                                mailtoSubject: translate('text_1797419729413vks97x7j3jh'),
                                mailtoBody: translate('text_17974197294131ycljjou1x5'),
                              })
                              return
                            }

                            if (!hasQuickbooksIntegration && canCreateIntegration) {
                              openAddQuickbooksDialog()
                              return
                            }

                            navigate(
                              generatePath(QUICKBOOKS_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                              }),
                            )
                          }}
                        />
                      )}
                    </SettingsListItem>
                  )}
                </SettingsListWrapper>
              </SettingsPaddedContainer>
            ),
          },
          {
            title: translate('text_173330340427732b341qnuny'),
            link: generatePath(INTEGRATIONS_ROUTE, {
              integrationGroup: IntegrationsTabsOptionsEnum.Community,
            }),
            match: [
              generatePath(INTEGRATIONS_ROUTE, {
                integrationGroup: IntegrationsTabsOptionsEnum.Community,
              }),
            ],
            content: (
              <SettingsPaddedContainer className="gap-8">
                <SettingsListWrapper>
                  <Alert type="warning">{translate('text_1736764955395763x9k5gqkj')}</Alert>
                  {isLoading ? (
                    <SettingsListItemLoadingSkeleton count={2} />
                  ) : (
                    <SettingsListItem>
                      {!isProductCatalogEnabled && (
                        <Selector
                          fullWidth
                          title={translate('text_639c334c3fa0e9c6ca3512b2')}
                          subtitle={translate('text_639c334c3fa0e9c6ca3512b4')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              <Airbyte />
                            </Avatar>
                          }
                          endContent={<Button icon="outside" variant="quaternary" />}
                          onClick={() => {
                            window.open(DOCUMENTATION_AIRBYTE, '_blank')
                          }}
                        />
                      )}
                      <Selector
                        fullWidth
                        title={translate('text_1727619878796wmgcntkfycn')}
                        subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            <Cashfree />
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasCashfreeIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasCashfreeIntegration,
                          generatePath(CASHFREE_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Community,
                          }),
                        )}
                        onClick={() => {
                          if (hasCashfreeIntegration) {
                            navigate(
                              generatePath(CASHFREE_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Community,
                              }),
                            )
                          } else {
                            openAddCashfreeDialog()
                          }
                        }}
                      />
                      <Selector
                        title={translate('text_1749724395108m0swrna0zt4')}
                        subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                        icon={
                          <Avatar size="big" variant="connector-full" className="bg-white">
                            <Flutterwave />
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasFlutterwaveIntegration,
                        })}
                        hoverActions={getHoverActions(
                          hasFlutterwaveIntegration,
                          FLUTTERWAVE_INTEGRATION_ROUTE,
                        )}
                        onClick={() => {
                          if (hasFlutterwaveIntegration) {
                            navigate(FLUTTERWAVE_INTEGRATION_ROUTE)
                          } else {
                            const element = document.activeElement as HTMLElement

                            element.blur && element.blur()
                            openAddFlutterwaveDialog()
                          }
                        }}
                        fullWidth
                      />
                      <Selector
                        fullWidth
                        title={translate('text_657078c28394d6b1ae1b9713')}
                        subtitle={translate('text_657078c28394d6b1ae1b971f')}
                        icon={
                          <Avatar size="big" variant="connector-full">
                            {<LagoTaxManagement />}
                          </Avatar>
                        }
                        endContent={getEndContent({
                          showConnectedBadge: hasTaxManagement,
                        })}
                        hoverActions={getHoverActions(
                          hasTaxManagement,
                          generatePath(TAX_MANAGEMENT_INTEGRATION_ROUTE, {
                            integrationGroup: IntegrationsTabsOptionsEnum.Community,
                          }),
                        )}
                        onClick={() => {
                          if (hasTaxManagement) {
                            navigate(
                              generatePath(TAX_MANAGEMENT_INTEGRATION_ROUTE, {
                                integrationGroup: IntegrationsTabsOptionsEnum.Community,
                              }),
                            )
                          } else {
                            openAddLagoTaxManagementDialog()
                          }
                        }}
                      />
                      {showMoneyhash && (
                        <Selector
                          data-test={INTEGRATIONS_MONEYHASH_TEST_ID}
                          title={translate('text_1733427981129n3wxjui0bex')}
                          subtitle={translate('text_634ea0ecc6147de10ddb6631')}
                          icon={
                            <Avatar size="big" variant="connector-full">
                              <Moneyhash />
                            </Avatar>
                          }
                          endContent={getEndContent({
                            showConnectedBadge: hasMoneyhashIntegration,
                          })}
                          hoverActions={getHoverActions(
                            hasMoneyhashIntegration,
                            MONEYHASH_INTEGRATION_ROUTE,
                          )}
                          onClick={() => {
                            if (hasMoneyhashIntegration) {
                              navigate(MONEYHASH_INTEGRATION_ROUTE)
                            } else {
                              const element = document.activeElement as HTMLElement

                              element.blur && element.blur()
                              openAddMoneyhashDialog()
                            }
                          }}
                          fullWidth
                        />
                      )}
                    </SettingsListItem>
                  )}
                </SettingsListWrapper>
              </SettingsPaddedContainer>
            ),
          },
        ]}
      />

      <>{activeTabContent}</>
    </>
  )
}

export default Integrations
