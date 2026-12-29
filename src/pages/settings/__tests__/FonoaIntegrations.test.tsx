import { cleanup, screen, waitFor } from '@testing-library/react'

import { GetFonoaIntegrationsListDocument, IntegrationTypeEnum } from '~/generated/graphql'

import {
  createIntegrationListLoadingMock,
  createIntegrationListMock,
  renderIntegrationPage,
} from './integrationTestHelpers'

import FonoaIntegrations from '../FonoaIntegrations'

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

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

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

const renderWithData = () =>
  renderIntegrationPage(FonoaIntegrations, {
    mocks: createIntegrationListMock(
      GetFonoaIntegrationsListDocument,
      IntegrationTypeEnum.Fonoa,
      'FonoaIntegration',
    ),
  })

const CONNECTION_OPTIONS_TEST_ID = 'plan-item-options'

describe('FonoaIntegrations', () => {
  afterEach(cleanup)

  beforeEach(() => {
    mockHasPermissions.mockReturnValue(true)
  })

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders connection items when data is loaded', async () => {
      await renderIntegrationPage(FonoaIntegrations, {
        mocks: createIntegrationListMock(
          GetFonoaIntegrationsListDocument,
          IntegrationTypeEnum.Fonoa,
          'FonoaIntegration',
        ),
      })

      await waitFor(() => {
        expect(screen.getByText('Test Connection')).toBeInTheDocument()
        expect(screen.getByText('test-code')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a user who can manage integrations', () => {
    it('THEN should show the connection options', async () => {
      await renderWithData()

      expect(await screen.findByTestId(CONNECTION_OPTIONS_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN a user who can only view integrations', () => {
    it('THEN should hide the connection options', async () => {
      mockHasPermissions.mockReturnValue(false)
      await renderWithData()

      expect(await screen.findByText('Test Connection')).toBeInTheDocument()
      expect(screen.queryByTestId(CONNECTION_OPTIONS_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the page is loading', () => {
    it('THEN shows loading skeletons while fetching', async () => {
      const { container } = await renderIntegrationPage(FonoaIntegrations, {
        mocks: createIntegrationListLoadingMock(
          GetFonoaIntegrationsListDocument,
          IntegrationTypeEnum.Fonoa,
        ),
      })

      expect(screen.queryByText('Test Connection')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })
})
