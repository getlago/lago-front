import { cleanup, screen, waitFor } from '@testing-library/react'

import { GetGocardlessIntegrationsListDocument, ProviderTypeEnum } from '~/generated/graphql'

import {
  createPaymentProviderListLoadingMock,
  createPaymentProviderListMock,
  renderIntegrationPage,
} from './integrationTestHelpers'

import GocardlessIntegrations, {
  GOCARDLESS_INTEGRATIONS_ADD_BUTTON_TEST_ID,
} from '../GocardlessIntegrations'

let mockIsSandbox = false

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox, productionPath: null }),
}))
jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))

jest.mock('~/components/settings/integrations/AddGocardlessDialog', () => ({
  useAddGocardlessDialog: () => ({ openAddGocardlessDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/DeleteGocardlessIntegrationDialog', () => ({
  useDeleteGocardlessIntegrationDialog: () => ({
    openDeleteGocardlessIntegrationDialog: jest.fn(),
  }),
}))

describe('GocardlessIntegrations', () => {
  afterEach(cleanup)

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders connection items when data is loaded', async () => {
      await renderIntegrationPage(GocardlessIntegrations, {
        mocks: createPaymentProviderListMock(
          GetGocardlessIntegrationsListDocument,
          ProviderTypeEnum.Gocardless,
          'GocardlessProvider',
        ),
      })

      await waitFor(() => {
        expect(screen.getByText('Test Connection')).toBeInTheDocument()
        expect(screen.getByText('test-code')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the page is loading', () => {
    it('THEN shows loading skeletons while fetching', async () => {
      const { container } = await renderIntegrationPage(GocardlessIntegrations, {
        mocks: createPaymentProviderListLoadingMock(
          GetGocardlessIntegrationsListDocument,
          ProviderTypeEnum.Gocardless,
        ),
      })

      expect(screen.queryByText('Test Connection')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })

  describe('GIVEN the organization can create integrations', () => {
    const renderLoadedPage = async (): Promise<void> => {
      await renderIntegrationPage(GocardlessIntegrations, {
        mocks: createPaymentProviderListMock(
          GetGocardlessIntegrationsListDocument,
          ProviderTypeEnum.Gocardless,
          'GocardlessProvider',
        ),
      })

      await waitFor(() => {
        expect(screen.getByText('Test Connection')).toBeInTheDocument()
      })
    }

    afterEach(() => {
      mockIsSandbox = false
    })

    describe('WHEN the organization is a production one', () => {
      it('THEN offers to add a connection', async () => {
        await renderLoadedPage()

        expect(screen.getByTestId(GOCARDLESS_INTEGRATIONS_ADD_BUTTON_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN does not offer to add a connection, which a sandbox refuses', async () => {
        mockIsSandbox = true

        await renderLoadedPage()

        expect(
          screen.queryByTestId(GOCARDLESS_INTEGRATIONS_ADD_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })
})
