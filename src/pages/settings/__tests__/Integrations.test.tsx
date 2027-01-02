import {
  act,
  cleanup,
  RenderOptions,
  render as rtlRender,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactElement } from 'react'
import { generatePath } from 'react-router'

import { SELECTOR_HOVER_ACTIONS_TEST_ID } from '~/components/designSystem/Selector'
import { initializeTranslations } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { WHOP_INTEGRATION_ROUTE, X402_INTEGRATION_ROUTE } from '~/core/router'
import {
  FeatureFlagEnum,
  GetBillingEntitiesDocument,
  IntegrationsSettingDocument,
  IntegrationsSettingQuery,
  PremiumIntegrationTypeEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import Integrations, {
  INTEGRATIONS_AGENT_STOREFRONT_TEST_ID,
  INTEGRATIONS_FONOA_TEST_ID,
  INTEGRATIONS_GOCARDLESS_TEST_ID,
  INTEGRATIONS_HUBSPOT_TEST_ID,
  INTEGRATIONS_MONEYHASH_TEST_ID,
  INTEGRATIONS_NETSUITE_TEST_ID,
  INTEGRATIONS_QUICKBOOKS_TEST_ID,
  INTEGRATIONS_SALESFORCE_TEST_ID,
  INTEGRATIONS_SEGMENT_TEST_ID,
  INTEGRATIONS_STRIPE_TEST_ID,
  INTEGRATIONS_WHOP_TEST_ID,
  INTEGRATIONS_X402_TEST_ID,
} from '../Integrations'

// Mock dialog components that transitively import @nangohq/frontend (ESM)
const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/components/settings/integrations/AddAnrokDialog', () => ({
  useAddAnrokDialog: () => ({ openAddAnrokDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddAvalaraDialog', () => ({
  useAddAvalaraDialog: () => ({
    openAddAvalaraDialog: jest.fn(),
  }),
}))
const mockOpenAddFonoaDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddFonoaDialog', () => ({
  useAddFonoaDialog: () => ({ openAddFonoaDialog: mockOpenAddFonoaDialog }),
}))
jest.mock('~/components/settings/integrations/AddNetsuiteDialog', () => ({
  useAddNetsuiteDialog: () => ({ openAddNetsuiteDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddXeroDialog', () => ({
  useAddXeroDialog: () => ({ openAddXeroDialog: jest.fn() }),
}))
const mockOpenAddQuickbooksDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddQuickbooksDialog', () => ({
  useAddQuickbooksDialog: () => ({ openAddQuickbooksDialog: mockOpenAddQuickbooksDialog }),
}))
jest.mock('~/components/settings/integrations/AddHubspotDialog', () => ({
  useAddHubspotDialog: () => ({ openAddHubspotDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddSalesforceDialog', () => ({
  useAddSalesforceDialog: () => ({ openAddSalesforceDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddAdyenDialog', () => ({
  useAddAdyenDialog: () => ({ openAddAdyenDialog: () => null }),
}))
jest.mock('~/components/settings/integrations/AddStripeDialog', () => ({
  useAddStripeDialog: () => ({ openAddStripeDialog: () => null }),
}))
jest.mock('~/components/settings/integrations/AddGocardlessDialog', () => ({
  useAddGocardlessDialog: () => ({ openAddGocardlessDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddCashfreeDialog', () => ({
  useAddCashfreeDialog: () => ({
    openAddCashfreeDialog: jest.fn(),
  }),
}))
jest.mock('~/components/settings/integrations/AddMoneyhashDialog', () => ({
  useAddMoneyhashDialog: () => ({
    openAddMoneyhashDialog: jest.fn(),
  }),
}))
jest.mock('~/components/settings/integrations/AddLagoTaxManagementDialog', () => ({
  useAddLagoTaxManagementDialog: () => ({ openAddLagoTaxManagementDialog: jest.fn() }),
}))
jest.mock('~/components/settings/integrations/AddFlutterwaveDialog', () => ({
  useAddFlutterwaveDialog: () => ({ openAddFlutterwaveDialog: jest.fn() }),
}))
const mockOpenAddWhopDialog = jest.fn()

jest.mock('~/components/settings/integrations/AddWhopDialog', () => ({
  useAddWhopDialog: () => ({ openAddWhopDialog: mockOpenAddWhopDialog }),
}))
const mockOpenAddAgentStorefrontDialog = jest.fn()

jest.mock('~/components/settings/integrations/agentStorefront/AddAgentStorefrontDialog', () => ({
  useAddAgentStorefrontDialog: () => ({
    openAddAgentStorefrontDialog: mockOpenAddAgentStorefrontDialog,
  }),
}))

let mockCanCreateIntegration = true

const mockOpenPremiumWarningDialog = jest.fn()

jest.mock('~/components/dialogs/PremiumWarningDialog', () => ({
  usePremiumWarningDialog: () => ({
    open: mockOpenPremiumWarningDialog,
    close: jest.fn(),
  }),
}))

const mockOpenAddX402Dialog = jest.fn()

jest.mock('~/components/settings/integrations/AddX402Dialog', () => ({
  useAddX402Dialog: () => ({ openAddX402Dialog: mockOpenAddX402Dialog }),
}))

const mockRefetch = jest.fn()
let mockIsPremium = true

let mockOrganizationData:
  | {
      premiumIntegrations?: PremiumIntegrationTypeEnum[]
    }
  | undefined = {
  premiumIntegrations: [
    PremiumIntegrationTypeEnum.Netsuite,
    PremiumIntegrationTypeEnum.Xero,
    PremiumIntegrationTypeEnum.Quickbooks,
    PremiumIntegrationTypeEnum.Hubspot,
    PremiumIntegrationTypeEnum.Salesforce,
    PremiumIntegrationTypeEnum.Avalara,
    PremiumIntegrationTypeEnum.Fonoa,
    PremiumIntegrationTypeEnum.AgentStorefront,
  ],
}

const mockHasFeatureFlag = jest.fn()

let mockIntegrationsSetting: { data: IntegrationsSettingQuery; loading: boolean } | undefined
let mockIntegrationsSettingOptions: unknown

jest.mock('~/generated/graphql', () => {
  const actual = jest.requireActual('~/generated/graphql')

  return {
    ...actual,
    useIntegrationsSettingQuery: (...args: unknown[]) => {
      mockIntegrationsSettingOptions = args[0]
      const result = actual.useIntegrationsSettingQuery(...args)

      return mockIntegrationsSetting ?? result
    },
  }
})

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: mockOrganizationData,
    loading: false,
    refetchOrganizationInfos: mockRefetch,
    hasFeatureFlag: mockHasFeatureFlag,
  }),
}))

let mockIsSandbox = false

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox, productionPath: null }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    isPremium: mockIsPremium,
  }),
}))

