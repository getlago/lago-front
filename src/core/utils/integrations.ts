type Integration = { __typename?: string; id?: string }
type IntegrationCollection = Integration[] | undefined

export function getConnectedIntegration<T extends Integration>(
  collection: IntegrationCollection,
  typename: string,
  integrationId: string | undefined | null,
): T | undefined {
  if (!collection || typeof integrationId !== 'string') return undefined
  return collection.find((i) => i.__typename === typename && (i as T).id === integrationId) as
    T | undefined
}

type CustomerAccountingLinks = {
  netsuiteCustomer?: unknown
  xeroCustomer?: unknown
  integrationCustomers?: Array<{ __typename?: string; integrationId?: string | null }> | null
}

// A synced document's external id comes from one accounting connection without saying which, so
// QuickBooks is only trusted when it is the customer's only accounting connection.
export const getQuickbooksOnlyIntegrationId = (customer?: CustomerAccountingLinks | null) => {
  if (!customer || customer.netsuiteCustomer || customer.xeroCustomer) return undefined

  return (
    customer.integrationCustomers?.find((link) => link.__typename === 'QuickbooksCustomer')
      ?.integrationId ?? undefined
  )
}
