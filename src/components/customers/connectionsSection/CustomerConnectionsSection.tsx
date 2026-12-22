import { gql } from '@apollo/client'
import { useMemo, useState } from 'react'

import { AddConnectionMenu } from '~/components/customerConnections/AddConnectionMenu'
import { ConnectionDrawerProviderContent } from '~/components/customerConnections/ConnectionDrawerProviderContent'
import {
  hasPersistedPaymentMapping,
  isConnectionProviderPersisted,
} from '~/components/customerConnections/connectionLockRules'
import {
  ConnectionFormValues,
  CustomerConnectionDrawer,
  CustomerConnectionDrawerFormApi,
} from '~/components/customerConnections/CustomerConnectionDrawer'
import {
  CustomerConnectionRow,
  CustomerConnectionsList,
} from '~/components/customerConnections/CustomerConnectionsList'
import { getIntegrationCustomerCapabilities } from '~/components/customerConnections/customerIntegrationConst'
import { getConnectionRowId } from '~/components/customerConnections/getConnectionRowId'
import { ConnectionCategory } from '~/components/customerConnections/types'
import { useConnectionOptions } from '~/components/customerConnections/useConnectionOptions'
import { useCustomerConnectionDrawer } from '~/components/customerConnections/useCustomerConnectionDrawer'
import { ConnectionDetailsPanel } from '~/components/customers/connectionsSection/ConnectionDetailsPanel'
import {
  CONNECTION_DETAILS_EDIT_TEST_ID,
  CUSTOMER_CONNECTIONS_SECTION_TEST_ID,
} from '~/components/customers/connectionsSection/constants'
import { PaymentConnectionPaymentMethods } from '~/components/customers/connectionsSection/PaymentConnectionPaymentMethods'
import { useCustomerConnectionRows } from '~/components/customers/connectionsSection/useCustomerConnectionRows'
import { useCustomerConnectionsPersistence } from '~/components/customers/connectionsSection/useCustomerConnectionsPersistence'
import {
  getIntegrationCustomerForCategory,
  getProviderPaymentConnection,
} from '~/components/customers/connectionsSection/utils'
import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { PageSectionTitle } from '~/components/layouts/Section'
import {
  CustomerDetailsFragment,
  FeatureFlagEnum,
  ProviderPaymentMethodsEnum,
  useIntegrationsListForCustomerMainInfosQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import EmptyImage from '~/public/images/maneki/empty.svg'
import { tw } from '~/styles/utils'

gql`
  query integrationsListForCustomerMainInfos($limit: Int) {
    integrations(limit: $limit) {
      collection {
        ... on NetsuiteIntegration {
          __typename
          id
          name
          accountId
        }
        ... on AnrokIntegration {
          __typename
          id
          name
          apiKey
          externalAccountId
        }
        ... on AvalaraIntegration {
          __typename
          id
          name
          accountId
        }
        ... on XeroIntegration {
          __typename
          id
          name
        }
        ... on QuickbooksIntegration {
          __typename
          id
          name
          sandbox
        }
        ... on HubspotIntegration {
          __typename
          id
          name
          portalId
        }
        ... on SalesforceIntegration {
          __typename
          id
          name
          instanceId
        }
      }
    }
  }
`

type CustomerConnectionsSectionProps = {
  customer: CustomerDetailsFragment
}

/**
 * "Connections to external apps" — the customer-information master-detail:
 * category-grouped connection list on the left, settings of the selected
 * connection on the right, and the payment-methods block scoped to the
 * payment connection. Add / edit / delete persist immediately through the
 * dedicated per-connection mutations (useCustomerConnectionsPersistence).
 */
export const CustomerConnectionsSection = ({ customer }: CustomerConnectionsSectionProps) => {
  const { translate } = useInternationalization()
  const centralizedDialog = useCentralizedDialog()

  const connectionOptions = useConnectionOptions()
  const { hasFeatureFlag } = useOrganizationInfos()
  const isMultiConnectionEnabled = hasFeatureFlag(FeatureFlagEnum.MultiConnection)

  const { drawerRef, openCreate, openEdit } = useCustomerConnectionDrawer()
  const { saveConnection, deleteConnection, setConnectionAsDefault } =
    useCustomerConnectionsPersistence({
      customer,
      connectionOptions,
    })

  const { data: integrationsData, loading: integrationsLoading } =
    useIntegrationsListForCustomerMainInfosQuery({
      variables: { limit: 1000 },
      skip: !customer.integrationCustomers?.length,
    })

  const rows = useCustomerConnectionRows({ customer, connectionOptions })

  // Derived selection, no effect: falls back to the first connection on
  // landing and whenever the selected connection is deleted — StrictMode-safe
  // by construction. Undefined when the customer has no connection yet.
  const [userSelectedId, setUserSelectedId] = useState<string | null>(null)
  const selectedRow: CustomerConnectionRow | undefined =
    rows.find((row) => row.id === userSelectedId) ?? rows[0]

  const isProviderPaymentSelected = selectedRow?.category === ConnectionCategory.Payment

  const linkedPaymentProvider =
    connectionOptions.paymentProviders?.paymentProviders?.collection.find(
      (provider) => provider.code === customer.paymentProviderCode,
    )

  // One connection per type: connected categories are disabled in the add menu
  const presentCategories = useMemo(() => rows.map((row) => row.category), [rows])

  const orgIntegrationsFor = (category: ConnectionCategory): { code: string }[] | undefined =>
    ({
      [ConnectionCategory.Payment]: undefined,
      [ConnectionCategory.Accounting]: connectionOptions.allAccountingIntegrations,
      [ConnectionCategory.Tax]: connectionOptions.allTaxIntegrations,
      [ConnectionCategory.Crm]: connectionOptions.allCrmIntegrations,
    })[category]

  /** Locks the drawer's provider selector — shared with the create/edit form */
  const isProviderPersisted = (category: ConnectionCategory, slotCode: string | undefined) =>
    isConnectionProviderPersisted({
      category,
      customer,
      slotCode,
      integrationCustomer: getIntegrationCustomerForCategory(customer, category),
      orgIntegrations: orgIntegrationsFor(category),
    })

  /**
   * Locks the drawer's mapping fields. Stricter than the selector rule for
   * payment (a sync-only connection keeps them editable); for integrations
   * the two conditions coincide.
   */
  const hasPersistedMapping = (category: ConnectionCategory, slotCode: string | undefined) =>
    category === ConnectionCategory.Payment
      ? hasPersistedPaymentMapping({ customer, slotCode })
      : isProviderPersisted(category, slotCode)

  const getInitialValues = (category: ConnectionCategory): Partial<ConnectionFormValues> => {
    if (category === ConnectionCategory.Payment) {
      const providerConnection = getProviderPaymentConnection(customer)

      return {
        code: providerConnection?.code ?? '',
        providerCode: customer.paymentProviderCode ?? undefined,
        providerType: customer.paymentProvider ?? undefined,
        externalCustomerId: providerConnection?.providerCustomerId ?? '',
        syncWithProvider: providerConnection?.syncWithProvider ?? false,
        providerPaymentMethods: (providerConnection?.providerPaymentMethods ?? []).reduce(
          (acc, method) => ({ ...acc, [method]: true }),
          {} as Partial<Record<ProviderPaymentMethodsEnum, boolean>>,
        ),
      }
    }

    const existing = getIntegrationCustomerForCategory(customer, category)

    return {
      code: existing?.code ?? '',
      providerCode: existing?.integrationCode ?? undefined,
      providerType: existing?.integrationType ?? undefined,
      externalCustomerId: existing?.externalCustomerId ?? '',
      syncWithProvider:
        (!!existing && 'syncWithProvider' in existing && existing.syncWithProvider) || false,
      ...(category === ConnectionCategory.Accounting && existing && 'subsidiaryId' in existing
        ? { subsidiaryId: existing.subsidiaryId ?? '' }
        : {}),
      ...(category === ConnectionCategory.Crm && existing && 'targetedObject' in existing
        ? { targetedObject: existing.targetedObject ?? undefined }
        : {}),
    }
  }

  // A persisted slot gets a locked provider (read-only Selector); a dangling
  // link keeps it editable so the connection can be re-pointed
  const openConnectionEdit = (row: CustomerConnectionRow) => {
    const lockedSelection = isProviderPersisted(row.category, row.code)
      ? {
          title: row.name,
          subtitle: row.code,
          icon: row.icon ?? null,
          isDefault: isMultiConnectionEnabled && row.isDefault,
        }
      : undefined

    openEdit(row.category, getInitialValues(row.category), lockedSelection)
  }

  const isConnectionEditable = (row: CustomerConnectionRow) =>
    getIntegrationCustomerCapabilities(
      getIntegrationCustomerForCategory(customer, row.category)?.integrationType,
    ).editable

  const openDeleteDialog = (row: CustomerConnectionRow) => {
    centralizedDialog.open({
      title: translate('text_658461066530343fe1808cd7', { name: row.name }),
      description: translate(
        // Removing the payment connection also destroys its saved payment methods
        row.category === ConnectionCategory.Payment
          ? 'text_1785242578759sjqwj76842f'
          : 'text_17852425787592avwwyx3gvo',
      ),
      actionText: translate('text_65845f35d7d69c3ab4793dad'),
      colorVariant: 'danger',
      onAction: async () => {
        await deleteConnection(row.category)
      },
    })
  }

  const handleSaveConnection = async (
    category: ConnectionCategory,
    values: ConnectionFormValues,
    { isEdition, formApi }: { isEdition: boolean; formApi: CustomerConnectionDrawerFormApi },
  ): Promise<boolean> => {
    const succeeded = await saveConnection(category, values, { isEdition, formApi })

    // The drawer closes on a truthy onSave — report the failure instead of
    // throwing, so it stays open (with its values intact) without raising an
    // unhandled rejection through the uncaught `form.handleSubmit`
    if (!succeeded) return false

    if (values.providerCode) {
      setUserSelectedId(getConnectionRowId(category, values.providerCode))
    }

    return true
  }

  // The org-integration query only feeds the right pane's deep links: it must
  // not blank the list, which already has everything it needs
  const isLoading = connectionOptions.isLoading

  const renderContent = () => {
    if (isLoading) {
      return (
        <div className="flex flex-col gap-3">
          <Skeleton variant="text" className="w-50" />
          <Skeleton variant="text" className="w-50" />
          <Skeleton variant="text" className="w-50" />
        </div>
      )
    }

    if (!selectedRow) {
      return (
        <GenericPlaceholder
          title={translate('text_1785248821375zwy6pnlk3q7')}
          subtitle={translate('text_1785248166214sgwoabtbgea')}
          image={<EmptyImage width="136" height="104" />}
        />
      )
    }

    return (
      <div className="flex flex-row">
        <div className="w-1/3 border-r border-grey-300">
          <CustomerConnectionsList
            rows={rows}
            grouped
            showTypeColumn={false}
            showStatusColumn={isMultiConnectionEnabled}
            selectedRowId={selectedRow.id}
            onRowClick={(row) => setUserSelectedId(row.id)}
            onEdit={openConnectionEdit}
            isEditable={isConnectionEditable}
            onSetDefault={isMultiConnectionEnabled ? setConnectionAsDefault : undefined}
            onDelete={openDeleteDialog}
          />
        </div>

        <div className="min-w-0 flex-1 pl-8">
          <div className={tw(isProviderPaymentSelected && 'pb-12 shadow-b')}>
            <PageSectionTitle
              title={translate('text_645d071272418a14c1c76a9a')}
              subtitle={translate('text_1784537967970afggowvwkgz')}
              action={
                isConnectionEditable(selectedRow)
                  ? {
                      title: translate('text_626162c62f790600f850b75a'),
                      onClick: () => openConnectionEdit(selectedRow),
                      dataTest: CONNECTION_DETAILS_EDIT_TEST_ID,
                    }
                  : undefined
              }
            />

            <ConnectionDetailsPanel
              row={selectedRow}
              customer={customer}
              integrationsData={integrationsData}
              integrationsLoading={integrationsLoading}
            />
          </div>

          {isProviderPaymentSelected && (
            <div className="mt-12">
              <PaymentConnectionPaymentMethods
                customer={customer}
                linkedPaymentProvider={linkedPaymentProvider}
              />
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div data-test={CUSTOMER_CONNECTIONS_SECTION_TEST_ID}>
      <PageSectionTitle
        title={translate('text_1785242578759er0dvb0h15r')}
        subtitle={translate('text_1785242578759s1mnwttxzgz')}
        customAction={
          <AddConnectionMenu
            disabled={presentCategories.length === Object.values(ConnectionCategory).length}
            disabledCategories={presentCategories}
            onSelect={(category, { closePopper }) => {
              closePopper()
              openCreate(category)
            }}
          />
        }
      />

      {renderContent()}

      <CustomerConnectionDrawer
        ref={drawerRef}
        connectionOptions={connectionOptions.connectionOptions}
        onSave={handleSaveConnection}
        renderProviderContent={(drawerForm, { category }) => (
          <ConnectionDrawerProviderContent
            form={drawerForm}
            category={category}
            hadInitialConnection={hasPersistedMapping(
              category,
              drawerForm.state.values.providerCode,
            )}
            isCustomerEdition
            // Saves are immediate here: the "created after editing in Lago"
            // notice belongs to the customer create/edit form only
            showDeferredSyncNotice={false}
          />
        )}
      />
    </div>
  )
}