function emptyBillingEntitiesMock() {
  return {
    request: {
      query: GetBillingEntitiesDocument,
    },
    result: {
      data: {
        billingEntities: {
          __typename: 'BillingEntityCollection',
          collection: [],
        },
      },
    },
  }
}

function emptyIntegrationsMock(): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: false },
      },
      result: {
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [],
          },
          integrations: {
            __typename: 'IntegrationCollection',
            collection: [],
          },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

function stripeConnectedMock(): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: false },
      },
      result: {
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [
              {
                __typename: 'StripeProvider',
                id: 'stripe-123',
              },
            ],
          },
          integrations: {
            __typename: 'IntegrationCollection',
            collection: [],
          },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

function fonoaConnectedMock(): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: false },
      },
      result: {
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [],
          },
          integrations: {
            __typename: 'IntegrationCollection',
            collection: [{ __typename: 'FonoaIntegration', id: 'fonoa-123' }],
          },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

function netsuiteConnectedMock(): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: false },
      },
      result: {
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [],
          },
          integrations: {
            __typename: 'IntegrationCollection',
            collection: [
              {
                __typename: 'NetsuiteIntegration',
                id: 'netsuite-123',
              },
            ],
          },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

function agentStorefrontConnectedMock(): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: false },
      },
      result: {
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [],
          },
          integrations: {
            __typename: 'IntegrationCollection',
            collection: [
              {
                __typename: 'AgentStorefrontIntegration',
                id: 'agent-storefront-123',
              },
            ],
          },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

