import { MockedResponse } from '@apollo/client/testing'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { addToast } from '~/core/apolloClient'
import {
  ApiKeysPermissionsEnum,
  CreateApiKeyDocument,
  EventsStoreEnum,
  FeatureFlagEnum,
  GetApiKeyToEditDocument,
  PremiumIntegrationTypeEnum,
  UpdateApiKeyDocument,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import ApiKeysForm, {
  API_KEYS_FORM_CANCEL_BUTTON_TEST_ID,
  API_KEYS_FORM_CLOSE_BUTTON_TEST_ID,
  API_KEYS_FORM_HEADER_TITLE_TEST_ID,
  API_KEYS_FORM_LAST_USED_ALERT_TEST_ID,
  API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID,
  API_KEYS_FORM_PREMIUM_BANNER_TEST_ID,
  API_KEYS_FORM_PREMIUM_BUTTON_TEST_ID,
  getApiKeysFormPermissionRowTestId,
} from '../ApiKeysForm'

// Mock dependencies
jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const mockGoBack = jest.fn()

jest.mock('~/hooks/core/useLocationHistory', () => ({
  useLocationHistory: () => ({
    goBack: mockGoBack,
  }),
}))

jest.mock('~/hooks/useDeveloperTool', () => ({
  useDeveloperTool: () => ({
    panelOpen: false,
    closePanel: jest.fn(),
    openPanel: jest.fn(),
  }),
}))

const mockUseOrganizationInfos = jest.fn()
const mockHasFeatureFlag = jest.fn()

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockUseOrganizationInfos(),
}))

const mockApiKeyData = {
  apiKey: {
    id: 'api-key-123',
    name: 'Test API Key',
    lastUsedAt: '2024-01-15T10:30:00Z',
    permissions: {
      [ApiKeysPermissionsEnum.AddOn]: ['read', 'write'],
      [ApiKeysPermissionsEnum.BillableMetric]: ['read'],
      [ApiKeysPermissionsEnum.Customer]: ['read', 'write'],
    },
  },
}

const getApiKeyMock: MockedResponse = {
  request: {
    query: GetApiKeyToEditDocument,
    variables: { apiKeyId: 'api-key-123' },
  },
  result: {
    data: mockApiKeyData,
  },
}

const createApiKeyMock: MockedResponse = {
  request: {
    query: CreateApiKeyDocument,
    variables: {
      input: {
        name: 'New API Key',
        permissions: undefined,
      },
    },
  },
  result: {
    data: {
      createApiKey: {
        id: 'new-api-key-456',
      },
    },
  },
}

const updateApiKeyMock: MockedResponse = {
  request: {
    query: UpdateApiKeyDocument,
    variables: {
      input: {
        id: 'api-key-123',
        name: 'Updated API Key',
        permissions: undefined,
      },
    },
  },
  result: {
    data: {
      updateApiKey: {
        id: 'api-key-123',
      },
    },
  },
}

