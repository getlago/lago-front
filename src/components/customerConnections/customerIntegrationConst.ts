import { IntegrationTypeEnum, ProviderTypeEnum } from '~/generated/graphql'

import { ConnectionCategory } from './types'

/**
 * Reserved code of the null-provider manual payment connection, mirroring the
 * backend's `PaymentProviderCustomers::BaseCustomer::MANUAL_CODE`. It is a plain
 * string on `ProviderCustomer.code`, not a GraphQL enum, so it has to be
 * duplicated here. The backend also prepends a NON-persisted manual placeholder
 * (id "<customerId>-manual") to `paymentProviderCustomers` when the customer has
 * no persisted manual row.
 */
export const MANUAL_CONNECTION_CODE = 'lago_manual'

/** Category of each integration-customer type (payment providers are not integrations) */
export const INTEGRATION_TYPE_TO_CATEGORY: Partial<
  Record<IntegrationTypeEnum, ConnectionCategory>
> = {
  [IntegrationTypeEnum.Netsuite]: ConnectionCategory.Accounting,
  [IntegrationTypeEnum.Xero]: ConnectionCategory.Accounting,
  [IntegrationTypeEnum.Quickbooks]: ConnectionCategory.Accounting,
  [IntegrationTypeEnum.Anrok]: ConnectionCategory.Tax,
  [IntegrationTypeEnum.Avalara]: ConnectionCategory.Tax,
  [IntegrationTypeEnum.Fonoa]: ConnectionCategory.Tax,
  [IntegrationTypeEnum.Hubspot]: ConnectionCategory.Crm,
  [IntegrationTypeEnum.Salesforce]: ConnectionCategory.Crm,
}

type IntegrationCustomerCapabilities = {
  providerCustomer: boolean
  syncsOnFirstInvoice: boolean
  connectionCode: boolean
}

const DEFAULT_INTEGRATION_CUSTOMER_CAPABILITIES: IntegrationCustomerCapabilities = {
  providerCustomer: true,
  syncsOnFirstInvoice: false,
  connectionCode: true,
}

const INTEGRATION_CUSTOMER_CAPABILITIES: Partial<
  Record<IntegrationTypeEnum, Partial<IntegrationCustomerCapabilities>>
> = {
  [IntegrationTypeEnum.Anrok]: { syncsOnFirstInvoice: true },
  // Fonoa has no customer record: a link only records that the customer uses Fonoa for taxes.
  // The API sets its code to the integration code and ignores a code input.
  [IntegrationTypeEnum.Fonoa]: { providerCustomer: false, connectionCode: false },
}

const INTEGRATION_TYPES: ReadonlySet<string> = new Set(Object.values(IntegrationTypeEnum))

/** Narrows a provider type that can also be a payment provider type */
export const isIntegrationType = (type?: string | null): type is IntegrationTypeEnum =>
  !!type && INTEGRATION_TYPES.has(type)

export const getIntegrationCustomerCapabilities = (
  integrationType?: IntegrationTypeEnum | null,
): IntegrationCustomerCapabilities => ({
  ...DEFAULT_INTEGRATION_CUSTOMER_CAPABILITIES,
  ...(integrationType ? INTEGRATION_CUSTOMER_CAPABILITIES[integrationType] : undefined),
})

/**
 * Providers and integrations with no provider-customer mapping (no customer id, no sync):
 * every surface dealing with that id has to skip them.
 */
export const PROVIDERS_WITHOUT_CUSTOMER_MAPPING: ReadonlySet<string> = new Set<string>([
  ProviderTypeEnum.Cashfree,
  ProviderTypeEnum.Flutterwave,
  ...Object.values(IntegrationTypeEnum).filter(
    (integrationType) => !getIntegrationCustomerCapabilities(integrationType).providerCustomer,
  ),
])

export const integrationTypeToTypename: Partial<Record<IntegrationTypeEnum, string>> = {
  // Account integrations
  [IntegrationTypeEnum.Netsuite]: 'NetsuiteIntegration',
  [IntegrationTypeEnum.Xero]: 'XeroIntegration',
  [IntegrationTypeEnum.Quickbooks]: 'QuickbooksIntegration',
  // Tax integrations
  [IntegrationTypeEnum.Anrok]: 'AnrokIntegration',
  [IntegrationTypeEnum.Avalara]: 'AvalaraIntegration',
  [IntegrationTypeEnum.Fonoa]: 'FonoaIntegration',
  // CRM integrations
  [IntegrationTypeEnum.Hubspot]: 'HubspotIntegration',
  [IntegrationTypeEnum.Salesforce]: 'SalesforceIntegration',
}
