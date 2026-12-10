import { cleanup, screen, waitFor } from '@testing-library/react'

import { GetWhopIntegrationsListDocument, ProviderTypeEnum } from '~/generated/graphql'

import {
  createPaymentProviderListLoadingMock,
  createPaymentProviderListMock,
  renderIntegrationPage,
} from './integrationTestHelpers'

import WhopIntegrations from '../WhopIntegrations'

jest.mock('~/components/settings/integrations/AddWhopDialog', () => ({
  useAddWhopDialog: () => ({ openAddWhopDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/DeleteWhopIntegrationDialog', () => ({
  useDeleteWhopIntegrationDialog: () => ({
    openDeleteWhopIntegrationDialog: () => null,
  }),
}))

describe('WhopIntegrations', () => {
  afterEach(cleanup)

  describe('GIVEN the page is rendered with data', () => {
    it('THEN renders connection items when data is loaded', async () => {
      await renderIntegrationPage(WhopIntegrations, {
        mocks: createPaymentProviderListMock(
          GetWhopIntegrationsListDocument,
          ProviderTypeEnum.Whop,
          'WhopProvider',
          [
            {
              id: 'test-id-1',
              name: 'Test Connection',
              code: 'test-code',
              apiKey: '••••••••key',
              accountId: 'biz_123',
              sandbox: false,
              successRedirectUrl: null,
            },
          ],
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
      const { container } = await renderIntegrationPage(WhopIntegrations, {
        mocks: createPaymentProviderListLoadingMock(
          GetWhopIntegrationsListDocument,
          ProviderTypeEnum.Whop,
        ),
      })

      expect(screen.queryByText('Test Connection')).not.toBeInTheDocument()
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument()
    })
  })
})
