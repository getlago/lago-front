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
  editable: boolean
}

const DEFAULT_INTEGRATION_CUSTOMER_CAPABILITIES: IntegrationCustomerCapabilities = {
  providerCustomer: true,
  syncsOnFirstInvoice: false,
  editable: true,
}

// Keyed by string so that a payment provider type can be looked up too (it gets the defaults)
const INTEGRATION_CUSTOMER_CAPABILITIES: Partial<
  Record<string, Partial<IntegrationCustomerCapabilities>>
> = {
  [IntegrationTypeEnum.Anrok]: { syncsOnFirstInvoice: true },
  // Fonoa has no customer record: a link only records that the customer uses Fonoa for taxes
  [IntegrationTypeEnum.Fonoa]: { providerCustomer: false, editable: false },
}

export const getIntegrationCustomerCapabilities = (
  integrationType?: string | null,
): IntegrationCustomerCapabilities => ({
  ...DEFAULT_INTEGRATION_CUSTOMER_CAPABILITIES,
  ...(integrationType ? INTEGRATION_CUSTOMER_CAPABILITIES[integrationType] : undefined),
})

/**
 * Payment providers with no provider-customer mapping: they neither accept an
 * existing provider customer id nor sync one back, so the id is always empty
 * for them and every surface dealing with it has to skip them.
 */
export const PROVIDERS_WITHOUT_CUSTOMER_MAPPING: ReadonlySet<ProviderTypeEnum> = new Set([
  ProviderTypeEnum.Cashfree,
  ProviderTypeEnum.Flutterwave,
])

export const integrationTypeToTypename: Partial<Record<IntegrationTypeEnum, string>> = {
  // Account integrations
  [IntegrationTypeEnum.Netsuite]: 'NetsuiteIntegration',
  [IntegrationTypeEnum.Xero]: 'XeroIntegration',
  [IntegrationTypeEnum.Quickbooks]: 'QuickbooksIntegration',
  // Tax integrations
  [IntegrationTypeEnum.Anrok]: 'AnrokIntegration',
  [IntegrationTypeEnum.Avalara]: 'AvalaraIntegration',
  // CRM integrations
  [IntegrationTypeEnum.Hubspot]: 'HubspotIntegration',
  [IntegrationTypeEnum.Salesforce]: 'SalesforceIntegration',
}
