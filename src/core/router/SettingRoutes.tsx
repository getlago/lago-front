import { FeatureFlagEnum } from '~/generated/graphql'

import { CustomRouteObject } from './types'
import { lazyLoad } from './utils'

// ----------- Layouts -----------
const Settings = lazyLoad(() => import('~/layouts/SettingsNavLayout'))

// ----------- Pages -----------

const BillingEntity = lazyLoad(() => import('~/pages/settings/BillingEntity/BillingEntity'))
const BillingEntityCreateEdit = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/BillingEntityCreateEdit'),
)
const BillingEntityEmailScenarios = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/BillingEntityEmailScenarios'),
)
const BillingEntityEmailScenariosConfig = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/BillingEntityEmailScenariosConfig'),
)
const BillingEntityInvoiceSettings = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/BillingEntityInvoiceSettings'),
)
const BillingEntityDunningCampaigns = lazyLoad(
  () =>
    import('~/pages/settings/BillingEntity/sections/dunning-campaigns/BillingEntityDunningCampaigns'),
)
const BillingEntityGeneral = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/general/BillingEntityGeneral'),
)
const BillingEntityInvoiceCustomSections = lazyLoad(
  () =>
    import('~/pages/settings/BillingEntity/sections/invoice-custom-sections/BillingEntityInvoiceCustomSections'),
)
const BillingEntityTaxesSettings = lazyLoad(
  () => import('~/pages/settings/BillingEntity/sections/taxes/BillingEntityTaxesSettings'),
)
const InvoiceSections = lazyLoad(() => import('~/pages/settings/Invoices/InvoiceSections'))
const SettingsHomePage = lazyLoad(() => import('~/pages/settings/SettingsHomePage'))
const CreateInvoiceCustomSection = lazyLoad(
  () => import('~/pages/settings/Invoices/CreateCustomSection'),
)

const TaxesSettings = lazyLoad(() => import('~/pages/settings/TaxesSettings'))
const GovernanceSettings = lazyLoad(() => import('~/pages/settings/governance/GovernanceSettings'))
const BillingSettings = lazyLoad(() => import('~/pages/settings/billing/BillingSettings'))
const BillingPlanDetails = lazyLoad(() => import('~/pages/settings/billing/BillingPlanDetails'))
const OrganizationGeneralSettings = lazyLoad(
  () => import('~/pages/settings/OrganizationGeneralSettings/OrganizationGeneralSettings'),
)
const Integrations = lazyLoad(() => import('~/pages/settings/Integrations'))