describe('ApiKeysForm', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasFeatureFlag.mockReturnValue(false)
    mockUseOrganizationInfos.mockReturnValue({
      organization: {
        premiumIntegrations: [],
      },
      hasFeatureFlag: mockHasFeatureFlag,
    })
    // Reset useParams mock for each test
    const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

    useParamsMock.mockReturnValue({})
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN the form is in create mode', () => {
    describe('WHEN the component renders', () => {
      it('THEN should display the header title for creation', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_HEADER_TITLE_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should display the close button', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_CLOSE_BUTTON_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should display the cancel button', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_CANCEL_BUTTON_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should display an empty name input field', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          const nameInput = screen.getByRole('textbox')

          expect(nameInput).toBeInTheDocument()
          expect(nameInput).toHaveValue('')
        })
      })

      it('THEN should not display the last used alert', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(
            screen.queryByTestId(API_KEYS_FORM_LAST_USED_ALERT_TEST_ID),
          ).not.toBeInTheDocument()
        })
      })
    })

    describe('WHEN user does not have premium access', () => {
      it('THEN should display the premium banner', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PREMIUM_BANNER_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should display the premium upgrade button', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PREMIUM_BUTTON_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should not display the permissions table', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(
            screen.queryByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID),
          ).not.toBeInTheDocument()
        })
      })
    })

    describe('WHEN user has premium access', () => {
      beforeEach(() => {
        mockUseOrganizationInfos.mockReturnValue({
          organization: {
            premiumIntegrations: [PremiumIntegrationTypeEnum.ApiPermissions],
          },
          hasFeatureFlag: mockHasFeatureFlag,
        })
      })

      it('THEN should display the permissions table', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should not display the premium banner', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.queryByTestId(API_KEYS_FORM_PREMIUM_BANNER_TEST_ID)).not.toBeInTheDocument()
        })
      })
    })

    describe('WHEN user fills the form and submits', () => {
      it('THEN should call createApiKey mutation with form values', async () => {
        const user = userEvent.setup()

        render(<ApiKeysForm />, { mocks: [createApiKeyMock] })

        await waitFor(() => {
          expect(screen.getByRole('textbox')).toBeInTheDocument()
        })

        const nameInput = screen.getByRole('textbox')

        await user.type(nameInput, 'New API Key')

        const submitButton = screen.getByRole('button', { name: /add api key/i })

        await user.click(submitButton)

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })
      })
    })

    describe('WHEN user clicks the cancel button', () => {
      it('THEN should call goBack to navigate away', async () => {
        const user = userEvent.setup()

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_CANCEL_BUTTON_TEST_ID)).toBeInTheDocument()
        })

        const cancelButton = screen.getByTestId(API_KEYS_FORM_CANCEL_BUTTON_TEST_ID)

        await user.click(cancelButton)

        expect(mockGoBack).toHaveBeenCalled()
      })
    })

    describe('WHEN user clicks the close button', () => {
      it('THEN should call goBack to navigate away', async () => {
        const user = userEvent.setup()

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_CLOSE_BUTTON_TEST_ID)).toBeInTheDocument()
        })

        const closeButton = screen.getByTestId(API_KEYS_FORM_CLOSE_BUTTON_TEST_ID)

        await user.click(closeButton)

        expect(mockGoBack).toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the form is in edit mode', () => {
    beforeEach(() => {
      const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

      useParamsMock.mockReturnValue({
        apiKeyId: 'api-key-123',
      })
    })

    describe('WHEN the component renders', () => {
      it('THEN should display the header title for editing', async () => {
        render(<ApiKeysForm />, { mocks: [getApiKeyMock] })

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_HEADER_TITLE_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should display the last used alert when API key has been used', async () => {
        render(<ApiKeysForm />, { mocks: [getApiKeyMock] })

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_LAST_USED_ALERT_TEST_ID)).toBeInTheDocument()
        })
      })

      it('THEN should populate the name input with existing value', async () => {
        render(<ApiKeysForm />, { mocks: [getApiKeyMock] })

        await waitFor(() => {
          const nameInput = screen.getByRole('textbox')

          expect(nameInput).toHaveValue('Test API Key')
        })
      })
    })

    describe('WHEN user updates the form and submits', () => {
      it('THEN should call updateApiKey mutation with form values', async () => {
        const user = userEvent.setup()

        render(<ApiKeysForm />, { mocks: [getApiKeyMock, updateApiKeyMock] })

        await waitFor(() => {
          expect(screen.getByRole('textbox')).toHaveValue('Test API Key')
        })

        const nameInput = screen.getByRole('textbox')

        await user.clear(nameInput)
        await user.type(nameInput, 'Updated API Key')

        const submitButton = screen.getByRole('button', { name: /save/i })

        await user.click(submitButton)

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })
      })
    })
  })

  describe('GIVEN the form has premium permissions enabled', () => {
    beforeEach(() => {
      mockUseOrganizationInfos.mockReturnValue({
        organization: {
          premiumIntegrations: [PremiumIntegrationTypeEnum.ApiPermissions],
        },
        hasFeatureFlag: mockHasFeatureFlag,
      })
    })

    describe('WHEN user interacts with the permissions table', () => {
      it('THEN should display checkboxes for read and write permissions', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        // The table should contain checkbox inputs
        await waitFor(() => {
          const checkboxInputs = document.querySelectorAll('input[type="checkbox"]')

          expect(checkboxInputs.length).toBeGreaterThan(0)
        })
      })
    })

    describe('WHEN user clicks the select-all read header checkbox', () => {
      it('THEN should toggle all read permissions on then off', async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        const table = screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)
        const headerCheckboxes = table.querySelectorAll('thead input[type="checkbox"]')
        const readHeaderCheckbox = headerCheckboxes[0] as HTMLInputElement

        expect(readHeaderCheckbox).toBeDefined()

        // Default state: all permissions have canRead=true, so header checkbox is checked
        // First click: sets all to false (since all are currently true)
        await user.click(readHeaderCheckbox)

        await waitFor(() => {
          const rows = table.querySelectorAll('tbody tr')

          rows.forEach((row) => {
            const rowReadCheckbox = row.querySelectorAll(
              'input[type="checkbox"]',
            )[0] as HTMLInputElement

            expect(rowReadCheckbox.checked).toBe(false)
          })
        })

        // Second click: now all are false, so sets all to true
        await user.click(readHeaderCheckbox)

        await waitFor(() => {
          const rows = table.querySelectorAll('tbody tr')

          rows.forEach((row) => {
            const rowReadCheckbox = row.querySelectorAll(
              'input[type="checkbox"]',
            )[0] as HTMLInputElement

            expect(rowReadCheckbox.checked).toBe(true)
          })
        })
      })
    })

    describe('WHEN user toggles an individual permission row checkbox', () => {
      it('THEN should toggle only that specific permission', async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        const table = screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)
        const rows = table.querySelectorAll('tbody tr')

        const firstRow = rows[0] as HTMLTableRowElement
        const firstRowReadCheckbox = firstRow.querySelectorAll(
          'input[type="checkbox"]',
        )[0] as HTMLInputElement
        const secondRow = rows[1] as HTMLTableRowElement
        const secondRowReadCheckbox = secondRow.querySelectorAll(
          'input[type="checkbox"]',
        )[0] as HTMLInputElement

        const initialValue = firstRowReadCheckbox.checked
        const secondRowInitialValue = secondRowReadCheckbox.checked

        // Click to toggle first row only
        await user.click(firstRowReadCheckbox)

        await waitFor(() => {
          expect(firstRowReadCheckbox.checked).toBe(!initialValue)
        })

        // Second row should remain unchanged
        expect(secondRowReadCheckbox.checked).toBe(secondRowInitialValue)
      })
    })

    describe('WHEN the organization has no product catalog feature flag', () => {
      beforeEach(() => {
        mockHasFeatureFlag.mockReturnValue(false)
      })

      it('THEN should display only the resources available without the product catalog', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        ;[
          ApiKeysPermissionsEnum.Alert,
          ApiKeysPermissionsEnum.ApiLog,
          ApiKeysPermissionsEnum.Coupon,
          ApiKeysPermissionsEnum.PaymentReceipt,
          ApiKeysPermissionsEnum.Plan,
        ].forEach((permission) => {
          expect(
            screen.getByTestId(getApiKeysFormPermissionRowTestId(permission)),
          ).toBeInTheDocument()
        })
        ;[
          ApiKeysPermissionsEnum.Contract,
          ApiKeysPermissionsEnum.Product,
          ApiKeysPermissionsEnum.RateCard,
        ].forEach((permission) => {
          expect(
            screen.queryByTestId(getApiKeysFormPermissionRowTestId(permission)),
          ).not.toBeInTheDocument()
        })
      })

      it('THEN should submit only the displayed resources', async () => {
        const user = userEvent.setup()
        let submittedPermissions: Record<string, string[]> = {}

        const createApiKeyWithPermissionsMock: MockedResponse = {
          request: { query: CreateApiKeyDocument },
          variableMatcher: (variables) => {
            submittedPermissions = variables.input.permissions

            return true
          },
          result: { data: { createApiKey: { id: 'new-api-key-456' } } },
        }

        render(<ApiKeysForm />, { mocks: [createApiKeyWithPermissionsMock] })

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        await user.type(screen.getByRole('textbox'), 'New API Key')
        await user.click(screen.getByRole('button', { name: /add api key/i }))

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })

        expect(submittedPermissions[ApiKeysPermissionsEnum.Plan]).toEqual(['read', 'write'])
        expect(submittedPermissions[ApiKeysPermissionsEnum.ApiLog]).toEqual(['read'])
        expect(submittedPermissions).not.toHaveProperty(ApiKeysPermissionsEnum.Product)
        expect(submittedPermissions).not.toHaveProperty(ApiKeysPermissionsEnum.Contract)
      })
    })

    describe('WHEN the organization has the product catalog feature flag', () => {
      beforeEach(() => {
        mockHasFeatureFlag.mockImplementation(
          (flag: FeatureFlagEnum) => flag === FeatureFlagEnum.ProductCatalog,
        )
      })

      it('THEN should display only the v2 resources', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        ;[
          ApiKeysPermissionsEnum.Alert,
          ApiKeysPermissionsEnum.Contract,
          ApiKeysPermissionsEnum.ContractRateCard,
          ApiKeysPermissionsEnum.Customer,
          ApiKeysPermissionsEnum.Invoice,
          ApiKeysPermissionsEnum.Plan,
          ApiKeysPermissionsEnum.PlanRateCard,
          ApiKeysPermissionsEnum.Product,
          ApiKeysPermissionsEnum.ProductCategory,
          ApiKeysPermissionsEnum.RateCard,
        ].forEach((permission) => {
          expect(
            screen.getByTestId(getApiKeysFormPermissionRowTestId(permission)),
          ).toBeInTheDocument()
        })
        ;[
          ApiKeysPermissionsEnum.Coupon,
          ApiKeysPermissionsEnum.Feature,
          ApiKeysPermissionsEnum.InvoiceCustomSection,
          ApiKeysPermissionsEnum.PaymentReceipt,
          ApiKeysPermissionsEnum.Subscription,
          ApiKeysPermissionsEnum.Wallet,
        ].forEach((permission) => {
          expect(
            screen.queryByTestId(getApiKeysFormPermissionRowTestId(permission)),
          ).not.toBeInTheDocument()
        })
      })
    })

    describe('WHEN the organization is not loaded yet', () => {
      beforeEach(() => {
        // Guards the skipped organization query: `loading: false` with no organization used to
        // build the table from an unset product catalog flag.
        mockUseOrganizationInfos.mockReturnValue({
          organization: undefined,
          hasFeatureFlag: mockHasFeatureFlag,
          loading: false,
        })
      })

      it('THEN should not display the form and should disable the submit button', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByRole('button', { name: /add api key/i })).toBeDisabled()
        })

        expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
      })
    })

    describe('WHEN the organization infos are refetched', () => {
      beforeEach(() => {
        mockUseOrganizationInfos.mockReturnValue({
          organization: {
            premiumIntegrations: [PremiumIntegrationTypeEnum.ApiPermissions],
          },
          hasFeatureFlag: mockHasFeatureFlag,
          loading: true,
        })
      })

      it('THEN should keep the permissions table displayed', async () => {
        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByRole('button', { name: /add api key/i })).toBeEnabled()
      })
    })

    describe('WHEN usage governance is available', () => {
      beforeEach(() => {
        mockUseOrganizationInfos.mockReturnValue({
          organization: {
            premiumIntegrations: [PremiumIntegrationTypeEnum.ApiPermissions],
            eventsStore: EventsStoreEnum.Clickhouse,
          },
          hasFeatureFlag: mockHasFeatureFlag,
        })
      })

      it.each([
        ['without', false],
        ['with', true],
      ])(
        'THEN should display the attributed usage row %s the product catalog feature flag',
        async (_, hasProductCatalog) => {
          mockHasFeatureFlag.mockImplementation(
            (flag: FeatureFlagEnum) =>
              flag === FeatureFlagEnum.AccountTree ||
              (hasProductCatalog && flag === FeatureFlagEnum.ProductCatalog),
          )

          render(<ApiKeysForm />)

          await waitFor(() => {
            expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
          })

          expect(
            screen.getByTestId(
              getApiKeysFormPermissionRowTestId(ApiKeysPermissionsEnum.AttributedUsage),
            ),
          ).toBeInTheDocument()
        },
      )

      it('THEN should only offer the read permission on the attributed usage row', async () => {
        mockHasFeatureFlag.mockImplementation(
          (flag: FeatureFlagEnum) => flag === FeatureFlagEnum.AccountTree,
        )

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        const row = screen.getByTestId(
          getApiKeysFormPermissionRowTestId(ApiKeysPermissionsEnum.AttributedUsage),
        )

        expect(row.querySelectorAll('input[type="checkbox"]')).toHaveLength(1)
      })
    })

    describe('WHEN usage governance is not available', () => {
      it.each([
        ['the account tree feature flag is off', false, EventsStoreEnum.Clickhouse],
        ['the events store is not ClickHouse', true, EventsStoreEnum.Postgres],
      ])(
        'THEN should not display the attributed usage row when %s',
        async (_, hasAccountTree, eventsStore) => {
          mockHasFeatureFlag.mockImplementation(
            (flag: FeatureFlagEnum) => hasAccountTree && flag === FeatureFlagEnum.AccountTree,
          )
          mockUseOrganizationInfos.mockReturnValue({
            organization: {
              premiumIntegrations: [PremiumIntegrationTypeEnum.ApiPermissions],
              eventsStore,
            },
            hasFeatureFlag: mockHasFeatureFlag,
          })

          render(<ApiKeysForm />)

          await waitFor(() => {
            expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
          })

          expect(
            screen.queryByTestId(
              getApiKeysFormPermissionRowTestId(ApiKeysPermissionsEnum.AttributedUsage),
            ),
          ).not.toBeInTheDocument()
        },
      )
    })

    describe('WHEN a resource is only reachable through the API with its own feature', () => {
      type GatedResources = {
        feature: string
        resources: ApiKeysPermissionsEnum[]
        featureFlags: FeatureFlagEnum[]
        premiumIntegrations: PremiumIntegrationTypeEnum[]
      }

      const GATED_RESOURCES: GatedResources[] = [
        {
          feature: 'catalog wallets',
          resources: [ApiKeysPermissionsEnum.ContractWallet, ApiKeysPermissionsEnum.PlanWallet],
          featureFlags: [FeatureFlagEnum.ProductCatalog, FeatureFlagEnum.CatalogWallets],
          premiumIntegrations: [],
        },
        {
          feature: 'account tree',
          resources: [ApiKeysPermissionsEnum.UsageAttributionType],
          featureFlags: [FeatureFlagEnum.AccountTree],
          premiumIntegrations: [],
        },
        {
          feature: 'order forms',
          resources: [
            ApiKeysPermissionsEnum.Order,
            ApiKeysPermissionsEnum.OrderForm,
            ApiKeysPermissionsEnum.Quote,
          ],
          featureFlags: [FeatureFlagEnum.OrderForms],
          premiumIntegrations: [],
        },
        {
          feature: 'x402 payments',
          resources: [ApiKeysPermissionsEnum.X402, ApiKeysPermissionsEnum.X402Connection],
          featureFlags: [FeatureFlagEnum.X402Payments],
          premiumIntegrations: [],
        },
        {
          feature: 'agent storefront',
          resources: [ApiKeysPermissionsEnum.Agent, ApiKeysPermissionsEnum.AgentStorefront],
          featureFlags: [],
          premiumIntegrations: [PremiumIntegrationTypeEnum.AgentStorefront],
        },
      ]

      const mockOrganization = ({
        featureFlags,
        premiumIntegrations = [],
        eventsStore = EventsStoreEnum.Clickhouse,
      }: {
        featureFlags: FeatureFlagEnum[]
        premiumIntegrations?: PremiumIntegrationTypeEnum[]
        eventsStore?: EventsStoreEnum
      }) => {
        mockHasFeatureFlag.mockImplementation((flag: FeatureFlagEnum) =>
          featureFlags.includes(flag),
        )
        mockUseOrganizationInfos.mockReturnValue({
          organization: {
            premiumIntegrations: [
              PremiumIntegrationTypeEnum.ApiPermissions,
              ...premiumIntegrations,
            ],
            eventsStore,
          },
          hasFeatureFlag: mockHasFeatureFlag,
        })
      }

      const expectRows = (permissions: ApiKeysPermissionsEnum[], displayed: boolean) => {
        permissions.forEach((permission) => {
          const row = screen.queryByTestId(getApiKeysFormPermissionRowTestId(permission))

          if (displayed) {
            expect(row).toBeInTheDocument()
          } else {
            expect(row).not.toBeInTheDocument()
          }
        })
      }

      it.each(GATED_RESOURCES)(
        'THEN should display the $feature rows when the feature is on',
        async ({ resources, featureFlags, premiumIntegrations }) => {
          mockOrganization({ featureFlags, premiumIntegrations })

          render(<ApiKeysForm />)

          await waitFor(() => {
            expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
          })

          expectRows(resources, true)
        },
      )

      it.each([
        ['without the product catalog', []],
        ['with the product catalog', [FeatureFlagEnum.ProductCatalog]],
      ])('THEN should display none of them when their features are off, %s', async (_, flags) => {
        mockOrganization({ featureFlags: flags })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        expectRows(
          GATED_RESOURCES.flatMap(({ resources }) => resources),
          false,
        )
      })

      it('THEN should not display the catalog wallet rows without the product catalog', async () => {
        mockOrganization({ featureFlags: [FeatureFlagEnum.CatalogWallets] })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        expectRows(
          [ApiKeysPermissionsEnum.ContractWallet, ApiKeysPermissionsEnum.PlanWallet],
          false,
        )
      })

      it('THEN should not display the agent rows with the product catalog', async () => {
        mockOrganization({
          featureFlags: [FeatureFlagEnum.ProductCatalog],
          premiumIntegrations: [PremiumIntegrationTypeEnum.AgentStorefront],
        })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        expectRows([ApiKeysPermissionsEnum.Agent, ApiKeysPermissionsEnum.AgentStorefront], false)
      })

      it('THEN should display the usage attribution types row on a Postgres events store', async () => {
        mockOrganization({
          featureFlags: [FeatureFlagEnum.AccountTree],
          eventsStore: EventsStoreEnum.Postgres,
        })

        render(<ApiKeysForm />)

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        expectRows([ApiKeysPermissionsEnum.UsageAttributionType], true)
        expectRows([ApiKeysPermissionsEnum.AttributedUsage], false)
      })

      it('THEN should grant read and write on the contract wallets to a new key', async () => {
        const user = userEvent.setup()
        let submittedPermissions: Record<string, string[]> = {}

        const createApiKeyWithPermissionsMock: MockedResponse = {
          request: { query: CreateApiKeyDocument },
          variableMatcher: (variables) => {
            submittedPermissions = variables.input.permissions

            return true
          },
          result: { data: { createApiKey: { id: 'new-api-key-456' } } },
        }

        mockOrganization({
          featureFlags: [FeatureFlagEnum.ProductCatalog, FeatureFlagEnum.CatalogWallets],
        })

        render(<ApiKeysForm />, { mocks: [createApiKeyWithPermissionsMock] })

        await waitFor(() => {
          expect(screen.getByTestId(API_KEYS_FORM_PERMISSIONS_TABLE_TEST_ID)).toBeInTheDocument()
        })

        await user.type(screen.getByRole('textbox'), 'New API Key')
        await user.click(screen.getByRole('button', { name: /add api key/i }))

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })

        expect(submittedPermissions[ApiKeysPermissionsEnum.ContractWallet]).toEqual([
          'read',
          'write',
        ])
        expect(submittedPermissions[ApiKeysPermissionsEnum.PlanWallet]).toEqual(['read', 'write'])
      })
    })

    describe('WHEN editing a key whose stored permissions include resources the table does not display', () => {
      beforeEach(() => {
        const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

        useParamsMock.mockReturnValue({ apiKeyId: 'api-key-123' })
      })

      it('THEN should submit those stored permissions unchanged alongside the displayed rows', async () => {
        const user = userEvent.setup({ pointerEventsCheck: 0 })
        let submittedPermissions: Record<string, string[]> = {}

        const getApiKeyWithHiddenPermissionsMock: MockedResponse = {
          request: {
            query: GetApiKeyToEditDocument,
            variables: { apiKeyId: 'api-key-123' },
          },
          result: {
            data: {
              apiKey: {
                ...mockApiKeyData.apiKey,
                permissions: {
                  [ApiKeysPermissionsEnum.AttributedUsage]: ['read'],
                  [ApiKeysPermissionsEnum.Customer]: ['read'],
                  [ApiKeysPermissionsEnum.Product]: ['read'],
                  unknown_resource: ['read', 'write'],
                },
              },
            },
          },
        }

        const updateApiKeyWithPermissionsMock: MockedResponse = {
          request: { query: UpdateApiKeyDocument },
          variableMatcher: (variables) => {
            submittedPermissions = variables.input.permissions

            return true
          },
          result: { data: { updateApiKey: { id: 'api-key-123' } } },
        }

        render(<ApiKeysForm />, {
          mocks: [getApiKeyWithHiddenPermissionsMock, updateApiKeyWithPermissionsMock],
        })

        await waitFor(() => {
          expect(
            screen.getByTestId(getApiKeysFormPermissionRowTestId(ApiKeysPermissionsEnum.Customer)),
          ).toBeInTheDocument()
        })

        const customerWriteCheckbox = screen
          .getByTestId(getApiKeysFormPermissionRowTestId(ApiKeysPermissionsEnum.Customer))
          .querySelectorAll('input[type="checkbox"]')[1] as HTMLInputElement

        await user.click(customerWriteCheckbox)
        await user.click(screen.getByRole('button', { name: /save/i }))

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })

        expect(submittedPermissions[ApiKeysPermissionsEnum.Product]).toEqual(['read'])
        expect(submittedPermissions.unknown_resource).toEqual(['read', 'write'])
        expect(submittedPermissions[ApiKeysPermissionsEnum.Customer]).toEqual(['read', 'write'])
        expect(submittedPermissions[ApiKeysPermissionsEnum.AttributedUsage]).toEqual(['read'])
      })
    })
  })
})
