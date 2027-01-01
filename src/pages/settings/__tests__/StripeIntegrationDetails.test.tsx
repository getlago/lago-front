import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DocumentNode, Kind, visit } from 'graphql'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'
import { NAVIGATION_TAB_BAR_TEST_ID } from '~/components/MainHeader/NavigationTabBar'
import {
  FeatureFlagEnum,
  GetStripeIntegrationsDetailsDocument,
  GetStripeIntegrationsSettingsDocument,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { renderIntegrationPage } from './integrationTestHelpers'

import StripeIntegrationDetails from '../StripeIntegrationDetails'

const CONNECTION_DETAILS_HEADLINE = 'text_657078c28394d6b1ae1b9725'
const INVOICE_IN_STRIPE_LABEL_KEY = 'text_1798651489625m2qudx20nwa'
const YES_VALUE_KEY = 'text_1764160009979jzn4xunn1z8'
const NO_VALUE_KEY = 'text_176416000997957yqelmt2m2'
const SETTINGS_TAB = 'text_62728ff857d47b013204c726'
const MAPPING_TAB = 'text_1798653305674qsmjwlhaxbi'
const ACTIONS = 'text_626162c62f790600f850b6fe'
const EDIT_ACTION = 'text_65845f35d7d69c3ab4793dac'

const STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID = 'stripe-integration-items-list'

const CONNECTION_URL = '/settings/integrations/lago/stripe/test-id'
const MAPPING_URL = `${CONNECTION_URL}/mapping`

const mockOpenAddStripeDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddStripeDialog', () => ({
  useAddStripeDialog: () => ({ openAddStripeDialog: mockOpenAddStripeDialog }),
}))
// The list reads its own mappings: the page only hands it the invoicing integration.
jest.mock('~/components/settings/integrations/StripeIntegrationItemsList', () => ({
  __esModule: true,
  default: ({ integrationId }: { integrationId: string }) => (
    <div data-test="stripe-integration-items-list">{integrationId}</div>
  ),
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

// The page and its settings tab each read the connection: both get the same answer.
const mockQueryResult = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetStripeIntegrationsDetailsQuery: (...args: unknown[]) => mockQueryResult(...args),
  useGetStripeIntegrationsSettingsQuery: (...args: unknown[]) => mockQueryResult(...args),
}))

