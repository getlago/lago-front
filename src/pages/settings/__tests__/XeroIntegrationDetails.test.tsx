import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'

import { renderIntegrationPage } from './integrationTestHelpers'

import XeroIntegrationDetails from '../XeroIntegrationDetails'

const mockReconnect = jest.fn()
const mockAddToast = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))
jest.mock('~/components/settings/integrations/useNangoConnect', () => ({
  useNangoConnect: () => ({ reconnect: mockReconnect }),
}))
jest.mock('~/components/settings/integrations/AddXeroDialog', () => ({
  useAddXeroDialog: () => ({ openAddXeroDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/DeleteXeroIntegrationDialog', () => ({
  useDeleteXeroIntegrationDialog: () => ({ openDeleteXeroIntegrationDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/XeroIntegrationSettings', () => ({
  __esModule: true,
  default: () => null,
}))
const mockItemsListProps = jest.fn()

jest.mock('~/components/settings/integrations/XeroIntegrationItemsList', () => ({
  __esModule: true,
  default: (props: { integrationId: string }) => {
    mockItemsListProps(props)

    return null
  },
}))

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))
const mockQueryResult = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetXeroIntegrationsDetailsQuery: (...args: unknown[]) => mockQueryResult(...args),
}))

describe('XeroIntegrationDetails', () => {
  afterEach(cleanup)
  beforeEach(() => mockHasPermissions.mockReturnValue(true))

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders integration name in header when loaded', async () => {
      mockQueryResult.mockReturnValue({
        data: {
          integration: {
            __typename: 'XeroIntegration',
            id: 'test-id',
            name: 'Test Integration',
            connectionId: 'xero-conn-123',
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
        loading: false,
      })

      await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await waitFor(() => {
        const viewName = screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)

        expect(viewName[0]).toHaveTextContent('Test Integration')
      })
    })
  })

  describe('GIVEN the page is loading', () => {
    it('THEN renders loading state', async () => {
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      const { container } = await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      expect(screen.queryByText('Test Integration')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })

  describe('GIVEN the items tab is opened before the details query resolves', () => {
    it('THEN passes the route integration id to the items list', async () => {
      window.history.pushState({}, '', '/settings/integrations/lago/xero/test-id/items')
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await waitFor(() => {
        expect(mockItemsListProps).toHaveBeenCalledWith(
          expect.objectContaining({ integrationId: 'test-id' }),
        )
      })

      window.history.pushState({}, '', '/')
    })
  })

  describe('GIVEN the integration is re-authenticated', () => {
    beforeEach(() => {
      mockReconnect.mockClear()
      mockAddToast.mockClear()
      mockQueryResult.mockReturnValue({
        data: {
          integration: {
            __typename: 'XeroIntegration',
            id: 'test-id',
            name: 'Test Integration',
            connectionId: 'xero-conn-123',
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
        loading: false,
      })
    })

    it('THEN re-authorizes through the backend reconnect session and shows the success toast', async () => {
      mockReconnect.mockResolvedValue(undefined)

      await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await userEvent.click(await screen.findByRole('button', { name: /Actions/ }))
      await userEvent.click(await screen.findByRole('button', { name: /Re-authenticate/ }))

      await waitFor(() => expect(mockReconnect).toHaveBeenCalledWith({ integrationId: 'test-id' }))
      await waitFor(() =>
        expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' })),
      )
    })

    it('THEN shows the error toast when the re-authentication fails', async () => {
      mockReconnect.mockRejectedValue(new Error('failed'))

      await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await userEvent.click(await screen.findByRole('button', { name: /Actions/ }))
      await userEvent.click(await screen.findByRole('button', { name: /Re-authenticate/ }))

      await waitFor(() =>
        expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
      )
    })
  })

  describe('GIVEN a member without integration update permission', () => {
    it('THEN hides the re-authenticate action', async () => {
      mockHasPermissions.mockReturnValue(false)
      mockQueryResult.mockReturnValue({
        data: {
          integration: {
            __typename: 'XeroIntegration',
            id: 'test-id',
            name: 'Test Integration',
            connectionId: 'xero-conn-123',
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
        loading: false,
      })

      await renderIntegrationPage(XeroIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      await userEvent.click(await screen.findByRole('button', { name: /Actions/ }))

      expect(screen.queryByRole('button', { name: /Re-authenticate/ })).not.toBeInTheDocument()
    })
  })
})
