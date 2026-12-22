import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'
import { AllTheProviders } from '~/test-utils'

import { renderIntegrationPage } from './integrationTestHelpers'

import WhopIntegrationDetails, {
  WHOP_INTEGRATION_DETAILS_EDIT_BUTTON_TEST_ID,
} from '../WhopIntegrationDetails'

const mockOpenAddWhopDialog = jest.fn()
const mockQueryResult = jest.fn()

jest.mock('~/components/settings/integrations/AddWhopDialog', () => ({
  useAddWhopDialog: () => ({ openAddWhopDialog: mockOpenAddWhopDialog }),
}))
jest.mock('~/components/settings/integrations/DeleteWhopIntegrationDialog', () => ({
  useDeleteWhopIntegrationDialog: () => ({ openDeleteWhopIntegrationDialog: jest.fn() }),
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

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useWhopIntegrationDetailsQuery: (...args: unknown[]) => mockQueryResult(...args),
}))

const PROVIDER = {
  __typename: 'WhopProvider',
  id: 'whop-1',
  name: 'Whop Prod',
  code: 'whop_prod',
  apiKey: '••••••••key',
  accountId: 'biz_123',
  sandbox: false,
  successRedirectUrl: 'https://example.com/success',
}

const ACTIONS = 'text_626162c62f790600f850b6fe'
const EDIT_ACTION = 'text_65845f35d7d69c3ab4793dac'
const COMMUNITY_WARNING = 'text_1733303404277q80b216p5zr'

const PageWithHeader = () => (
  <>
    <MainHeader />
    <WhopIntegrationDetails />
  </>
)

const buildQueryResult = (provider = PROVIDER) => ({
  data: {
    paymentProvider: provider,
    paymentProviders: { __typename: 'PaymentProviderCollection', collection: [] },
  },
  loading: false,
})

describe('WhopIntegrationDetails', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the connection is loaded', () => {
    beforeEach(() => {
      mockQueryResult.mockReturnValue(buildQueryResult())
    })

    it('THEN shows its name in the header', async () => {
      await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      await waitFor(() => {
        expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
          'Whop Prod',
        )
      })
    })

    it('THEN shows its code, obfuscated key, account id and success URL', async () => {
      const { container } = await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      expect(container).toHaveTextContent('whop_prod')
      expect(container).toHaveTextContent('••••••••key')
      expect(container).toHaveTextContent('biz_123')
      expect(container).toHaveTextContent('https://example.com/success')
    })

    it('THEN does not show the community integration warning', async () => {
      await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      expect(screen.queryByText(COMMUNITY_WARNING)).not.toBeInTheDocument()
    })

    it('THEN queries the connection with the Whop provider type', async () => {
      await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      expect(mockQueryResult).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: expect.objectContaining({ id: 'whop-1', type: 'whop' }),
          skip: false,
        }),
      )
    })

    describe('WHEN clicking Edit', () => {
      it('THEN opens the edit dialog with the connection', async () => {
        const user = userEvent.setup()

        await renderIntegrationPage(WhopIntegrationDetails, {
          useParams: { integrationId: 'whop-1' },
        })

        const editButton = screen.getByTestId(WHOP_INTEGRATION_DETAILS_EDIT_BUTTON_TEST_ID)

        expect(editButton).toBeEnabled()

        await user.click(editButton)

        expect(mockOpenAddWhopDialog).toHaveBeenCalledWith(
          expect.objectContaining({ provider: PROVIDER }),
        )
      })
    })
  })

  describe('GIVEN the success URL was just edited', () => {
    it('WHEN reopening the edit action from the header THEN it opens on the saved values', async () => {
      const user = userEvent.setup()

      mockQueryResult.mockReturnValue(buildQueryResult())
      // One component type across renders, so the rerender updates the page like a refetch
      // does instead of mounting a fresh header.
      const { rerender } = render(<PageWithHeader />, {
        wrapper: ({ children }) => (
          <AllTheProviders useParams={{ integrationId: 'whop-1' }}>{children}</AllTheProviders>
        ),
      })

      const saved = { ...PROVIDER, successRedirectUrl: 'https://example.com/saved' }

      mockQueryResult.mockReturnValue(buildQueryResult(saved))
      await act(async () => {
        rerender(<PageWithHeader />)
      })

      await user.click(screen.getByText(ACTIONS))
      await user.click(screen.getByText(EDIT_ACTION))

      expect(mockOpenAddWhopDialog).toHaveBeenLastCalledWith(
        expect.objectContaining({ provider: saved }),
      )
    })
  })

  describe('GIVEN cached data while the query refreshes', () => {
    it('THEN keeps showing the fields instead of skeletons', async () => {
      mockQueryResult.mockReturnValue({ ...buildQueryResult(), loading: true })

      const { container } = await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      expect(container).toHaveTextContent('whop_prod')
      expect(container.querySelector('.animate-pulse')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the connection is loading', () => {
    it('THEN disables Edit and shows skeletons', async () => {
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      const { container } = await renderIntegrationPage(WhopIntegrationDetails, {
        useParams: { integrationId: 'whop-1' },
      })

      expect(screen.getByTestId(WHOP_INTEGRATION_DETAILS_EDIT_BUTTON_TEST_ID)).toBeDisabled()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })
})