const AnrokIntegrationDetails = lazyLoad(() => import('~/pages/settings/AnrokIntegrationDetails'))
const AnrokIntegrations = lazyLoad(() => import('~/pages/settings/AnrokIntegrations'))
const AvalaraIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/AvalaraIntegrationDetails'),
)
const AvalaraIntegrations = lazyLoad(() => import('~/pages/settings/AvalaraIntegrations'))
const FonoaIntegrationDetails = lazyLoad(() => import('~/pages/settings/FonoaIntegrationDetails'))
const FonoaIntegrations = lazyLoad(() => import('~/pages/settings/FonoaIntegrations'))
const AgentStorefrontIntegrations = lazyLoad(
  () => import('~/pages/settings/AgentStorefrontIntegrations'),
)
const AgentStorefrontIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/AgentStorefrontIntegrationDetails'),
)
const AdyenIntegrations = lazyLoad(() => import('~/pages/settings/AdyenIntegrations'))
const NetsuiteIntegrations = lazyLoad(() => import('~/pages/settings/NetsuiteIntegrations'))
const AdyenIntegrationDetails = lazyLoad(() => import('~/pages/settings/AdyenIntegrationDetails'))
const HubspotIntegrations = lazyLoad(() => import('~/pages/settings/HubspotIntegrations'))
const HubspotIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/HubspotIntegrationDetails'),
)
const NetsuiteIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/NetsuiteIntegrationDetails'),
)
const SalesforceIntegrations = lazyLoad(() => import('~/pages/settings/SalesforceIntegrations'))
const SalesforceIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/SalesforceIntegrationDetails'),
)
const StripeIntegrations = lazyLoad(() => import('~/pages/settings/StripeIntegrations'))
const StripeIntegrationDetails = lazyLoad(() => import('~/pages/settings/StripeIntegrationDetails'))
const X402Integrations = lazyLoad(() => import('~/pages/settings/X402Integrations'))
const X402IntegrationDetails = lazyLoad(() => import('~/pages/settings/X402IntegrationDetails'))
const CashfreeIntegrations = lazyLoad(() => import('~/pages/settings/CashfreeIntegrations'))
const CashfreeIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/CashfreeIntegrationDetails'),
)
const MoneyhashIntegrations = lazyLoad(() => import('~/pages/settings/MoneyhashIntegrations'))
const MoneyhashIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/MoneyhashIntegrationDetails'),
)
const FlutterwaveIntegrations = lazyLoad(() => import('~/pages/settings/FlutterwaveIntegrations'))
const FlutterwaveIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/FlutterwaveIntegrationDetails'),
)
const WhopIntegrations = lazyLoad(() => import('~/pages/settings/WhopIntegrations'))
const WhopIntegrationDetails = lazyLoad(() => import('~/pages/settings/WhopIntegrationDetails'))
const GocardlessIntegrationOauthCallback = lazyLoad(
  () => import('~/pages/settings/GocardlessIntegrationOauthCallback'),
)
const GocardlessIntegrations = lazyLoad(() => import('~/pages/settings/GocardlessIntegrations'))
const GocardlessIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/GocardlessIntegrationDetails'),
)
const TaxManagementIntegration = lazyLoad(
  () => import('~/pages/settings/LagoTaxManagementIntegration'),
)
const QuickbooksIntegrations = lazyLoad(() => import('~/pages/settings/QuickbooksIntegrations'))
const QuickbooksIntegrationDetails = lazyLoad(
  () => import('~/pages/settings/QuickbooksIntegrationDetails'),
)
const XeroIntegrations = lazyLoad(() => import('~/pages/settings/XeroIntegrations'))
const XeroIntegrationDetails = lazyLoad(() => import('~/pages/settings/XeroIntegrationDetails'))
const DunningsSettings = lazyLoad(() => import('~/pages/settings/Dunnings/Dunnings'))
const CreateDunning = lazyLoad(() => import('~/pages/settings/Dunnings/CreateDunning'))
const CreatePricingUnit = lazyLoad(() => import('~/pages/settings/Invoices/CreatePricingUnit'))

const TeamAndSecurity = lazyLoad(() => import('~/pages/settings/teamAndSecurity/TeamAndSecurity'))

const RoleDetails = lazyLoad(
  () => import('~/pages/settings/teamAndSecurity/roles/roleDetails/RoleDetails'),
)
const RoleCreateEdit = lazyLoad(
  () => import('~/pages/settings/teamAndSecurity/roles/roleCreateEdit/RoleCreateEdit'),
)

const OktaAuthenticationDetails = lazyLoad(
  () => import('~/pages/settings/teamAndSecurity/authentication/OktaAuthenticationDetails'),
)

const EntraIdAuthenticationDetails = lazyLoad(
  () => import('~/pages/settings/teamAndSecurity/authentication/EntraIdAuthenticationDetails'),
)

