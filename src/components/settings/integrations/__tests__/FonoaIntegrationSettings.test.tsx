import { act, cleanup, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { generatePath } from 'react-router'

import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { FONOA_INTEGRATION_ROUTE, INTEGRATIONS_ROUTE } from '~/core/router/SettingRoutes'
import { FonoaEnvironmentEnum, IntegrationTypeEnum } from '~/generated/graphql'
import { renderIntegrationPage } from '~/pages/settings/__tests__/integrationTestHelpers'

import FonoaIntegrationSettings from '../FonoaIntegrationSettings'

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

const mockOpenAddFonoaDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddFonoaDialog', () => ({
  useAddFonoaDialog: () => ({ openAddFonoaDialog: mockOpenAddFonoaDialog }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const mockNavigate = jest.fn()

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

const mockQueryResult = jest.fn()
const mockRetryAll = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetFonoaIntegrationSettingsQuery: (...args: unknown[]) => mockQueryResult(...args),
  useRetryAllFonoaInvoicesMutation: () => [mockRetryAll],
}))

const PRODUCTION_LABEL = 'text_17954342416893m90kxj9h0j'
const TEST_LABEL = 'text_1797889460615hapjqhgk82s'
const LOOKUP_ENABLED_LABEL = 'text_1752158016615j1gk6ew4q3t'
const LOOKUP_DISABLED_LABEL = 'text_1752157864305e5ihvtb7dys'
const MAPPINGS_MISSING_ALERT = 'text_179788946061533522wavv2m'
const EDIT_LABEL = 'text_62b1edddbf5f461ab9712787'
const RETRY_LABEL = 'text_66ba5a76e614f000a738c97e'

const integration = ({
  environment = FonoaEnvironmentEnum.Production,
  lookupEnabled = true,
  hasMappingsConfigured = true,
  failedInvoicesCount = 0,
  fonoaConnectionsCount = 0,
} = {}) => ({
  data: {
    integration: {
      __typename: 'FonoaIntegration',
      id: 'test-id',
      name: 'Test Integration',
      code: 'test_integration',
      apiKey: '••••1234',
      environment,
      failedInvoicesCount,
      hasMappingsConfigured,
      lookupEnabled,
    },
    integrations: {
      __typename: 'IntegrationCollection',
      collection: Array.from({ length: fonoaConnectionsCount }, (_, index) => ({
        __typename: 'FonoaIntegration',
        id: `fonoa-${index}`,
      })),
    },
  },
  loading: false,
})

const INTEGRATIONS_PATH = generatePath(INTEGRATIONS_ROUTE, {
  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
})
const FONOA_LIST_PATH = generatePath(FONOA_INTEGRATION_ROUTE, {
  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
})

const renderSettings = () =>
  renderIntegrationPage(FonoaIntegrationSettings, { useParams: { integrationId: 'test-id' } })

describe('FonoaIntegrationSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
  })
  afterEach(cleanup)

  describe('GIVEN a production connection with lookup enabled', () => {
    it('THEN should show its name, code, obfuscated key, environment and lookup', async () => {
      mockQueryResult.mockReturnValue(integration())

      await renderSettings()

      expect(screen.getByText('Test Integration')).toBeInTheDocument()
      expect(screen.getByText('test_integration')).toBeInTheDocument()
      expect(screen.getByText('••••1234')).toBeInTheDocument()
      expect(screen.getByText(PRODUCTION_LABEL)).toBeInTheDocument()
      expect(screen.getByText(LOOKUP_ENABLED_LABEL)).toBeInTheDocument()
      expect(screen.queryByText(MAPPINGS_MISSING_ALERT)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a test connection with lookup disabled', () => {
    it('THEN should show the test environment and the disabled lookup', async () => {
      mockQueryResult.mockReturnValue(
        integration({ environment: FonoaEnvironmentEnum.Test, lookupEnabled: false }),
      )

      await renderSettings()

      expect(screen.getByText(TEST_LABEL)).toBeInTheDocument()
      expect(screen.getByText(LOOKUP_DISABLED_LABEL)).toBeInTheDocument()
    })
  })

  describe('GIVEN a connection without mappings', () => {
    it('THEN should show the missing mappings alert', async () => {
      mockQueryResult.mockReturnValue(integration({ hasMappingsConfigured: false }))

      await renderSettings()

      expect(screen.getByText(MAPPINGS_MISSING_ALERT)).toBeInTheDocument()
    })
  })

  describe('GIVEN a user who can edit integrations', () => {
    describe('WHEN clicking Edit', () => {
      it('THEN should open the edit dialog with the connection', async () => {
        mockQueryResult.mockReturnValue(integration())

        await renderSettings()
        await userEvent.click(screen.getByRole('button', { name: EDIT_LABEL }))

        expect(mockOpenAddFonoaDialog).toHaveBeenCalledWith(
          expect.objectContaining({
            integration: expect.objectContaining({ id: 'test-id' }),
          }),
        )
      })
    })
  })

  describe('GIVEN the connection is deleted from the edit dialog', () => {
    const deleteFromDialog = async () => {
      await renderSettings()
      await userEvent.click(screen.getByRole('button', { name: EDIT_LABEL }))

      act(() => {
        mockOpenAddFonoaDialog.mock.calls[0][0].deleteDialogCallback()
      })
    }

    it('THEN should count only the Fonoa connections', async () => {
      mockQueryResult.mockReturnValue(integration())

      await renderSettings()

      expect(mockQueryResult).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: expect.objectContaining({ integrationsType: [IntegrationTypeEnum.Fonoa] }),
        }),
      )
    })

    describe('WHEN it was the last Fonoa connection', () => {
      it('THEN should go to the integrations page', async () => {
        mockQueryResult.mockReturnValue(integration({ fonoaConnectionsCount: 1 }))

        await deleteFromDialog()

        expect(mockNavigate).toHaveBeenCalledWith(INTEGRATIONS_PATH)
        expect(mockNavigate).not.toHaveBeenCalledWith(FONOA_LIST_PATH)
      })
    })

    describe('WHEN another Fonoa connection remains', () => {
      it('THEN should go to the Fonoa connections list', async () => {
        mockQueryResult.mockReturnValue(integration({ fonoaConnectionsCount: 2 }))

        await deleteFromDialog()

        expect(mockNavigate).toHaveBeenCalledWith(FONOA_LIST_PATH)
        expect(mockNavigate).not.toHaveBeenCalledWith(INTEGRATIONS_PATH)
      })
    })
  })

  describe('GIVEN a user who cannot edit integrations', () => {
    it('THEN should hide the Edit button', async () => {
      mockHasPermissions.mockReturnValue(false)
      mockQueryResult.mockReturnValue(integration())

      await renderSettings()

      expect(screen.queryByRole('button', { name: EDIT_LABEL })).not.toBeInTheDocument()
    })
  })

  describe('GIVEN failed invoices', () => {
    describe('WHEN clicking retry', () => {
      it('THEN should retry all the failed invoices', async () => {
        mockQueryResult.mockReturnValue(integration({ failedInvoicesCount: 2 }))

        await renderSettings()
        await act(() => userEvent.click(screen.getByRole('button', { name: RETRY_LABEL })))

        expect(mockRetryAll).toHaveBeenCalledWith({ variables: { input: {} } })
      })
    })
  })

  describe('GIVEN no failed invoice', () => {
    it('THEN should disable the retry button', async () => {
      mockQueryResult.mockReturnValue(integration())

      await renderSettings()

      expect(screen.getByRole('button', { name: RETRY_LABEL })).toBeDisabled()
    })
  })
})
