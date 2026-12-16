import { screen } from '@testing-library/react'

import { render } from '~/test-utils'

import { CreditNoteDetailsExternalSync } from '../CreditNoteDetailsExternalSync'

// A deployment that never exported APP_ENV resolves `appEnv` to `undefined`. The external
// links must then point at the LIVE Avalara dashboard, never at the sandbox one.
jest.mock('~/core/apolloClient', () => {
  const actual = jest.requireActual('~/core/apolloClient')

  return {
    ...actual,
    envGlobalVar: () => ({ appEnv: undefined }),
  }
})

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
    locale: 'en',
  }),
}))

const mockCreditNoteQuery = jest.fn()
const mockIntegrationsQuery = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetCreditNoteForDetailsExternalSyncQuery: () => mockCreditNoteQuery(),
  useGetIntegrationsListForCreditNoteDetailsExternalSyncQuery: (options: unknown) =>
    mockIntegrationsQuery(options),
}))

const AVALARA_INTEGRATION_ID = 'avalara-integration-1'
const QUICKBOOKS_INTEGRATION_ID = 'quickbooks-integration-1'
const XERO_INTEGRATION_ID = 'xero-integration-1'
const CREDIT_MEMO_ID = '146'

const QUICKBOOKS_LINK = {
  __typename: 'QuickbooksCustomer',
  id: 'quickbooks-customer-1',
  integrationId: QUICKBOOKS_INTEGRATION_ID,
}