// ----------- Routes -----------
export const SETTINGS_ROUTE = '/settings'
export const INVOICE_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/invoice-sections`
export const TAXES_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/taxes`
export const GOVERNANCE_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/governance`
export const GOVERNANCE_SETTINGS_TAB_ROUTE = `${GOVERNANCE_SETTINGS_ROUTE}/:tab`
export const BILLING_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/billing`
export const BILLING_SETTINGS_TAB_ROUTE = `${BILLING_SETTINGS_ROUTE}/:tab`
export const BILLING_PLAN_DETAILS_ROUTE = `${BILLING_SETTINGS_ROUTE}/plan/details`
export const GENERAL_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/general`
const ROOT_INTEGRATIONS_ROUTE = `${SETTINGS_ROUTE}/integrations`

export const INTEGRATIONS_ROUTE = `${ROOT_INTEGRATIONS_ROUTE}/:integrationGroup`
export const FULL_INTEGRATIONS_ROUTE = `${ROOT_INTEGRATIONS_ROUTE}/:integrationGroup/:tab`
export const FULL_INTEGRATIONS_ROUTE_ID = `${ROOT_INTEGRATIONS_ROUTE}/:integrationGroup/:tab/:id`
export const ANROK_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/anrok`
export const ANROK_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/anrok/:integrationId/:tab`
export const AVALARA_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/avalara`
export const AVALARA_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/avalara/:integrationId/:tab`
export const FONOA_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/fonoa`
export const FONOA_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/fonoa/:integrationId/:tab`
export const AGENT_STOREFRONT_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/agent-storefront`
export const AGENT_STOREFRONT_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/agent-storefront/:integrationId`
export const ADYEN_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/adyen`
export const ADYEN_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/adyen/:integrationId`
export const HUBSPOT_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/hubspot`
export const HUBSPOT_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/hubspot/:integrationId`
export const NETSUITE_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/netsuite`
export const NETSUITE_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/netsuite/:integrationId/:tab`
export const SALESFORCE_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/salesforce`
export const SALESFORCE_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/salesforce/:integrationId`
export const STRIPE_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/stripe`
export const STRIPE_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/stripe/:integrationId`
export const STRIPE_INTEGRATION_DETAILS_TAB_ROUTE = `${STRIPE_INTEGRATION_DETAILS_ROUTE}/:tab`
export const X402_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/coinbase`
export const X402_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/coinbase/:integrationId`
export const CASHFREE_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/cashfree`
export const CASHFREE_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/cashfree/:integrationId`
export const MONEYHASH_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/moneyhash`
export const MONEYHASH_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/moneyhash/:integrationId`
export const FLUTTERWAVE_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/flutterwave`
export const FLUTTERWAVE_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/flutterwave/:integrationId`
export const WHOP_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/whop`
export const WHOP_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/whop/:integrationId`
export const GOCARDLESS_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/gocardless`
const GOCARDLESS_INTEGRATION_OAUTH_CALLBACK_ROUTE = `${ROOT_INTEGRATIONS_ROUTE}/gocardless/callback`

export const GOCARDLESS_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/gocardless/:integrationId`
export const TAX_MANAGEMENT_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/lago-tax-management`

export const QUICKBOOKS_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/quickbooks`
export const QUICKBOOKS_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/quickbooks/:integrationId/:tab`
export const XERO_INTEGRATION_ROUTE = `${INTEGRATIONS_ROUTE}/xero`
export const XERO_INTEGRATION_DETAILS_ROUTE = `${INTEGRATIONS_ROUTE}/xero/:integrationId/:tab`
export const DUNNINGS_SETTINGS_ROUTE = `${SETTINGS_ROUTE}/dunnings`

const BILLING_ENTITY_BASE = `${SETTINGS_ROUTE}/billing-entity`
const BILLING_ENTITY_BASE_WITH_CODE = `${BILLING_ENTITY_BASE}/:billingEntityCode`

