import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'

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

const buildQueryResult = () => ({
  data: {
    paymentProvider: PROVIDER,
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