describe('CreditNoteDetailsExternalSync', () => {
  beforeEach(() => {
    jest.clearAllMocks()

    mockCreditNoteQuery.mockReturnValue({
      data: {
        creditNote: {
          id: 'credit-note-1',
          taxProviderId: 'tax-provider-object-1',
          taxProviderSyncable: false,
          externalIntegrationId: null,
          customer: {
            anrokCustomer: null,
            avalaraCustomer: { id: 'avalara-customer-1', integrationId: AVALARA_INTEGRATION_ID },
            netsuiteCustomer: null,
            xeroCustomer: null,
            integrationCustomers: [],
          },
        },
      },
    })

    mockIntegrationsQuery.mockReturnValue({
      data: {
        integrations: {
          collection: [
            {
              __typename: 'AvalaraIntegration',
              id: AVALARA_INTEGRATION_ID,
              accountId: 'account-1',
              companyId: 'company-1',
            },
          ],
        },
      },
    })
  })

  describe('GIVEN a credit note synced with Avalara', () => {
    describe('WHEN appEnv is undefined because the deployment did not set APP_ENV', () => {
      it('THEN should link to the live Avalara dashboard', () => {
        render(<CreditNoteDetailsExternalSync retryTaxSync={jest.fn()} />, {
          useParams: { customerId: 'customer-1', creditNoteId: 'credit-note-1' },
        })

        const link = screen.getByText('tax-provider-object-1').closest('a')

        expect(link).toHaveAttribute(
          'href',
          'https://admin.avalara.com/cup/a/account-1/c/company-1/transactions/tax-provider-object-1',
        )
      })

      it('THEN should not link to the sandbox Avalara dashboard', () => {
        render(<CreditNoteDetailsExternalSync retryTaxSync={jest.fn()} />, {
          useParams: { customerId: 'customer-1', creditNoteId: 'credit-note-1' },
        })

        const link = screen.getByText('tax-provider-object-1').closest('a')

        expect(link?.getAttribute('href')).not.toContain('sandbox.')
      })
    })
  })

  describe('GIVEN a credit note synced to an accounting provider', () => {
    const mockAccountingSync = (
      customer: Record<string, unknown>,
      sandbox = false,
      externalIntegrationResourceType = 'credit_note',
    ) => {
      mockCreditNoteQuery.mockReturnValue({
        data: {
          creditNote: {
            id: 'credit-note-1',
            taxProviderId: null,
            taxProviderSyncable: false,
            externalIntegrationId: CREDIT_MEMO_ID,
            externalIntegrationResourceType,
            customer: {
              anrokCustomer: null,
              avalaraCustomer: null,
              netsuiteCustomer: null,
              xeroCustomer: null,
              integrationCustomers: [],
              ...customer,
            },
          },
        },
      })

      mockIntegrationsQuery.mockReturnValue({
        data: {
          integrations: {
            collection: [
              { __typename: 'QuickbooksIntegration', id: QUICKBOOKS_INTEGRATION_ID, sandbox },
              { __typename: 'XeroIntegration', id: XERO_INTEGRATION_ID },
            ],
          },
        },
      })
    }

    const renderAndGetLink = () => {
      render(<CreditNoteDetailsExternalSync retryTaxSync={jest.fn()} />, {
        useParams: { customerId: 'customer-1', creditNoteId: 'credit-note-1' },
      })

      return screen.queryByText(CREDIT_MEMO_ID)?.closest('a')
    }

    describe('WHEN QuickBooks is the only accounting connection', () => {
      it('THEN should link to the credit memo in QuickBooks', () => {
        mockAccountingSync({ integrationCustomers: [QUICKBOOKS_LINK] })

        expect(renderAndGetLink()).toHaveAttribute(
          'href',
          `https://app.qbo.intuit.com/app/creditmemo?txnId=${CREDIT_MEMO_ID}`,
        )
        expect(screen.getByText('text_1796316868189t3y4hdwme03')).toBeInTheDocument()
      })

      it('THEN should load the integrations list, which the link needs', () => {
        mockAccountingSync({ integrationCustomers: [QUICKBOOKS_LINK] })

        renderAndGetLink()

        expect(mockIntegrationsQuery).toHaveBeenLastCalledWith(
          expect.objectContaining({ skip: false }),
        )
      })

      it('THEN should link to the sandbox credit memo for a sandbox connection', () => {
        mockAccountingSync({ integrationCustomers: [QUICKBOOKS_LINK] }, true)

        expect(renderAndGetLink()).toHaveAttribute(
          'href',
          `https://app.sandbox.qbo.intuit.com/app/creditmemo?txnId=${CREDIT_MEMO_ID}`,
        )
      })
    })

    describe('WHEN the QuickBooks document is a refund receipt', () => {
      it('THEN should link to the refund receipt in QuickBooks', () => {
        mockAccountingSync({ integrationCustomers: [QUICKBOOKS_LINK] }, false, 'refund_receipt')

        expect(renderAndGetLink()).toHaveAttribute(
          'href',
          `https://app.qbo.intuit.com/app/refundreceipt?txnId=${CREDIT_MEMO_ID}`,
        )
        expect(screen.getByText('text_1797278440522lbo2cq4b4g6')).toBeInTheDocument()
        expect(screen.queryByText('text_1796316868189t3y4hdwme03')).not.toBeInTheDocument()
      })

      it('THEN should link to the sandbox refund receipt for a sandbox connection', () => {
        mockAccountingSync({ integrationCustomers: [QUICKBOOKS_LINK] }, true, 'refund_receipt')

        expect(renderAndGetLink()).toHaveAttribute(
          'href',
          `https://app.sandbox.qbo.intuit.com/app/refundreceipt?txnId=${CREDIT_MEMO_ID}`,
        )
      })
    })

    describe('WHEN the customer is linked to QuickBooks and Xero', () => {
      it('THEN should only show the Xero link', () => {
        mockAccountingSync({
          xeroCustomer: { id: 'xero-customer-1', integrationId: XERO_INTEGRATION_ID },
          integrationCustomers: [QUICKBOOKS_LINK],
        })

        expect(renderAndGetLink()).toHaveAttribute(
          'href',
          `https://go.xero.com/AccountsReceivable/ViewCreditNote.aspx?creditNoteID=${CREDIT_MEMO_ID}`,
        )
        expect(screen.queryByText('text_1796316868189t3y4hdwme03')).not.toBeInTheDocument()
        expect(screen.getByText('text_66911ce41415f40090d053ce')).toBeInTheDocument()
      })
    })

    describe('WHEN the customer is linked to QuickBooks and NetSuite', () => {
      it('THEN should not show the QuickBooks link', () => {
        mockAccountingSync({
          netsuiteCustomer: { id: 'netsuite-customer-1', integrationId: 'netsuite-integration-1' },
          integrationCustomers: [QUICKBOOKS_LINK],
        })

        expect(renderAndGetLink()).toBeFalsy()
        expect(screen.queryByText('text_1796316868189t3y4hdwme03')).not.toBeInTheDocument()
      })
    })
  })
})