const buildQueryResult = (
  invoiceInStripe = false,
  invoicingIntegrationId: string | null = null,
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
      requireTermsOfServiceConsent: false,
      invoiceInStripe,
      invoicingIntegrationId,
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

const renderPage = (): ReturnType<typeof renderIntegrationPage> =>
  renderIntegrationPage(StripeIntegrationDetails, { useParams: { integrationId: 'test-id' } })

// The API refuses a whole query that carries a fragment it does not use.
const unusedFragments = (document: DocumentNode): string[] => {
  const used = new Set<string>()

  visit(document, {
    FragmentSpread: (node) => {
      used.add(node.name.value)
    },
  })

  return document.definitions
    .filter((definition) => definition.kind === Kind.FRAGMENT_DEFINITION)
    .map((definition) => definition.name.value)
    .filter((name) => !used.has(name))
}

describe('StripeIntegrationDetails', () => {
  afterEach(() => {
    cleanup()
    window.history.pushState({}, '', '/')
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
    window.history.pushState({}, '', CONNECTION_URL)
  })

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders integration name in header when loaded', async () => {
      mockQueryResult.mockReturnValue(buildQueryResult())

      await renderPage()

      await waitFor(() => {
        const viewName = screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)

        expect(viewName[0]).toHaveTextContent('Test Integration')
      })
    })
  })

  describe('GIVEN the connection does not invoice in Stripe', () => {
    it('THEN shows the connection as before, without tabs', async () => {
      mockQueryResult.mockReturnValue(buildQueryResult(false))

      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY).parentElement).toHaveTextContent(
        NO_VALUE_KEY,
      )
      expect(screen.queryByTestId(NAVIGATION_TAB_BAR_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByText(MAPPING_TAB)).not.toBeInTheDocument()
      expect(screen.queryByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the option was on before THEN the mapping stays out of reach', async () => {
      window.history.pushState({}, '', MAPPING_URL)
      mockQueryResult.mockReturnValue(buildQueryResult(false, 'invoicing-id'))

      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.queryByTestId(NAVIGATION_TAB_BAR_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the connection invoices in Stripe without an invoicing integration', () => {
    it('THEN shows the connection without tabs', async () => {
      mockQueryResult.mockReturnValue(buildQueryResult(true, null))

      await renderPage()

      expect(screen.getByText(INVOICE_IN_STRIPE_LABEL_KEY).parentElement).toHaveTextContent(
        YES_VALUE_KEY,
      )
      expect(screen.queryByTestId(NAVIGATION_TAB_BAR_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the organization has no product catalog', () => {
    beforeEach(() => {
      mockHasFeatureFlag.mockReturnValue(false)
      mockQueryResult.mockReturnValue(buildQueryResult(true, 'invoicing-id'))
    })

    it('THEN shows the connection without tabs and without the invoice in Stripe item', async () => {
      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.queryByText(INVOICE_IN_STRIPE_LABEL_KEY)).not.toBeInTheDocument()
      expect(screen.queryByTestId(NAVIGATION_TAB_BAR_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByText(MAPPING_TAB)).not.toBeInTheDocument()
    })

    it('WHEN the URL names the mapping tab THEN the mapping stays out of reach', async () => {
      window.history.pushState({}, '', MAPPING_URL)

      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.queryByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the connection invoices in Stripe', () => {
    beforeEach(() => {
      mockQueryResult.mockReturnValue(buildQueryResult(true, 'invoicing-id'))
    })

    it('THEN shows the settings and mapping tabs, each on its own URL', async () => {
      await renderPage()

      const tabs = screen.getAllByRole('tab')

      expect(tabs.map((tab) => tab.textContent)).toEqual([SETTINGS_TAB, MAPPING_TAB])
      expect(tabs.map((tab) => tab.getAttribute('href'))).toEqual([CONNECTION_URL, MAPPING_URL])
    })

    it('WHEN the URL has no tab THEN opens the settings', async () => {
      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.queryByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).not.toBeInTheDocument()
      expect(screen.getAllByRole('tab')[0]).toHaveAttribute('aria-selected', 'true')
    })

    it('WHEN the URL names the mapping tab THEN opens the mapping', async () => {
      window.history.pushState({}, '', MAPPING_URL)

      await renderPage()

      expect(screen.getByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).toHaveTextContent(
        'invoicing-id',
      )
      expect(screen.queryByText(CONNECTION_DETAILS_HEADLINE)).not.toBeInTheDocument()
      expect(screen.getAllByRole('tab')[1]).toHaveAttribute('aria-selected', 'true')
    })

    it('WHEN the URL names an unknown tab THEN opens the settings', async () => {
      window.history.pushState({}, '', `${CONNECTION_URL}/unknown`)

      await renderPage()

      expect(screen.getByText(CONNECTION_DETAILS_HEADLINE)).toBeInTheDocument()
      expect(screen.queryByTestId(STRIPE_INTEGRATION_ITEMS_LIST_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN invoice in Stripe was just turned on', () => {
    // One component type across renders, so the rerender updates the page like a refetch
    // does instead of mounting a fresh header.
    const renderThenTurnOn = async (): Promise<void> => {
      mockQueryResult.mockReturnValue(buildQueryResult(false))
      const { rerender } = render(<PageWithHeader />, {
        wrapper: ({ children }) => (
          <AllTheProviders useParams={{ integrationId: 'test-id' }}>{children}</AllTheProviders>
        ),
      })

      mockQueryResult.mockReturnValue(buildQueryResult(true, 'invoicing-id'))
      await act(async () => {
        rerender(<PageWithHeader />)
      })
    }

    it('WHEN reopening the edit action from the header THEN it opens on the saved value', async () => {
      const user = userEvent.setup()

      await renderThenTurnOn()

      await user.click(screen.getByText(ACTIONS))
      await user.click(screen.getByText(EDIT_ACTION))

      expect(mockOpenAddStripeDialog).toHaveBeenLastCalledWith(
        expect.objectContaining({ provider: expect.objectContaining({ invoiceInStripe: true }) }),
      )
    })

    it('THEN the mapping tab appears without leaving the page', async () => {
      await renderThenTurnOn()

      expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
        SETTINGS_TAB,
        MAPPING_TAB,
      ])
    })
  })

  describe('GIVEN the queries of the page', () => {
    it.each([
      ['the page', GetStripeIntegrationsDetailsDocument],
      ['the settings tab', GetStripeIntegrationsSettingsDocument],
    ])('THEN the query of %s carries no fragment it does not use', (_name, document) => {
      expect(unusedFragments(document)).toEqual([])
    })
  })

  describe('GIVEN the page is loading', () => {
    it('THEN renders loading state', async () => {
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      const { container } = await renderPage()

      expect(screen.queryByText('Test Integration')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
      expect(screen.queryByTestId(NAVIGATION_TAB_BAR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
