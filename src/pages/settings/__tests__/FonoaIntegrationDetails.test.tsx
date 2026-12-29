import { cleanup, screen, waitFor } from '@testing-library/react'

import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'

import { renderIntegrationPage } from './integrationTestHelpers'

import FonoaIntegrationDetails from '../FonoaIntegrationDetails'

jest.mock('~/components/settings/integrations/AddFonoaDialog', () => ({
  useAddFonoaDialog: () => ({
    openAddFonoaDialog: jest.fn(),
  }),
}))
jest.mock('~/components/settings/integrations/DeleteFonoaIntegrationDialog', () => ({
  useDeleteFonoaIntegrationDialog: () => ({
    openDeleteFonoaIntegrationDialog: jest.fn(),
  }),
}))
jest.mock('~/components/settings/integrations/FonoaIntegrationSettings', () => ({
  __esModule: true,
  default: () => null,
}))
const mockItemsListProps = jest.fn()

jest.mock('~/components/settings/integrations/FonoaIntegrationItemsList', () => ({
  __esModule: true,
  default: (props: { integrationId: string }) => {
    mockItemsListProps(props)

    return null
  },
}))

const mockQueryResult = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetFonoaIntegrationsDetailsQuery: (...args: unknown[]) => mockQueryResult(...args),
}))

describe('FonoaIntegrationDetails', () => {
  afterEach(cleanup)

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders integration name in header when loaded', async () => {
      mockQueryResult.mockReturnValue({
        data: {
          integration: {
            __typename: 'FonoaIntegration',
            id: 'test-id',
            name: 'Test Integration',
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
        loading: false,
      })

      await renderIntegrationPage(FonoaIntegrationDetails, {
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

      const { container } = await renderIntegrationPage(FonoaIntegrationDetails, {
        useParams: { integrationId: 'test-id' },
      })

      expect(screen.queryByText('Test Integration')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })

  describe('GIVEN the items tab is opened before the details query resolves', () => {
    it('THEN passes the route integration id to the items list', async () => {
      window.history.pushState({}, '', '/settings/integrations/lago/fonoa/test-id/items')
      mockQueryResult.mockReturnValue({ data: undefined, loading: true })

      await renderIntegrationPage(FonoaIntegrationDetails, {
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
})
