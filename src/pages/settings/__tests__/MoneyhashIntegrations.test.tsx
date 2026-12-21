import { cleanup, screen, waitFor } from '@testing-library/react'

import { GetMoneyhashIntegrationsListDocument, ProviderTypeEnum } from '~/generated/graphql'

import {
  createPaymentProviderListLoadingMock,
  createPaymentProviderListMock,
  renderIntegrationPage,
} from './integrationTestHelpers'

import MoneyhashIntegrations, {
  MONEYHASH_INTEGRATIONS_ADD_BUTTON_TEST_ID,
} from '../MoneyhashIntegrations'

let mockIsSandbox = false

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox, productionPath: null }),
}))
jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))
jest.mock('~/components/settings/integrations/AddMoneyhashDialog', () => ({
  useAddMoneyhashDialog: () => ({
    openAddMoneyhashDialog: jest.fn(),
  }),
}))
jest.mock('~/components/settings/integrations/DeleteMoneyhashIntegrationDialog', () => ({
  useDeleteMoneyhashIntegrationDialog: () => ({
    openDeleteMoneyhashIntegrationDialog: jest.fn(),
  }),
}))

describe('MoneyhashIntegrations', () => {
  afterEach(cleanup)

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders connection items when data is loaded', async () => {
      await renderIntegrationPage(MoneyhashIntegrations, {
        mocks: createPaymentProviderListMock(
          GetMoneyhashIntegrationsListDocument,
          ProviderTypeEnum.Moneyhash,
          'MoneyhashProvider',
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
      const { container } = await renderIntegrationPage(MoneyhashIntegrations, {
        mocks: createPaymentProviderListLoadingMock(
          GetMoneyhashIntegrationsListDocument,
          ProviderTypeEnum.Moneyhash,
        ),
      })

      expect(screen.queryByText('Test Connection')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })

  describe('GIVEN the organization can create integrations', () => {
    const renderLoadedPage = async (): Promise<void> => {
      await renderIntegrationPage(MoneyhashIntegrations, {
        mocks: createPaymentProviderListMock(
          GetMoneyhashIntegrationsListDocument,
          ProviderTypeEnum.Moneyhash,
          'MoneyhashProvider',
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

        expect(screen.getByTestId(MONEYHASH_INTEGRATIONS_ADD_BUTTON_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN does not offer to add a connection, which a sandbox refuses', async () => {
        mockIsSandbox = true

        await renderLoadedPage()

        expect(
          screen.queryByTestId(MONEYHASH_INTEGRATIONS_ADD_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })
})
