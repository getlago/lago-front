import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'
import { FeatureFlagEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { renderIntegrationPage } from './integrationTestHelpers'

import StripeIntegrationDetails from '../StripeIntegrationDetails'

const CONSENT_COLLECTION_LABEL_KEY = 'text_1784801513985pk4c5o9i14q'
const INVOICE_IN_STRIPE_LABEL_KEY = 'text_1798651489625m2qudx20nwa'
const YES_VALUE_KEY = 'text_1764160009979jzn4xunn1z8'
const NO_VALUE_KEY = 'text_176416000997957yqelmt2m2'
const ACTIONS = 'text_626162c62f790600f850b6fe'
const EDIT_ACTION = 'text_65845f35d7d69c3ab4793dac'

const mockOpenAddStripeDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddStripeDialog', () => ({
  useAddStripeDialog: () => ({ openAddStripeDialog: mockOpenAddStripeDialog }),
}))
jest.mock('~/components/settings/integrations/DeleteStripeIntegrationDialog', () => ({
  useDeleteStripeIntegrationDialog: () => ({ openDeleteStripeIntegrationDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/SuccessRedirectUrlDialogs', () => ({
  useAddEditSuccessRedirectUrlDialog: () => ({ openAddEditSuccessRedirectUrlDialog: jest.fn() }),
  useDeleteSuccessRedirectUrlDialog: () => ({ openDeleteSuccessRedirectUrlDialog: jest.fn() }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))

const mockHasFeatureFlag = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({ hasFeatureFlag: mockHasFeatureFlag }),
}))

const mockQueryResult = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetStripeIntegrationsDetailsQuery: (...args: unknown[]) => mockQueryResult(...args),
}))

const buildQueryResult = (
  requireTermsOfServiceConsent: boolean | null,
  invoiceInStripe = false,
) => ({
  data: {
    paymentProvider: {
      __typename: 'StripeProvider',
      id: 'test-id',
      name: 'Test Integration',
      code: 'test-code',
      secretKey: 'sk_****1234',
      successRedirectUrl: null,
      supports3ds: false,
      requireTermsOfServiceConsent,
      invoiceInStripe,
    },
    paymentProviders: { __typename: 'PaymentProviderCollection', collection: [] },
  },
  loading: false,
})

const PageWithHeader = () => (
  <>
    <MainHeader />
    <StripeIntegrationDetails />
  </>
)

describe('StripeIntegrationDetails', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()
    mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
  })

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders integration name in header when loaded', async () => {
      mockQueryResult.mockReturnValue(buildQueryResult(false))

      await renderIntegrationPage(StripeIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await waitFor(() => {
        const viewName = screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)

        expect(viewName[0]).toHaveTextContent('Test Integration')
      })
    })

    describe('WHEN the provider has consent collection enabled', () => {
      it('THEN renders the consent collection item with a positive value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(true))

        await renderIntegrationPage(StripeIntegrationDetails, {
          useParams: { integrationId: 'test-id' },
        })

        const consentLabel = screen.getByText(CONSENT_COLLECTION_LABEL_KEY)

        expect(consentLabel.parentElement).toHaveTextContent(YES_VALUE_KEY)
      })
    })

    describe('WHEN the provider has consent collection disabled', () => {
      it('THEN renders the consent collection item with a negative value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(false))

        await renderIntegrationPage(StripeIntegrationDetails, {
          useParams: { integrationId: 'test-id' },
        })

        const consentLabel = screen.getByText(CONSENT_COLLECTION_LABEL_KEY)

        expect(consentLabel.parentElement).toHaveTextContent(NO_VALUE_KEY)
      })
    })

    describe('WHEN the provider invoices in Stripe', () => {
      it('THEN renders the invoice in Stripe item with a positive value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(false, true))

        await renderIntegrationPage(StripeIntegrationDetails, {
          useParams: { integrationId: 'test-id' },
        })

        const invoiceInStripeLabel = screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY)

        expect(invoiceInStripeLabel.parentElement).toHaveTextContent(YES_VALUE_KEY)
      })
    })

    describe('WHEN the provider does not invoice in Stripe', () => {
      it('THEN renders the invoice in Stripe item with a negative value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(true, false))

        await renderIntegrationPage(StripeIntegrationDetails, {
          useParams: { integrationId: 'test-id' },
        })

        const invoiceInStripeLabel = screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY)

        expect(invoiceInStripeLabel.parentElement).toHaveTextContent(NO_VALUE_KEY)
      })
    })
  })

  describe('GIVEN the organization has no product catalog', () => {
    it('THEN shows the connection without the invoice in Stripe item', async () => {
      mockHasFeatureFlag.mockReturnValue(false)
      mockQueryResult.mockReturnValue(buildQueryResult(false, true))

      await renderIntegrationPage(StripeIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      expect(screen.getByText(CONSENT_COLLECTION_LABEL_KEY)).toBeInTheDocument()
      expect(screen.queryByText(INVOICE_IN_STRIPE_LABEL_KEY)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN invoice in Stripe was just turned on', () => {
    it('WHEN reopening the edit action from the header THEN it opens on the saved value', async () => {
      const user = userEvent.setup()

      mockQueryResult.mockReturnValue(buildQueryResult(false, false))
      // One component type across renders, so the rerender updates the page like a refetch
      // does instead of mounting a fresh header.
      const { rerender } = render(<PageWithHeader />, {
        wrapper: ({ children }) => (
          <AllTheProviders useParams={{ integrationId: 'test-id' }}>{children}</AllTheProviders>
        ),
      })

      mockQueryResult.mockReturnValue(buildQueryResult(false, true))
      await act(async () => {
        rerender(<PageWithHeader />)
      })

      await user.click(screen.getByText(ACTIONS))
      await user.click(screen.getByText(EDIT_ACTION))

      expect(mockOpenAddStripeDialog).toHaveBeenLastCalledWith(
        expect.objectContaining({ provider: expect.objectContaining({ invoiceInStripe: true }) }),
      )
    })
  })

  describe('GIVEN the page is loading', () => {
    it('THEN renders loading state', async () => {
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      const { container } = await renderIntegrationPage(StripeIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      expect(screen.queryByText('Test Integration')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })
})