function x402IntegrationsMock(count: number): TestMocksType {
  return [
    {
      request: {
        query: IntegrationsSettingDocument,
        variables: { limit: 1000, withX402: true },
      },
      result: {
        data: {
          x402Connections: {
            __typename: 'X402ConnectionObjectCollection',
            collection: Array.from({ length: count }, (_, index) => ({
              __typename: 'X402ConnectionObject',
              id: `x402-${index}`,
            })),
          },
          paymentProviders: { __typename: 'PaymentProviderCollection', collection: [] },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
      },
    },
    emptyBillingEntitiesMock(),
  ]
}

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'> & { mocks?: TestMocksType },
) =>
  rtlRender(ui, {
    wrapper: (props) => <AllTheProviders {...props} mocks={options?.mocks} forceTypenames={true} />,
    ...options,
  })

async function prepare({
  mocks = emptyIntegrationsMock(),
  path = '/settings/integrations/lago',
}: { mocks?: TestMocksType; path?: string } = {}): Promise<void> {
  window.history.pushState({}, '', path)
  await act(() => customRender(<Integrations />, { mocks }))
}

describe('Integrations', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockImplementation(
      (permissions: string[]) =>
        mockCanCreateIntegration || !permissions.includes('organizationIntegrationsCreate'),
    )
    mockIntegrationsSetting = undefined
    mockIsSandbox = false
    mockIsPremium = true
    mockHasFeatureFlag.mockReturnValue(false)
    mockOrganizationData = {
      premiumIntegrations: [
        PremiumIntegrationTypeEnum.Netsuite,
        PremiumIntegrationTypeEnum.Xero,
        PremiumIntegrationTypeEnum.Quickbooks,
        PremiumIntegrationTypeEnum.Hubspot,
        PremiumIntegrationTypeEnum.Salesforce,
        PremiumIntegrationTypeEnum.Avalara,
        PremiumIntegrationTypeEnum.Fonoa,
        PremiumIntegrationTypeEnum.AgentStorefront,
      ],
    }
  })

  afterEach(cleanup)

  describe('basic rendering', () => {
    it('renders integration selectors on the Lago tab', async () => {
      await prepare()

      await waitFor(() => {
        // Selectors are rendered as div[role="button"]
        const selectors = screen.getAllByRole('button').filter((el) => el.tagName === 'DIV')

        // Lago tab should show multiple integration selectors
        expect(selectors.length).toBeGreaterThanOrEqual(5)
      })
    })

    it('renders chevron-right icons for non-connected integrations', async () => {
      await prepare()

      await waitFor(() => {
        const chevrons = screen.getAllByTestId('chevron-right/medium')

        // Multiple integrations should show chevron-right when not connected
        expect(chevrons.length).toBeGreaterThanOrEqual(1)
      })
    })

    it('renders outside icons for external documentation links', async () => {
      await prepare()

      await waitFor(() => {
        const outsideIcons = screen.getAllByTestId('outside/medium')

        // Oso, HightTouch, Segment, Airbyte have outside icons
        expect(outsideIcons.length).toBeGreaterThanOrEqual(2)
      })
    })
  })

  describe('connected integration state', () => {
    it('shows Connected chip when integration is connected', async () => {
      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        const chips = screen.getAllByText('Connected')

        expect(chips.length).toBeGreaterThanOrEqual(1)
      })
    })

    it('shows chevron-right alongside Connected chip for connected integrations', async () => {
      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        const chips = screen.getAllByText('Connected')

        expect(chips.length).toBeGreaterThanOrEqual(1)

        // At least one chevron-right for the connected integration endContent
        const chevrons = screen.getAllByTestId('chevron-right/medium')

        expect(chevrons.length).toBeGreaterThanOrEqual(1)
      })
    })

    it('navigates to integration route when clicking connected integration', async () => {
      const user = userEvent.setup()

      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        expect(screen.getAllByText('Connected').length).toBeGreaterThanOrEqual(1)
      })

      // Find Stripe selector by its title text and click its parent button
      const stripeTitle = screen.getByText('Stripe')
      const stripeSelector = stripeTitle.closest('[role="button"]') as HTMLElement

      await user.click(stripeSelector)

      expect(testMockNavigateFn).toHaveBeenCalled()
    })
  })

  describe('premium gating', () => {
    it('shows sparkles icon for premium integrations when user is not premium', async () => {
      mockIsPremium = false

      await prepare()

      await waitFor(() => {
        // Anrok shows sparkles when not premium
        const sparklesIcons = screen.getAllByTestId('sparkles/medium')

        expect(sparklesIcons.length).toBeGreaterThanOrEqual(1)
      })
    })

    it('does not show sparkles for premium integrations when user is premium', async () => {
      mockIsPremium = true

      await prepare()

      await waitFor(() => {
        // When premium, sparkles should not appear for Anrok
        // (but may still appear for integrations gated by premiumIntegrations)
        const sparklesIcons = screen.queryAllByTestId('sparkles/medium')

        // With all premium integrations granted, no sparkles should show
        expect(sparklesIcons).toHaveLength(0)
      })
    })

    it('shows sparkles for premium integrations without organization access', async () => {
      mockIsPremium = true
      // Remove Netsuite from premium integrations
      mockOrganizationData = {
        premiumIntegrations: [
          PremiumIntegrationTypeEnum.Xero,
          PremiumIntegrationTypeEnum.Hubspot,
          PremiumIntegrationTypeEnum.Salesforce,
          PremiumIntegrationTypeEnum.Avalara,
          PremiumIntegrationTypeEnum.AgentStorefront,
        ],
      }

      await prepare()

      await waitFor(() => {
        // Netsuite should show sparkles since org doesn't have access
        const sparklesIcons = screen.getAllByTestId('sparkles/medium')

        expect(sparklesIcons.length).toBeGreaterThanOrEqual(1)
      })
    })
  })

  describe('hover actions', () => {
    it('renders pen action button for connected integration', async () => {
      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        // The pen icon in hover actions is rendered (hidden via CSS)
        expect(screen.getByTestId('pen/medium')).toBeInTheDocument()
      })
    })

    it('does not render pen action button when integration is not connected', async () => {
      await prepare()

      await waitFor(() => {
        // No pen icons should appear when no integrations are connected
        expect(screen.queryByTestId('pen/medium')).not.toBeInTheDocument()
      })
    })

    it('renders hover zone for connected integration', async () => {
      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        const hoverZone = screen.getByTestId(SELECTOR_HOVER_ACTIONS_TEST_ID)

        expect(hoverZone).toBeInTheDocument()
        expect(hoverZone.className).toContain('group-hover/selector:flex')
      })
    })

    it('renders Connected chip in both endContent and hoverActions', async () => {
      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        // Two "Connected" chips: one in endContent (visible by default) and one in hoverActions
        const connectedChips = screen.getAllByText('Connected')

        expect(connectedChips).toHaveLength(2)
      })
    })

    it('renders hover actions with pen button for connected premium integration', async () => {
      await prepare({ mocks: netsuiteConnectedMock() })

      await waitFor(() => {
        // Connected chip visible + pen action
        expect(screen.getAllByText('Connected').length).toBeGreaterThanOrEqual(1)
        expect(screen.getByTestId('pen/medium')).toBeInTheDocument()
      })
    })

    it('does not render hover actions for premium integration without access', async () => {
      // Remove Netsuite from premium integrations
      mockOrganizationData = {
        premiumIntegrations: [],
      }

      await prepare({ mocks: netsuiteConnectedMock() })

      await waitFor(() => {
        // No pen icon since user doesn't have premium access for Netsuite
        expect(screen.queryByTestId('pen/medium')).not.toBeInTheDocument()
      })
    })
  })

  describe('click behavior', () => {
    it('navigates to integration detail when clicking connected non-premium integration', async () => {
      const user = userEvent.setup()

      await prepare({ mocks: stripeConnectedMock() })

      await waitFor(() => {
        expect(screen.getByText('Stripe')).toBeInTheDocument()
      })

      const stripeTitle = screen.getByText('Stripe')
      const stripeSelector = stripeTitle.closest('[role="button"]') as HTMLElement

      await user.click(stripeSelector)

      expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
    })

    it('navigates to integration detail when clicking connected premium integration', async () => {
      const user = userEvent.setup()

      await prepare({ mocks: netsuiteConnectedMock() })

      await waitFor(() => {
        expect(screen.getAllByText('Connected').length).toBeGreaterThanOrEqual(1)
      })

      const netsuiteTitle = screen.getByText('NetSuite')
      const netsuiteSelector = netsuiteTitle.closest('[role="button"]') as HTMLElement

      await user.click(netsuiteSelector)

      expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
    })
  })

  describe('Coinbase x402', () => {
    it('waits for the organization before asking for the integrations', async () => {
      mockOrganizationData = undefined
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.X402Payments)

      await prepare()

      expect(mockIntegrationsSettingOptions).toEqual(expect.objectContaining({ skip: true }))
      expect(screen.queryByTestId(INTEGRATIONS_STRIPE_TEST_ID)).not.toBeInTheDocument()
    })

    it('is hidden when the organization does not have the x402_payments flag', async () => {
      await prepare()

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
      })
      expect(screen.queryByTestId(INTEGRATIONS_X402_TEST_ID)).not.toBeInTheDocument()
    })

    it('is hidden when the license is not premium, even with the flag', async () => {
      mockIsPremium = false
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.X402Payments)

      await prepare()

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
      })
      expect(screen.queryByTestId(INTEGRATIONS_X402_TEST_ID)).not.toBeInTheDocument()
    })

    it('opens the connection dialog when nothing is connected yet', async () => {
      const user = userEvent.setup()

      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.X402Payments)

      await prepare({ mocks: x402IntegrationsMock(0) })
      await user.click(await screen.findByTestId(INTEGRATIONS_X402_TEST_ID))

      expect(mockOpenAddX402Dialog).toHaveBeenCalledTimes(1)
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })

    it('keeps the integrations visible while a cached connection refreshes', async () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.X402Payments)
      mockIntegrationsSetting = {
        loading: true,
        data: {
          x402Connections: {
            __typename: 'X402ConnectionObjectCollection',
            collection: [{ __typename: 'X402ConnectionObject', id: 'x402-0' }],
          },
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: [{ __typename: 'StripeProvider', id: 'stripe-123' }],
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
      }

      await prepare({ mocks: x402IntegrationsMock(1) })

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_X402_TEST_ID)).toHaveTextContent('Connected')
      })
      expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
    })

    it('navigates to its connections when one is connected', async () => {
      const user = userEvent.setup()

      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.X402Payments)

      await prepare({ mocks: x402IntegrationsMock(1) })

      const selector = await screen.findByTestId(INTEGRATIONS_X402_TEST_ID)

      await waitFor(() => {
        expect(selector).toHaveTextContent('Connected')
      })
      await user.click(selector)

      expect(testMockNavigateFn).toHaveBeenCalledWith(
        generatePath(X402_INTEGRATION_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Lago,
        }),
      )
      expect(mockOpenAddX402Dialog).not.toHaveBeenCalled()
    })
  })

  describe('product catalog organizations', () => {
    it('shows only tax and payment integrations on the Lago tab', async () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)

      await prepare()

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
      })

      expect(screen.queryByTestId(INTEGRATIONS_HUBSPOT_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(INTEGRATIONS_NETSUITE_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(INTEGRATIONS_SALESFORCE_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(INTEGRATIONS_SEGMENT_TEST_ID)).not.toBeInTheDocument()
    })

    it('keeps every integration for legacy organizations', async () => {
      await prepare()

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
      })

      expect(screen.getByTestId(INTEGRATIONS_HUBSPOT_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(INTEGRATIONS_NETSUITE_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(INTEGRATIONS_SALESFORCE_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(INTEGRATIONS_SEGMENT_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the agent storefront card', () => {
    const clickAgentStorefrontCard = async (): Promise<void> => {
      const user = userEvent.setup()

      await user.click(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID))
    }

    describe('WHEN no feature flag is set on the organization', () => {
      it('THEN should render the card', async () => {
        await prepare()

        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toBeInTheDocument()
        })
      })
    })

    describe('WHEN the organization is a product catalog organization', () => {
      it('THEN should render the card', async () => {
        mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)

        await prepare()

        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.queryByTestId(INTEGRATIONS_NETSUITE_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the organization lacks the agent_storefront premium add-on', () => {
      it('THEN should open the premium warning dialog on click', async () => {
        mockOrganizationData = { premiumIntegrations: [] }

        await prepare()
        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toBeInTheDocument()
        })

        await clickAgentStorefrontCard()

        expect(mockOpenPremiumWarningDialog).toHaveBeenCalledTimes(1)
        expect(mockOpenAddAgentStorefrontDialog).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization has the premium add-on and no connection', () => {
      it('THEN should open the connect dialog on click', async () => {
        mockOrganizationData = {
          premiumIntegrations: [PremiumIntegrationTypeEnum.AgentStorefront],
        }

        await prepare()
        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toBeInTheDocument()
        })

        await clickAgentStorefrontCard()

        expect(mockOpenAddAgentStorefrontDialog).toHaveBeenCalledTimes(1)
        expect(mockOpenPremiumWarningDialog).not.toHaveBeenCalled()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization has the premium add-on, no connection and the user cannot create integrations', () => {
      afterEach(() => {
        mockCanCreateIntegration = true
      })

      it('THEN should navigate to the storefront connections route instead of opening the connect dialog', async () => {
        mockCanCreateIntegration = false
        mockOrganizationData = {
          premiumIntegrations: [PremiumIntegrationTypeEnum.AgentStorefront],
        }

        await prepare()
        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toBeInTheDocument()
        })

        await clickAgentStorefrontCard()

        expect(testMockNavigateFn).toHaveBeenCalledWith(
          '/settings/integrations/lago/agent-storefront',
        )
        expect(mockOpenAddAgentStorefrontDialog).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization has the premium add-on and a connection', () => {
      beforeEach(() => {
        mockOrganizationData = {
          premiumIntegrations: [PremiumIntegrationTypeEnum.AgentStorefront],
        }
      })

      it('THEN should show the connected badge on the card', async () => {
        await prepare({ mocks: agentStorefrontConnectedMock() })

        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toHaveTextContent(
            'Connected',
          )
        })
      })

      it('THEN should navigate to the storefront connections route on click', async () => {
        await prepare({ mocks: agentStorefrontConnectedMock() })
        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_AGENT_STOREFRONT_TEST_ID)).toHaveTextContent(
            'Connected',
          )
        })

        await clickAgentStorefrontCard()

        expect(testMockNavigateFn).toHaveBeenCalledWith(
          '/settings/integrations/lago/agent-storefront',
        )
        expect(mockOpenAddAgentStorefrontDialog).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the Fonoa card', () => {
    beforeEach(() => mockHasPermissions.mockReturnValue(true))

    describe('WHEN the organization lacks the fonoa premium integration', () => {
      it('THEN should show sparkles and open the premium warning dialog on click', async () => {
        mockOrganizationData = { premiumIntegrations: [] }

        await prepare()

        const card = await screen.findByTestId(INTEGRATIONS_FONOA_TEST_ID)

        expect(within(card).getByTestId('sparkles/medium')).toBeInTheDocument()

        await userEvent.click(card)

        expect(mockOpenPremiumWarningDialog).toHaveBeenCalledTimes(1)
        expect(mockOpenAddFonoaDialog).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization has the premium integration and no connection', () => {
      beforeEach(() => {
        mockOrganizationData = { premiumIntegrations: [PremiumIntegrationTypeEnum.Fonoa] }
      })

      it('THEN should open the connect dialog on click', async () => {
        await prepare()

        await userEvent.click(await screen.findByTestId(INTEGRATIONS_FONOA_TEST_ID))

        expect(mockOpenAddFonoaDialog).toHaveBeenCalledTimes(1)
        expect(mockOpenPremiumWarningDialog).not.toHaveBeenCalled()
      })

      it('THEN should not open the connect dialog without the permission to create integrations', async () => {
        mockHasPermissions.mockReturnValue(false)

        await prepare()

        await userEvent.click(await screen.findByTestId(INTEGRATIONS_FONOA_TEST_ID))

        expect(mockOpenAddFonoaDialog).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization has the premium integration and a connection', () => {
      beforeEach(() => {
        mockOrganizationData = { premiumIntegrations: [PremiumIntegrationTypeEnum.Fonoa] }
      })

      it('THEN should show the connected badge and navigate to the connections on click', async () => {
        await prepare({ mocks: fonoaConnectedMock() })

        await waitFor(() => {
          expect(screen.getByTestId(INTEGRATIONS_FONOA_TEST_ID)).toHaveTextContent('Connected')
        })

        await userEvent.click(screen.getByTestId(INTEGRATIONS_FONOA_TEST_ID))

        expect(testMockNavigateFn).toHaveBeenCalledWith('/settings/integrations/lago/fonoa')
        expect(mockOpenAddFonoaDialog).not.toHaveBeenCalled()
      })
    })
  })

  describe('QuickBooks card', () => {
    beforeEach(() => mockHasPermissions.mockReturnValue(true))

    it('opens the premium warning dialog when the organization has no QuickBooks premium integration', async () => {
      mockOrganizationData = { premiumIntegrations: [] }

      await prepare()

      const card = await screen.findByTestId(INTEGRATIONS_QUICKBOOKS_TEST_ID)

      expect(within(card).getByTestId('sparkles/medium')).toBeInTheDocument()

      await userEvent.click(card)

      expect(mockOpenPremiumWarningDialog).toHaveBeenCalledTimes(1)
      expect(mockOpenAddQuickbooksDialog).not.toHaveBeenCalled()
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })

    it('opens the connect dialog when the organization has the QuickBooks premium integration', async () => {
      mockOrganizationData = { premiumIntegrations: [PremiumIntegrationTypeEnum.Quickbooks] }

      await prepare()

      const card = await screen.findByTestId(INTEGRATIONS_QUICKBOOKS_TEST_ID)

      await userEvent.click(card)

      expect(mockOpenAddQuickbooksDialog).toHaveBeenCalledTimes(1)
    })

    it('does not open the connect dialog without the permission to create integrations', async () => {
      mockOrganizationData = { premiumIntegrations: [PremiumIntegrationTypeEnum.Quickbooks] }
      mockHasPermissions.mockReturnValue(false)

      await prepare()

      await userEvent.click(await screen.findByTestId(INTEGRATIONS_QUICKBOOKS_TEST_ID))

      expect(mockOpenAddQuickbooksDialog).not.toHaveBeenCalled()
    })

    it('is hidden for product catalog organizations', async () => {
      mockOrganizationData = { premiumIntegrations: [PremiumIntegrationTypeEnum.Quickbooks] }
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)

      await prepare()

      await waitFor(() => {
        expect(screen.getByTestId(INTEGRATIONS_STRIPE_TEST_ID)).toBeInTheDocument()
      })

      expect(screen.queryByTestId(INTEGRATIONS_QUICKBOOKS_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe.each([
    {
      name: 'GoCardless',
      testId: INTEGRATIONS_GOCARDLESS_TEST_ID,
      path: '/settings/integrations/lago',
      typename: 'GocardlessProvider' as const,
    },
    {
      name: 'Moneyhash',
      testId: INTEGRATIONS_MONEYHASH_TEST_ID,
      path: '/settings/integrations/community',
      typename: 'MoneyhashProvider' as const,
    },
  ])('GIVEN $name, which a sandbox refuses', ({ testId, path, typename }) => {
    const prepareTab = async (
      paymentProviders: NonNullable<
        IntegrationsSettingQuery['paymentProviders']
      >['collection'] = [],
    ): Promise<void> => {
      mockIntegrationsSetting = {
        loading: false,
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: paymentProviders,
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
      }

      await prepare({ path })
    }

    describe('WHEN the organization is a production one', () => {
      it('THEN should list it', async () => {
        await prepareTab()

        expect(screen.getByTestId(testId)).toBeInTheDocument()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN should hide it', async () => {
        mockIsSandbox = true

        await prepareTab()

        expect(screen.queryByTestId(testId)).not.toBeInTheDocument()
      })

      it('THEN should keep it once already connected', async () => {
        mockIsSandbox = true

        await prepareTab([{ __typename: typename, id: 'provider-123' }])

        expect(screen.getByTestId(testId)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the Whop card on the Lago tab', () => {
    const prepareWhopTab = async (
      paymentProviders: NonNullable<
        IntegrationsSettingQuery['paymentProviders']
      >['collection'] = [],
      path = '/settings/integrations/lago',
    ): Promise<void> => {
      mockIntegrationsSetting = {
        loading: false,
        data: {
          paymentProviders: {
            __typename: 'PaymentProviderCollection',
            collection: paymentProviders,
          },
          integrations: { __typename: 'IntegrationCollection', collection: [] },
        },
      }

      await prepare({ path })
    }

    describe('WHEN the community tab is open', () => {
      it('THEN should not list it', async () => {
        await prepareWhopTab([], '/settings/integrations/community')

        expect(screen.queryByTestId(INTEGRATIONS_WHOP_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN should still list it, since Whop has a sandbox', async () => {
        mockIsSandbox = true

        await prepareWhopTab()

        expect(screen.getByTestId(INTEGRATIONS_WHOP_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN no Whop connection exists', () => {
      it('THEN should open the add dialog on click', async () => {
        const user = userEvent.setup()

        await prepareWhopTab()

        await user.click(screen.getByTestId(INTEGRATIONS_WHOP_TEST_ID))

        expect(mockOpenAddWhopDialog).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN no Whop connection exists and the user cannot create integrations', () => {
      afterEach(() => {
        mockCanCreateIntegration = true
      })

      it('THEN should not open the add dialog on click', async () => {
        mockCanCreateIntegration = false

        const user = userEvent.setup()

        await prepareWhopTab()

        await user.click(screen.getByTestId(INTEGRATIONS_WHOP_TEST_ID))

        expect(mockOpenAddWhopDialog).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the create permission arrives after the first render', () => {
      afterEach(() => {
        mockCanCreateIntegration = true
      })

      it('THEN should open the add dialog on click', async () => {
        mockCanCreateIntegration = false
        mockIntegrationsSetting = {
          loading: false,
          data: {
            paymentProviders: { __typename: 'PaymentProviderCollection', collection: [] },
            integrations: { __typename: 'IntegrationCollection', collection: [] },
          },
        }
        window.history.pushState({}, '', '/settings/integrations/lago')

        const user = userEvent.setup()
        const { rerender } = customRender(<Integrations />, { mocks: emptyIntegrationsMock() })

        mockCanCreateIntegration = true
        await act(async () => rerender(<Integrations />))
        await user.click(screen.getByTestId(INTEGRATIONS_WHOP_TEST_ID))

        expect(mockOpenAddWhopDialog).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN a Whop connection exists', () => {
      it('THEN should navigate to the Whop connections on click', async () => {
        const user = userEvent.setup()

        await prepareWhopTab([{ __typename: 'WhopProvider', id: 'whop-123' }])

        await user.click(screen.getByTestId(INTEGRATIONS_WHOP_TEST_ID))

        expect(mockOpenAddWhopDialog).not.toHaveBeenCalled()
        expect(testMockNavigateFn).toHaveBeenCalledWith(
          generatePath(WHOP_INTEGRATION_ROUTE, {
            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
          }),
        )
      })
    })
  })
})