export const BILLING_ENTITY_ROUTE = BILLING_ENTITY_BASE_WITH_CODE
export const BILLING_ENTITY_GENERAL_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/general`
export const BILLING_ENTITY_EMAIL_SCENARIOS_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/email-scenarios`
export const BILLING_ENTITY_EMAIL_SCENARIOS_CONFIG_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/email-scenarios/:type`
export const BILLING_ENTITY_DUNNING_CAMPAIGNS_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/dunning-campaigns`
export const BILLING_ENTITY_INVOICE_SETTINGS_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/invoice-settings`
export const BILLING_ENTITY_INVOICE_CUSTOM_SECTIONS_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/invoice-custom-sections`
export const BILLING_ENTITY_TAXES_SETTINGS_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/taxes`

export const TEAM_AND_SECURITY_ROOT_ROUTE = `${SETTINGS_ROUTE}/team-and-security`

const ROOT_ROLES_ROUTE = `${TEAM_AND_SECURITY_ROOT_ROUTE}/roles`

export const ROLE_DETAILS_ROUTE = `${ROOT_ROLES_ROUTE}/:roleId`
export const ROLE_CREATE_ROUTE = `${ROOT_ROLES_ROUTE}/create`
export const ROLE_EDIT_ROUTE = `${ROOT_ROLES_ROUTE}/:roleId/edit`

export const AUTHENTICATION_ROUTE = `${TEAM_AND_SECURITY_ROOT_ROUTE}/authentication`
export const OKTA_AUTHENTICATION_ROUTE = `${AUTHENTICATION_ROUTE}/okta/:integrationId`
export const ENTRA_ID_AUTHENTICATION_ROUTE = `${AUTHENTICATION_ROUTE}/entra/:integrationId`

export const TEAM_AND_SECURITY_GROUP_ROUTE = `${TEAM_AND_SECURITY_ROOT_ROUTE}/:group`
export const TEAM_AND_SECURITY_TAB_ROUTE = `${TEAM_AND_SECURITY_GROUP_ROUTE}/:tab`

/**
 * Creation routes
 */
export const BILLING_ENTITY_CREATE_ROUTE = `${BILLING_ENTITY_BASE}/create`
export const BILLING_ENTITY_UPDATE_ROUTE = `${BILLING_ENTITY_BASE_WITH_CODE}/edit`
export const CREATE_DUNNING_ROUTE = `${SETTINGS_ROUTE}/dunnings/create`
export const UPDATE_DUNNING_ROUTE = `${SETTINGS_ROUTE}/dunnings/:campaignId/edit`
export const CREATE_INVOICE_CUSTOM_SECTION = `${INVOICE_SETTINGS_ROUTE}/custom-section/create`
export const EDIT_INVOICE_CUSTOM_SECTION = `${INVOICE_SETTINGS_ROUTE}/custom-section/:sectionId/edit`
export const CREATE_PRICING_UNIT = `${INVOICE_SETTINGS_ROUTE}/pricing-unit/create`
export const EDIT_PRICING_UNIT = `${INVOICE_SETTINGS_ROUTE}/pricing-unit/:pricingUnitId/edit`

export const settingsObjectCreationRoutes: CustomRouteObject[] = [
  {
    path: [CREATE_DUNNING_ROUTE, UPDATE_DUNNING_ROUTE],
    private: true,
    element: <CreateDunning />,
    permissionsOr: ['dunningCampaignsCreate', 'dunningCampaignsUpdate'],
    hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
  },
  {
    path: [CREATE_INVOICE_CUSTOM_SECTION, EDIT_INVOICE_CUSTOM_SECTION],
    private: true,
    element: <CreateInvoiceCustomSection />,
    permissionsOr: ['invoiceCustomSectionsCreate', 'invoiceCustomSectionsUpdate'],
  },
  {
    path: [BILLING_ENTITY_CREATE_ROUTE, BILLING_ENTITY_UPDATE_ROUTE],
    private: true,
    element: <BillingEntityCreateEdit />,
    permissionsOr: ['billingEntitiesCreate', 'billingEntitiesUpdate'],
  },
  {
    path: [CREATE_PRICING_UNIT, EDIT_PRICING_UNIT],
    private: true,
    element: <CreatePricingUnit />,
    permissionsOr: ['pricingUnitsCreate', 'pricingUnitsUpdate'],
  },
  {
    path: [ROLE_CREATE_ROUTE, ROLE_EDIT_ROUTE],
    private: true,
    element: <RoleCreateEdit />,
    permissionsOr: ['rolesCreate', 'rolesUpdate'],
  },
]

export const settingRoutes: CustomRouteObject[] = [
  {
    private: true,
    element: <Settings />,
    children: [
      {
        path: SETTINGS_ROUTE,
        private: true,
        element: <SettingsHomePage />,
      },
      {
        path: [INVOICE_SETTINGS_ROUTE],
        private: true,
        element: <InvoiceSections />,
        permissions: ['organizationInvoicesView'],
      },
      {
        path: [TAXES_SETTINGS_ROUTE],
        private: true,
        element: <TaxesSettings />,
        permissions: ['organizationTaxesView'],
      },
      {
        path: [GOVERNANCE_SETTINGS_ROUTE, GOVERNANCE_SETTINGS_TAB_ROUTE],
        private: true,
        element: <GovernanceSettings />,
        permissions: ['usageAttributionTypesView'],
        featureFlag: FeatureFlagEnum.AccountTree,
        requiresUsageGovernance: true,
      },
      {
        path: [BILLING_SETTINGS_ROUTE, BILLING_SETTINGS_TAB_ROUTE],
        private: true,
        element: <BillingSettings />,
      },
      {
        path: BILLING_PLAN_DETAILS_ROUTE,
        private: true,
        element: <BillingPlanDetails />,
      },
      {
        path: [GENERAL_SETTINGS_ROUTE],
        private: true,
        element: <OrganizationGeneralSettings />,
        permissions: ['organizationView'],
      },
      {
        path: INTEGRATIONS_ROUTE,
        private: true,
        element: <Integrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: OKTA_AUTHENTICATION_ROUTE,
        private: true,
        element: <OktaAuthenticationDetails />,
        permissions: ['organizationIntegrationsView', 'authenticationMethodsView'],
      },
      {
        path: ENTRA_ID_AUTHENTICATION_ROUTE,
        private: true,
        element: <EntraIdAuthenticationDetails />,
        permissions: ['organizationIntegrationsView', 'authenticationMethodsView'],
      },
      {
        path: ANROK_INTEGRATION_ROUTE,
        private: true,
        element: <AnrokIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: ANROK_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <AnrokIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: ADYEN_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <AdyenIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: ADYEN_INTEGRATION_ROUTE,
        private: true,
        element: <AdyenIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: AVALARA_INTEGRATION_ROUTE,
        private: true,
        element: <AvalaraIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: AVALARA_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <AvalaraIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: FONOA_INTEGRATION_ROUTE,
        private: true,
        element: <FonoaIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: FONOA_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <FonoaIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: AGENT_STOREFRONT_INTEGRATION_ROUTE,
        private: true,
        element: <AgentStorefrontIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: AGENT_STOREFRONT_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <AgentStorefrontIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },

      {
        path: HUBSPOT_INTEGRATION_ROUTE,
        private: true,
        element: <HubspotIntegrations />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: HUBSPOT_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <HubspotIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: NETSUITE_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <NetsuiteIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: NETSUITE_INTEGRATION_ROUTE,
        private: true,
        element: <NetsuiteIntegrations />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: SALESFORCE_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <SalesforceIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: SALESFORCE_INTEGRATION_ROUTE,
        private: true,
        element: <SalesforceIntegrations />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: STRIPE_INTEGRATION_ROUTE,
        private: true,
        element: <StripeIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: [STRIPE_INTEGRATION_DETAILS_ROUTE, STRIPE_INTEGRATION_DETAILS_TAB_ROUTE],
        private: true,
        element: <StripeIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: X402_INTEGRATION_ROUTE,
        private: true,
        element: <X402Integrations />,
        permissions: ['organizationIntegrationsView'],
        featureFlag: FeatureFlagEnum.X402Payments,
        premium: true,
      },
      {
        path: X402_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <X402IntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        featureFlag: FeatureFlagEnum.X402Payments,
        premium: true,
      },
      {
        path: GOCARDLESS_INTEGRATION_OAUTH_CALLBACK_ROUTE,
        private: true,
        element: <GocardlessIntegrationOauthCallback />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: CASHFREE_INTEGRATION_ROUTE,
        private: true,
        element: <CashfreeIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: CASHFREE_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <CashfreeIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: MONEYHASH_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <MoneyhashIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: MONEYHASH_INTEGRATION_ROUTE,
        private: true,
        element: <MoneyhashIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: FLUTTERWAVE_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <FlutterwaveIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: FLUTTERWAVE_INTEGRATION_ROUTE,
        private: true,
        element: <FlutterwaveIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: WHOP_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <WhopIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: WHOP_INTEGRATION_ROUTE,
        private: true,
        element: <WhopIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: GOCARDLESS_INTEGRATION_ROUTE,
        private: true,
        element: <GocardlessIntegrations />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: GOCARDLESS_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <GocardlessIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: TAX_MANAGEMENT_INTEGRATION_ROUTE,
        private: true,
        element: <TaxManagementIntegration />,
        permissions: ['organizationIntegrationsView'],
      },
      {
        path: QUICKBOOKS_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <QuickbooksIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: QUICKBOOKS_INTEGRATION_ROUTE,
        private: true,
        element: <QuickbooksIntegrations />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: XERO_INTEGRATION_DETAILS_ROUTE,
        private: true,
        element: <XeroIntegrationDetails />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: XERO_INTEGRATION_ROUTE,
        private: true,
        element: <XeroIntegrations />,
        permissions: ['organizationIntegrationsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: DUNNINGS_SETTINGS_ROUTE,
        private: true,
        element: <DunningsSettings />,
        permissions: ['dunningCampaignsView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: [BILLING_ENTITY_ROUTE, BILLING_ENTITY_BASE],
        private: true,
        element: <BillingEntity />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_GENERAL_ROUTE,
        private: true,
        element: <BillingEntityGeneral />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_EMAIL_SCENARIOS_ROUTE,
        private: true,
        element: <BillingEntityEmailScenarios />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_EMAIL_SCENARIOS_CONFIG_ROUTE,
        private: true,
        element: <BillingEntityEmailScenariosConfig />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_DUNNING_CAMPAIGNS_ROUTE,
        private: true,
        element: <BillingEntityDunningCampaigns />,
        permissions: ['billingEntitiesView'],
        hiddenWithFeatureFlag: FeatureFlagEnum.ProductCatalog,
      },
      {
        path: BILLING_ENTITY_INVOICE_SETTINGS_ROUTE,
        private: true,
        element: <BillingEntityInvoiceSettings />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_INVOICE_CUSTOM_SECTIONS_ROUTE,
        private: true,
        element: <BillingEntityInvoiceCustomSections />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: BILLING_ENTITY_TAXES_SETTINGS_ROUTE,
        private: true,
        element: <BillingEntityTaxesSettings />,
        permissions: ['billingEntitiesView'],
      },
      {
        path: ROLE_DETAILS_ROUTE,
        private: true,
        element: <RoleDetails />,
        permissions: ['rolesView'],
      },
      {
        path: [
          TEAM_AND_SECURITY_ROOT_ROUTE,
          TEAM_AND_SECURITY_GROUP_ROUTE,
          TEAM_AND_SECURITY_TAB_ROUTE,
        ],
        private: true,
        element: <TeamAndSecurity />,
        permissionsOr: [
          'organizationMembersView',
          'rolesView',
          'authenticationMethodsView',
          'securityLogsView',
        ],
      },
    ],
  },
  ...settingsObjectCreationRoutes,
]
