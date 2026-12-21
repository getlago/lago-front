import { screen } from '@testing-library/react'

import { CustomerConnectionRow } from '~/components/customerConnections/CustomerConnectionsList'
import { MANUAL_CONNECTION_CODE } from '~/components/customerConnections/customerIntegrationConst'
import { ConnectionCategory } from '~/components/customerConnections/types'
import {
  buildNetsuiteCustomerUrl,
  buildQuickbooksCustomerUrl,
  buildStripeCustomerUrl,
} from '~/core/constants/externalUrls'
import {
  CustomerDetailsFragment,
  HubspotTargetedObjectsEnum,
  IntegrationsListForCustomerMainInfosQuery,
  IntegrationTypeEnum,
  ProviderPaymentMethodsEnum,
  ProviderTypeEnum,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import { ConnectionDetailsPanel } from '../ConnectionDetailsPanel'
import {
  CONNECTION_DETAILS_PANEL_TEST_ID,
  CONNECTION_EXTERNAL_LINK_TEST_ID,
  CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID,
} from '../constants'

const mockHasFeatureFlag = jest.fn(() => false)

jest.mock('~/hooks/useOrganizationInfos', () => ({
  ...jest.requireActual('~/hooks/useOrganizationInfos'),
  useOrganizationInfos: () => ({ hasFeatureFlag: mockHasFeatureFlag }),
}))

const PAYMENT_ROW: CustomerConnectionRow = {
  id: 'payment-stripe-eu',
  category: ConnectionCategory.Payment,
  name: 'Stripe EU',
  code: 'stripe-eu',
}

const ACCOUNTING_ROW: CustomerConnectionRow = {
  id: 'accounting-ns-1',
  category: ConnectionCategory.Accounting,
  name: 'NetSuite Prod',
  code: 'ns-1',
}

const CRM_ROW: CustomerConnectionRow = {
  id: 'crm-hub-1',
  category: ConnectionCategory.Crm,
  name: 'Hubspot Main',
  code: 'hub-1',
}

/** The backend's non-persisted manual placeholder, prepended to the array */
const MANUAL_PLACEHOLDER_CONNECTION = {
  __typename: 'ProviderCustomer',
  id: 'cust-1-manual',
  code: MANUAL_CONNECTION_CODE,
  isDefault: false,
}

const STRIPE_PAYMENT_CONNECTION = {
  __typename: 'ProviderCustomer',
  id: 'pc-1',
  code: 'stripe',
  isDefault: true,
  providerCustomerId: 'cus_123',
  syncWithProvider: false,
  providerPaymentMethods: [ProviderPaymentMethodsEnum.Card],
}

const NETSUITE_INTEGRATION_CONNECTION = {
  __typename: 'NetsuiteCustomer',
  id: 'nc-1',
  code: 'accounting-eu',
  integrationId: 'int-ns',
  integrationCode: 'ns-1',
  integrationType: IntegrationTypeEnum.Netsuite,
  externalCustomerId: 'ns_cus_1',
  syncWithProvider: false,
  subsidiaryId: 'sub-1',
}

const FONOA_INTEGRATION_CONNECTION = {
  __typename: 'FonoaCustomer',
  id: 'fc-1',
  integrationId: 'int-fonoa',
  integrationCode: 'fonoa-1',
  integrationType: IntegrationTypeEnum.Fonoa,
  externalCustomerId: 'fonoa_cus_1',
  isDefault: true,
}

const TAX_FONOA_ROW: CustomerConnectionRow = {
  id: 'tax-fonoa-1',
  category: ConnectionCategory.Tax,
  name: 'Fonoa EU',
  code: 'fonoa-1',
}

const buildCustomer = (overrides: Record<string, unknown> = {}): CustomerDetailsFragment =>
  ({
    id: 'cust-1',
    externalId: 'ext-1',
    paymentProvider: ProviderTypeEnum.Stripe,
    paymentProviderCode: 'stripe-eu',
    // The manual row comes first: the panel must read the provider row
    paymentProviderCustomers: [MANUAL_PLACEHOLDER_CONNECTION, STRIPE_PAYMENT_CONNECTION],
    integrationCustomers: [NETSUITE_INTEGRATION_CONNECTION],
    ...overrides,
  }) as unknown as CustomerDetailsFragment

const INTEGRATIONS_DATA = {
  integrations: {
    collection: [
      {
        __typename: 'NetsuiteIntegration',
        id: 'int-ns',
        name: 'NetSuite Prod',
        accountId: 'acc-1',
      },
      {
        __typename: 'HubspotIntegration',
        id: 'int-hub',
        name: 'Hubspot Main',
        portalId: 'portal-1',
      },
    ],
  },
} as unknown as IntegrationsListForCustomerMainInfosQuery

describe('ConnectionDetailsPanel', () => {
  beforeEach(() => {
    mockHasFeatureFlag.mockReturnValue(false)
    jest.requireMock('react-router').useParams.mockReturnValue({ organizationSlug: 'acme' })
  })

  describe('GIVEN the Stripe payment connection', () => {
    describe('WHEN it is selected', () => {
      it('THEN should deep-link the provider customer id to Stripe', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            customer={buildCustomer()}
            integrationsLoading={false}
          />,
        )

        const link = screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)

        expect(link).toHaveAttribute('href', buildStripeCustomerUrl('cus_123'))
        expect(link).toHaveProperty('origin', 'https://dashboard.stripe.com')
        expect(link).toHaveTextContent('cus_123')
      })

      it('THEN should list the enabled payment methods', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            customer={buildCustomer()}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('Card')).toBeInTheDocument()
      })

      it('THEN should read the provider row, never the manual one', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            // Manual row last this time: the lookup is code-based, not positional
            customer={buildCustomer({
              paymentProviderCustomers: [STRIPE_PAYMENT_CONNECTION, MANUAL_PLACEHOLDER_CONNECTION],
            })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).toHaveTextContent('cus_123')
        expect(
          screen.queryByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the provider is not Stripe', () => {
      it('THEN should show the provider customer id as plain text', () => {
        render(
          <ConnectionDetailsPanel
            row={{ ...PAYMENT_ROW, id: 'payment-adyen-eu', name: 'Adyen EU', code: 'adyen-eu' }}
            customer={buildCustomer({ paymentProvider: ProviderTypeEnum.Adyen })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('cus_123')).toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a NetSuite accounting connection', () => {
    describe('WHEN it is selected', () => {
      it('THEN should deep-link the external customer id to NetSuite', () => {
        render(
          <ConnectionDetailsPanel
            row={ACCOUNTING_ROW}
            customer={buildCustomer()}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).toHaveAttribute(
          'href',
          buildNetsuiteCustomerUrl('acc-1', 'ns_cus_1'),
        )
        expect(screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).toHaveProperty(
          'origin',
          'https://acc-1.app.netsuite.com',
        )
      })

      it('THEN should show the integration name and the connection code', () => {
        render(
          <ConnectionDetailsPanel
            row={ACCOUNTING_ROW}
            customer={buildCustomer()}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        const panel = screen.getByTestId(CONNECTION_DETAILS_PANEL_TEST_ID)

        expect(panel).toHaveTextContent('NetSuite Prod')
        expect(panel).toHaveTextContent('accounting-eu')
      })
    })

    describe('WHEN the connection code differs from the integration code', () => {
      it.each([
        ['payment', 'PAYMENT_ROW', 'stripe'],
        ['accounting', 'ACCOUNTING_ROW', 'accounting-eu'],
      ])('THEN should show the %s connection own code', (_, rowName, expectedCode) => {
        const row = rowName === 'PAYMENT_ROW' ? PAYMENT_ROW : ACCOUNTING_ROW

        render(
          <ConnectionDetailsPanel
            row={row}
            customer={buildCustomer()}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        const panel = screen.getByTestId(CONNECTION_DETAILS_PANEL_TEST_ID)

        expect(panel).toHaveTextContent(expectedCode)
        expect(panel).not.toHaveTextContent(row.code as string)
      })
    })

    describe('WHEN the integrations query is still loading', () => {
      it('THEN should show a skeleton instead of the grid', () => {
        render(
          <ConnectionDetailsPanel
            row={ACCOUNTING_ROW}
            customer={buildCustomer()}
            integrationsLoading
          />,
        )

        expect(screen.queryByText('ns_cus_1')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a Fonoa tax connection', () => {
    describe('WHEN it is selected', () => {
      it('THEN should show its name and no connection code, since a Fonoa link has none', () => {
        render(
          <ConnectionDetailsPanel
            row={TAX_FONOA_ROW}
            customer={buildCustomer({ integrationCustomers: [FONOA_INTEGRATION_CONNECTION] })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        const panel = screen.getByTestId(CONNECTION_DETAILS_PANEL_TEST_ID)

        expect(panel).toHaveTextContent('Fonoa EU')
        expect(panel).not.toHaveTextContent(/connection code/i)
        expect(panel).not.toHaveTextContent('fonoa-1')
      })
    })

    describe.each([
      ['an external customer id', 'fonoa_cus_1'],
      ['no external customer id', null],
    ])('WHEN the API sends %s', (_, externalCustomerId) => {
      it('THEN should show no Provider customer ID row, since Fonoa has no customer', () => {
        render(
          <ConnectionDetailsPanel
            row={TAX_FONOA_ROW}
            customer={buildCustomer({
              integrationCustomers: [{ ...FONOA_INTEGRATION_CONNECTION, externalCustomerId }],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        const panel = screen.getByTestId(CONNECTION_DETAILS_PANEL_TEST_ID)

        expect(panel).toHaveTextContent('Fonoa EU')
        expect(panel).not.toHaveTextContent(/provider customer id/i)
        expect(panel).not.toHaveTextContent('fonoa_cus_1')
        expect(
          screen.queryByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a QuickBooks accounting connection', () => {
    const quickbooksCustomer = buildCustomer({
      integrationCustomers: [
        {
          __typename: 'QuickbooksCustomer',
          id: 'qc-1',
          integrationId: 'int-qbo',
          integrationCode: 'qbo-1',
          integrationType: IntegrationTypeEnum.Quickbooks,
          externalCustomerId: '58',
          syncWithProvider: false,
        },
      ],
    })

    const buildQuickbooksData = (sandbox: boolean) =>
      ({
        integrations: {
          collection: [
            { __typename: 'QuickbooksIntegration', id: 'int-qbo', name: 'QuickBooks', sandbox },
          ],
        },
      }) as unknown as IntegrationsListForCustomerMainInfosQuery

    describe.each([
      [false, 'https://app.qbo.intuit.com'],
      [true, 'https://app.sandbox.qbo.intuit.com'],
    ])('WHEN it is selected on a sandbox=%s integration', (sandbox, origin) => {
      it('THEN should deep-link the external customer id to that QuickBooks app', () => {
        render(
          <ConnectionDetailsPanel
            row={{ ...ACCOUNTING_ROW, code: 'qbo-1', name: 'QuickBooks' }}
            customer={quickbooksCustomer}
            integrationsData={buildQuickbooksData(sandbox)}
            integrationsLoading={false}
          />,
        )

        const link = screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)

        expect(link).toHaveAttribute('href', buildQuickbooksCustomerUrl('58', sandbox))
        expect(link).toHaveProperty('origin', origin)
        expect(link).toHaveAttribute('href', `${origin}/app/customerdetail?nameId=58`)
      })
    })
  })

  describe('GIVEN a Hubspot CRM connection without a targeted object', () => {
    describe('WHEN it is selected', () => {
      it('THEN should show the external id without a deep link', () => {
        render(
          <ConnectionDetailsPanel
            row={CRM_ROW}
            customer={buildCustomer({
              integrationCustomers: [
                {
                  __typename: 'HubspotCustomer',
                  id: 'hc-1',
                  integrationId: 'int-hub',
                  integrationCode: 'hub-1',
                  integrationType: IntegrationTypeEnum.Hubspot,
                  externalCustomerId: 'hub_cus_1',
                  syncWithProvider: false,
                  targetedObject: null,
                },
              ],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('hub_cus_1')).toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a Hubspot CRM connection with a targeted object', () => {
    describe('WHEN it is selected', () => {
      it('THEN should deep-link the external id to the Hubspot object', () => {
        render(
          <ConnectionDetailsPanel
            row={CRM_ROW}
            customer={buildCustomer({
              integrationCustomers: [
                {
                  __typename: 'HubspotCustomer',
                  id: 'hc-1',
                  integrationId: 'int-hub',
                  integrationCode: 'hub-1',
                  integrationType: IntegrationTypeEnum.Hubspot,
                  externalCustomerId: 'hub_cus_1',
                  syncWithProvider: false,
                  targetedObject: HubspotTargetedObjectsEnum.Companies,
                },
              ],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_EXTERNAL_LINK_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a connection whose provider customer id is missing', () => {
    describe('WHEN an Anrok tax connection is selected', () => {
      // Anrok always syncs with its provider, so its own copy must win over
      // the generic "sync in progress" one
      it('THEN should explain the id lands with the first invoice', () => {
        render(
          <ConnectionDetailsPanel
            row={{ ...ACCOUNTING_ROW, category: ConnectionCategory.Tax, id: 'tax-anrok-1' }}
            customer={buildCustomer({
              integrationCustomers: [
                {
                  __typename: 'AnrokCustomer',
                  id: 'ac-1',
                  integrationId: 'int-anrok',
                  integrationCode: 'anrok-1',
                  integrationType: IntegrationTypeEnum.Anrok,
                  externalCustomerId: null,
                  syncWithProvider: true,
                },
              ],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /after the first invoice/i,
        )
      })
    })

    describe('WHEN a NetSuite connection is still syncing with its provider', () => {
      it('THEN should say the id is on its way rather than blame the settings', () => {
        render(
          <ConnectionDetailsPanel
            row={ACCOUNTING_ROW}
            customer={buildCustomer({
              integrationCustomers: [
                {
                  ...NETSUITE_INTEGRATION_CONNECTION,
                  externalCustomerId: null,
                  syncWithProvider: true,
                },
              ],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /being created and will appear shortly/i,
        )
      })
    })

    describe('WHEN a NetSuite connection has nothing pending', () => {
      it('THEN should point the user back to the integration settings', () => {
        render(
          <ConnectionDetailsPanel
            row={ACCOUNTING_ROW}
            customer={buildCustomer({
              integrationCustomers: [
                {
                  ...NETSUITE_INTEGRATION_CONNECTION,
                  externalCustomerId: null,
                  syncWithProvider: false,
                },
              ],
            })}
            integrationsData={INTEGRATIONS_DATA}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /unable to link this customer/i,
        )
      })
    })

    describe('WHEN a payment connection is still syncing with its provider', () => {
      it('THEN should say the id is on its way rather than blame the settings', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            customer={buildCustomer({
              paymentProviderCustomers: [
                MANUAL_PLACEHOLDER_CONNECTION,
                {
                  ...STRIPE_PAYMENT_CONNECTION,
                  providerCustomerId: null,
                  syncWithProvider: true,
                },
              ],
            })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /being created and will appear shortly/i,
        )
      })
    })

    describe('WHEN a Whop connection waits for the customer to save a payment method', () => {
      it('THEN should say the member appears with the payment method', () => {
        render(
          <ConnectionDetailsPanel
            row={{ ...PAYMENT_ROW, id: 'payment-whop', name: 'Whop', code: 'whop' }}
            customer={buildCustomer({
              paymentProvider: ProviderTypeEnum.Whop,
              paymentProviderCode: 'whop',
              paymentProviderCustomers: [
                MANUAL_PLACEHOLDER_CONNECTION,
                {
                  ...STRIPE_PAYMENT_CONNECTION,
                  code: 'whop',
                  providerCustomerId: null,
                  providerPaymentMethods: null,
                  syncWithProvider: true,
                },
              ],
            })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /once the customer saves a payment method/i,
        )
      })
    })

    describe('WHEN a payment connection is selected', () => {
      it('THEN should point the user back to the integration settings', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            customer={buildCustomer({
              paymentProviderCustomers: [MANUAL_PLACEHOLDER_CONNECTION],
            })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID)).toHaveTextContent(
          /unable to link this customer/i,
        )
      })

      it('THEN should keep the Provider customer ID row visible', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            customer={buildCustomer({
              paymentProviderCustomers: [MANUAL_PLACEHOLDER_CONNECTION],
            })}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('Provider customer ID')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a payment provider that has no provider-customer mapping', () => {
    describe('WHEN the payment row has no provider-customer record at all', () => {
      it('THEN should omit the cell for a synced-off Stripe connection too', () => {
        mockHasFeatureFlag.mockReturnValue(true)

        render(
          <ConnectionDetailsPanel
            // No connectionId: `getProviderPaymentConnection` found nothing, so
            // there is no flag to report even though Stripe maps customers
            row={PAYMENT_ROW}
            customer={buildCustomer({ paymentProviderCustomers: [] })}
            integrationsLoading={false}
          />,
        )

        expect(screen.queryByText('Default on customer')).not.toBeInTheDocument()
      })
    })

    describe.each([
      ['Cashfree', ProviderTypeEnum.Cashfree],
      ['Flutterwave', ProviderTypeEnum.Flutterwave],
    ])('WHEN the %s connection is selected', (_, paymentProvider) => {
      it('THEN should drop the Provider customer ID row instead of reporting a broken connection', () => {
        render(
          <ConnectionDetailsPanel
            row={PAYMENT_ROW}
            // No provider connection at all: these providers never get one
            customer={buildCustomer({ paymentProvider, paymentProviderCustomers: [] })}
            integrationsLoading={false}
          />,
        )

        expect(screen.queryByText('Provider customer ID')).not.toBeInTheDocument()
        expect(
          screen.queryByTestId(CONNECTION_PROVIDER_ID_PLACEHOLDER_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })
  describe('GIVEN the multi-connection feature flag', () => {
    describe('WHEN it is enabled', () => {
      beforeEach(() => {
        mockHasFeatureFlag.mockReturnValue(true)
      })

      it.each([
        ['Yes', true],
        ['No', false],
      ])('THEN should report the default state as %s', (expected, isDefault) => {
        render(
          <ConnectionDetailsPanel
            row={{ ...PAYMENT_ROW, connectionId: 'pc-1', isDefault }}
            customer={buildCustomer()}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('Default on customer')).toBeInTheDocument()
        expect(screen.getByText(expected)).toBeInTheDocument()
      })

      it('THEN should report it on an integration connection too', () => {
        render(
          <ConnectionDetailsPanel
            row={{ ...ACCOUNTING_ROW, connectionId: 'nc-1', isDefault: true }}
            customer={buildCustomer()}
            integrationsLoading={false}
          />,
        )

        expect(screen.getByText('Default on customer')).toBeInTheDocument()
        expect(screen.getByText('Yes')).toBeInTheDocument()
      })
    })

    describe.each([
      ['Cashfree', ProviderTypeEnum.Cashfree],
      ['Flutterwave', ProviderTypeEnum.Flutterwave],
    ])(
      'WHEN the %s connection has no provider-customer row to carry the flag',
      (_, paymentProvider) => {
        it('THEN should omit the cell instead of claiming it is not the default', () => {
          mockHasFeatureFlag.mockReturnValue(true)

          render(
            <ConnectionDetailsPanel
              row={PAYMENT_ROW}
              customer={buildCustomer({ paymentProvider, paymentProviderCustomers: [] })}
              integrationsLoading={false}
            />,
          )

          expect(screen.queryByText('Default on customer')).not.toBeInTheDocument()
        })
      },
    )

    describe('WHEN it is disabled', () => {
      it('THEN should not report the default state at all', () => {
        mockHasFeatureFlag.mockReturnValue(false)

        render(
          <ConnectionDetailsPanel
            row={{ ...PAYMENT_ROW, connectionId: 'pc-1', isDefault: true }}
            customer={buildCustomer()}
            integrationsLoading={false}
          />,
        )

        expect(screen.queryByText('Default on customer')).not.toBeInTheDocument()
      })
    })
  })
})
