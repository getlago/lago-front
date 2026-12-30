import { cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { FeatureFlagEnum } from '~/generated/graphql'
import { renderIntegrationPage } from '~/pages/settings/__tests__/integrationTestHelpers'

import StripeIntegrationSettings from '../StripeIntegrationSettings'

const CONSENT_COLLECTION_LABEL_KEY = 'text_1784801513985pk4c5o9i14q'
const INVOICE_IN_STRIPE_LABEL_KEY = 'text_1798651489625m2qudx20nwa'
const YES_VALUE_KEY = 'text_1764160009979jzn4xunn1z8'
const NO_VALUE_KEY = 'text_176416000997957yqelmt2m2'
const EDIT_BUTTON = 'text_62b1edddbf5f461ab9712787'

const mockOpenAddStripeDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddStripeDialog', () => ({
  useAddStripeDialog: () => ({ openAddStripeDialog: mockOpenAddStripeDialog }),
}))
jest.mock('~/components/settings/integrations/SuccessRedirectUrlDialogs', () => ({
  useAddEditSuccessRedirectUrlDialog: () => ({ openAddEditSuccessRedirectUrlDialog: jest.fn() }),
  useDeleteSuccessRedirectUrlDialog: () => ({ openDeleteSuccessRedirectUrlDialog: jest.fn() }),
}))

// Identity translate so rows are asserted by their message keys.
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

const mockHasFeatureFlag = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({ hasFeatureFlag: mockHasFeatureFlag }),
}))

const mockQueryResult = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetStripeIntegrationsSettingsQuery: (...args: unknown[]) => mockQueryResult(...args),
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

const renderSettings = (): ReturnType<typeof renderIntegrationPage> =>
  renderIntegrationPage(StripeIntegrationSettings, { useParams: { integrationId: 'test-id' } })

describe('StripeIntegrationSettings', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
  })

  describe('GIVEN the connection is loaded', () => {
    it('THEN asks for the connection of the route', async () => {
      mockQueryResult.mockReturnValue(buildQueryResult(false))

      await renderSettings()

      expect(mockQueryResult).toHaveBeenCalledWith(
        expect.objectContaining({ variables: expect.objectContaining({ id: 'test-id' }) }),
      )
    })

    describe('WHEN the provider has consent collection enabled', () => {
      it('THEN renders the consent collection item with a positive value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(true))

        await renderSettings()

        const consentLabel = screen.getByText(CONSENT_COLLECTION_LABEL_KEY)

        expect(consentLabel.parentElement).toHaveTextContent(YES_VALUE_KEY)
      })
    })

    describe('WHEN the provider has consent collection disabled', () => {
      it('THEN renders the consent collection item with a negative value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(false))

        await renderSettings()

        const consentLabel = screen.getByText(CONSENT_COLLECTION_LABEL_KEY)

        expect(consentLabel.parentElement).toHaveTextContent(NO_VALUE_KEY)
      })
    })

    describe('WHEN the provider invoices in Stripe', () => {
      it('THEN renders the invoice in Stripe item with a positive value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(false, true))

        await renderSettings()

        const invoiceInStripeLabel = screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY)

        expect(invoiceInStripeLabel.parentElement).toHaveTextContent(YES_VALUE_KEY)
      })
    })

    describe('WHEN the provider does not invoice in Stripe', () => {
      it('THEN renders the invoice in Stripe item with a negative value', async () => {
        mockQueryResult.mockReturnValue(buildQueryResult(true, false))

        await renderSettings()

        const invoiceInStripeLabel = screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY)

        expect(invoiceInStripeLabel.parentElement).toHaveTextContent(NO_VALUE_KEY)
      })
    })

    describe('WHEN the organization has no product catalog', () => {
      it('THEN shows the connection without the invoice in Stripe item', async () => {
        mockHasFeatureFlag.mockReturnValue(false)
        mockQueryResult.mockReturnValue(buildQueryResult(false, true))

        await renderSettings()

        expect(screen.getByText(CONSENT_COLLECTION_LABEL_KEY)).toBeInTheDocument()
        expect(screen.queryByText(INVOICE_IN_STRIPE_LABEL_KEY)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the user can edit the connection', () => {
      it('THEN the edit button opens the dialog on the connection', async () => {
        const user = userEvent.setup()

        mockQueryResult.mockReturnValue(buildQueryResult(false, true))

        await renderSettings()
        await user.click(screen.getByText(EDIT_BUTTON))

        expect(mockOpenAddStripeDialog).toHaveBeenCalledWith(
          expect.objectContaining({
            provider: expect.objectContaining({ id: 'test-id', invoiceInStripe: true }),
          }),
        )
      })
    })

    describe('WHEN the user cannot edit the connection', () => {
      it('THEN shows the connection without the edit button', async () => {
        mockHasPermissions.mockReturnValue(false)
        mockQueryResult.mockReturnValue(buildQueryResult(false))

        await renderSettings()

        expect(screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY)).toBeInTheDocument()
        expect(screen.queryByText(EDIT_BUTTON)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the connection is read again with its items on screen', () => {
    it('THEN keeps the items instead of the skeletons', async () => {
      mockQueryResult.mockReturnValue({ ...buildQueryResult(false, true), loading: true })

      const { container } = await renderSettings()

      expect(screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY).parentElement).toHaveTextContent(
        YES_VALUE_KEY,
      )
      expect(container.querySelector('.animate-pulse')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the connection is loading', () => {
    it('THEN renders skeletons in place of the items', async () => {
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      const { container } = await renderSettings()

      expect(screen.queryByText(INVOICE_IN_STRIPE_LABEL_KEY)).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })
})
