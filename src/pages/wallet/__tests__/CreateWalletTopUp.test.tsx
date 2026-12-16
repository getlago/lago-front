import { MockedResponse } from '@apollo/client/testing'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  ADDITIONAL_INTEGRATION_SETTINGS_SELECTOR_TEST_ID,
  AdditionalIntegrationSettingsSelector,
} from '~/components/additionalIntegrationSettings/AdditionalIntegrationSettingsSelector'
import { ConnectionCategory } from '~/components/customerConnections/types'
import { INVOICING_SETTINGS_SELECTOR_TEST_ID } from '~/components/invoicingSettings/InvoicingSettingsSelector'
import {
  CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID,
  ConnectionPaymentSettingsSelector,
} from '~/components/paymentSettings/connectionFirst/ConnectionPaymentSettingsSelector'
import {
  PAYMENT_SETTINGS_SELECTOR_TEST_ID,
  PaymentSettingsSelector,
} from '~/components/paymentSettings/PaymentSettingsSelector'
import { PURCHASE_ORDER_ADD_BUTTON_TEST_ID } from '~/components/purchaseOrder/PurchaseOrderButtons'
import { PURCHASE_ORDER_FORM_BLOCK_INPUT_TEST_ID } from '~/components/purchaseOrder/PurchaseOrderFormBlock'
import {
  ADD_METADATA_DATA_TEST,
  CLOSE_CREATE_TOPUP_BUTTON_DATA_TEST,
  CREATE_WALLET_TOP_UP_FORM_TEST_ID,
  SUBMIT_WALLET_DATA_TEST,
  TOPUP_TYPE_FREE_CREDITS_DATA_TEST,
  TOPUP_TYPE_PREPAID_CREDITS_DATA_TEST,
} from '~/components/wallets/utils/dataTestConstants'
import { addToast, onNetworkError } from '~/core/apolloClient'
import {
  ConnectionBehaviorEnum,
  ConnectionCategoryEnum,
  ConnectionResolvedBehaviorEnum,
  CreateCustomerWalletTransactionDocument,
  CurrencyEnum,
  FeatureFlagEnum,
  GetCustomerInfosForWalletFormDocument,
  GetInvoiceStatusDocument,
  GetWalletForTopUpDocument,
  VoidInvoiceDocument,
} from '~/generated/graphql'
import { render, TestMocksType } from '~/test-utils'

import CreateWalletTopUp from '../CreateWalletTopUp'

// Mock dependencies
// The drawer stack relies on import.meta (unsupported in jest)
const mockUpdate = jest.fn()

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: mockUpdate }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: mockUpdate }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
  onNetworkError: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

type ConnectionPaymentSelectorProps = Parameters<typeof ConnectionPaymentSettingsSelector>[0]
type IntegrationSelectorProps = Parameters<typeof AdditionalIntegrationSettingsSelector>[0]
type LegacyPaymentSelectorProps = Parameters<typeof PaymentSettingsSelector>[0]

const mockSelectorProps: {
  connectionPayment?: ConnectionPaymentSelectorProps
  integration?: IntegrationSelectorProps
  legacyPayment?: LegacyPaymentSelectorProps
} = {}

jest.mock('~/components/paymentSettings/connectionFirst/ConnectionPaymentSettingsSelector', () => {
  const actual = jest.requireActual(
    '~/components/paymentSettings/connectionFirst/ConnectionPaymentSettingsSelector',
  )

  return {
    ...actual,
    ConnectionPaymentSettingsSelector: (props: ConnectionPaymentSelectorProps) => {
      mockSelectorProps.connectionPayment = props

      return jest
        .requireActual('react')
        .createElement(actual.ConnectionPaymentSettingsSelector, props)
    },
  }
})

jest.mock(
  '~/components/additionalIntegrationSettings/AdditionalIntegrationSettingsSelector',
  () => {
    const actual = jest.requireActual(
      '~/components/additionalIntegrationSettings/AdditionalIntegrationSettingsSelector',
    )

    return {
      ...actual,
      AdditionalIntegrationSettingsSelector: (props: IntegrationSelectorProps) => {
        mockSelectorProps.integration = props

        return jest
          .requireActual('react')
          .createElement(actual.AdditionalIntegrationSettingsSelector, props)
      },
    }
  },
)

jest.mock('~/components/paymentSettings/PaymentSettingsSelector', () => {
  const actual = jest.requireActual('~/components/paymentSettings/PaymentSettingsSelector')

  return {
    ...actual,
    PaymentSettingsSelector: (props: LegacyPaymentSelectorProps) => {
      mockSelectorProps.legacyPayment = props

      return jest.requireActual('react').createElement(actual.PaymentSettingsSelector, props)
    },
  }
})

const mockHasFeatureFlag = jest.fn<boolean, [FeatureFlagEnum]>(() => false)

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: {
      id: 'org-1',
      defaultCurrency: 'USD',
    },
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockHasFeatureFlag(flag),
  }),
}))

const mockGoBack = jest.fn()

jest.mock('~/hooks/core/useLocationHistory', () => ({
  useLocationHistory: () => ({
    goBack: mockGoBack,
  }),
}))

const mockHasPermissions = jest.fn(() => true)

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: mockHasPermissions,
  }),
}))

jest.mock('~/hooks/usePermissionsInvoiceActions', () => ({
  usePermissionsInvoiceActions: () => ({
    canVoid: jest.fn(() => true),
  }),
}))

// Mock data
const mockWalletData = {
  wallet: {
    __typename: 'Wallet',
    id: 'wallet-1',
    name: 'Test Wallet',
    currency: CurrencyEnum.Usd,
    rateAmount: '1.0',
    invoiceRequiresSuccessfulPayment: false,
    paidTopUpMinAmountCents: null,
    paidTopUpMaxAmountCents: null,
    priority: 50,
    connections: [
      {
        category: ConnectionCategoryEnum.Payment,
        behavior: ConnectionResolvedBehaviorEnum.Specific,
        code: 'stripe_us',
      },
      {
        category: ConnectionCategoryEnum.Accounting,
        behavior: ConnectionResolvedBehaviorEnum.Skip,
        code: null,
      },
    ],
  },
}

const mockCustomerData = {
  customer: {
    id: 'customer-1',
    externalId: 'ext-customer-1',
    currency: CurrencyEnum.Usd,
    timezone: 'UTC',
  },
}

// Mock factories
const createWalletForTopUpMock = (): MockedResponse => ({
  request: {
    query: GetWalletForTopUpDocument,
    variables: { walletId: 'wallet-1' },
  },
  result: {
    data: mockWalletData,
  },
})

const createCustomerInfoMock = (): MockedResponse => ({
  request: {
    query: GetCustomerInfosForWalletFormDocument,
    variables: { id: 'customer-1' },
  },
  result: {
    data: mockCustomerData,
  },
})

const createMutationMock = (
  onVariablesCaptured?: (variables: Record<string, unknown>) => void,
): MockedResponse => ({
  request: {
    query: CreateCustomerWalletTransactionDocument,
  },
  variableMatcher: (variables: Record<string, unknown>) => {
    onVariablesCaptured?.(variables)
    return true
  },
  result: {
    data: {
      createCustomerWalletTransaction: {
        collection: [{ id: 'trans-1' }],
      },
    },
  },
})

const createInvoiceStatusMock = (purchaseOrderNumber: string | null = null): MockedResponse => ({
  request: {
    query: GetInvoiceStatusDocument,
    variables: { id: 'voided-invoice-1' },
  },
  result: {
    data: {
      invoice: {
        id: 'voided-invoice-1',
        status: 'finalized',
        purchaseOrderNumber,
      },
    },
  },
})

const createVoidInvoiceMock = (
  onVariablesCaptured?: (variables: Record<string, unknown>) => void,
): MockedResponse => ({
  request: {
    query: VoidInvoiceDocument,
  },
  variableMatcher: (variables: Record<string, unknown>) => {
    onVariablesCaptured?.(variables)
    return true
  },
  result: {
    data: {
      voidInvoice: {
        id: 'voided-invoice-1',
        status: 'voided',
      },
    },
  },
})

const getDefaultMocks = (
  onMutationVariables?: (variables: Record<string, unknown>) => void,
): TestMocksType =>
  [
    createWalletForTopUpMock(),
    createCustomerInfoMock(),
    createMutationMock(onMutationVariables),
  ] as TestMocksType

// Helpers
const getPaidCreditsInput = () =>
  document.querySelector('input[name="paidCredits"]') as HTMLInputElement

const getPriorityInput = () => document.querySelector('input[name="priority"]') as HTMLInputElement

describe('CreateWalletTopUp', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)

    const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

    useParamsMock.mockReturnValue({
      customerId: 'customer-1',
      walletId: 'wallet-1',
      voidedInvoiceId: '',
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN the wallet data is loading', () => {
    describe('WHEN the component renders', () => {
      it('THEN should display the close button', () => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        expect(screen.getByTestId(CLOSE_CREATE_TOPUP_BUTTON_DATA_TEST)).toBeInTheDocument()
      })

      it('THEN should not display the form section', () => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        expect(screen.queryByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the wallet data is loaded', () => {
    describe('WHEN the component renders', () => {
      it('THEN should display the form section', async () => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })
      })

      it.each([
        ['close button', CLOSE_CREATE_TOPUP_BUTTON_DATA_TEST],
        ['submit button', SUBMIT_WALLET_DATA_TEST],
      ])('THEN should display the %s', async (_, testId) => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(testId)).toBeInTheDocument()
        })
      })

      it('THEN should display the submit button as enabled upfront', async () => {
        // TanStack convention: validation gates the button only after the
        // first submit attempt (the old form disabled it upfront)
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
      })

      it('THEN should display the paid credits input', async () => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })
      })

      it('THEN should display the priority input with default value', async () => {
        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          const priorityInput = getPriorityInput()

          expect(priorityInput).toBeInTheDocument()
          expect(priorityInput).toHaveValue('50')
        })
      })
    })

    describe('WHEN user fills in paid credits', () => {
      it('THEN should enable the submit button', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })
      })
    })
  })

  describe('GIVEN the user lacks the walletsUpdate permission', () => {
    describe('WHEN the component renders', () => {
      it('THEN should only offer paid credits', async () => {
        mockHasPermissions.mockReturnValue(false)

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        expect(screen.queryByTestId(TOPUP_TYPE_FREE_CREDITS_DATA_TEST)).not.toBeInTheDocument()
        expect(mockHasPermissions).toHaveBeenCalledWith(['walletsUpdate'])
      })
    })
  })

  describe('GIVEN the user clicks the close button', () => {
    describe('WHEN the form is not dirty', () => {
      it('THEN should navigate back', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await user.click(screen.getByTestId(CLOSE_CREATE_TOPUP_BUTTON_DATA_TEST))

        expect(mockGoBack).toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the user switches to free credits', () => {
    describe('WHEN the free credits tab is clicked', () => {
      it('THEN should display the granted credits input', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await user.click(screen.getByTestId(TOPUP_TYPE_FREE_CREDITS_DATA_TEST))

        await waitFor(() => {
          expect(document.querySelector('input[name="grantedCredits"]')).toBeInTheDocument()
        })

        // paidCredits input should be gone
        expect(document.querySelector('input[name="paidCredits"]')).not.toBeInTheDocument()
      })
    })

    describe('WHEN a PO number was set in prepaid mode', () => {
      const revealAndTypePurchaseOrderNumber = async (user: ReturnType<typeof userEvent.setup>) => {
        await user.click(screen.getByTestId(PURCHASE_ORDER_ADD_BUTTON_TEST_ID))
        await user.type(
          screen
            .getByTestId(PURCHASE_ORDER_FORM_BLOCK_INPUT_TEST_ID)
            .querySelector('input') as HTMLInputElement,
          'PO-PREPAID',
        )
      }

      it('THEN should not send the PO number when submitting as free credits', async () => {
        const user = userEvent.setup()
        let capturedVars: Record<string, unknown> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVars = vars
          }),
        })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await revealAndTypePurchaseOrderNumber(user)
        await user.click(screen.getByTestId(TOPUP_TYPE_FREE_CREDITS_DATA_TEST))

        // Free credits never generate an invoice — the PO section is gone.
        expect(
          screen.queryByTestId(PURCHASE_ORDER_FORM_BLOCK_INPUT_TEST_ID),
        ).not.toBeInTheDocument()

        await user.type(
          document.querySelector('input[name="grantedCredits"]') as HTMLInputElement,
          '10',
        )

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVars).toBeDefined()
          expect(
            (capturedVars as Record<string, Record<string, unknown>>).input.purchaseOrderNumber,
          ).toBeNull()
        })
      })

      it('THEN should not resurrect the PO number when switching back to prepaid', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await revealAndTypePurchaseOrderNumber(user)
        await user.click(screen.getByTestId(TOPUP_TYPE_FREE_CREDITS_DATA_TEST))
        await user.click(screen.getByTestId(TOPUP_TYPE_PREPAID_CREDITS_DATA_TEST))

        // The section is back, but collapsed to the add button — the cleared
        // value must not reappear.
        expect(screen.getByTestId(PURCHASE_ORDER_ADD_BUTTON_TEST_ID)).toBeInTheDocument()
        expect(
          screen.queryByTestId(PURCHASE_ORDER_FORM_BLOCK_INPUT_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the form is submitted', () => {
    describe('WHEN priority has the default value', () => {
      it('THEN should send priority 50 in the mutation', async () => {
        const user = userEvent.setup()
        let capturedVariables: Record<string, unknown> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVariables = vars
          }),
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVariables).toBeDefined()
          expect(
            (capturedVariables as Record<string, Record<string, unknown>>).input.priority,
          ).toBe(50)
        })
      })
    })

    describe('WHEN priority is changed to a custom value', () => {
      it('THEN should send the custom priority in the mutation', async () => {
        const user = userEvent.setup()
        let capturedVariables: Record<string, unknown> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVariables = vars
          }),
        })

        await waitFor(() => {
          expect(getPriorityInput()).toBeInTheDocument()
        })

        // Clear default priority and set a new one
        await user.clear(getPriorityInput())
        await user.type(getPriorityInput(), '25')

        // Fill in paid credits to make form dirty and valid
        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVariables).toBeDefined()
          expect(
            (capturedVariables as Record<string, Record<string, unknown>>).input.priority,
          ).toBe(25)
        })
      })
    })

    describe('WHEN submitting with free credits', () => {
      it('THEN should send grantedCredits and zero paidCredits', async () => {
        const user = userEvent.setup()
        let capturedVariables: Record<string, unknown> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVariables = vars
          }),
        })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await user.click(screen.getByTestId(TOPUP_TYPE_FREE_CREDITS_DATA_TEST))

        await waitFor(() => {
          expect(document.querySelector('input[name="grantedCredits"]')).toBeInTheDocument()
        })

        const grantedCreditsInput = document.querySelector(
          'input[name="grantedCredits"]',
        ) as HTMLInputElement

        await user.type(grantedCreditsInput, '5')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVariables).toBeDefined()

          const input = (capturedVariables as Record<string, Record<string, unknown>>).input

          expect(input.grantedCredits).toBe('5')
          expect(input.paidCredits).toBe('0')
          expect(input.priority).toBe(50)
        })
      })
    })

    describe('WHEN there is a voided invoice to replace', () => {
      it('THEN should void the invoice before creating the top up', async () => {
        const user = userEvent.setup()
        let voidCapturedVars: Record<string, unknown> | undefined
        let createCapturedVars: Record<string, unknown> | undefined

        const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

        useParamsMock.mockReturnValue({
          customerId: 'customer-1',
          walletId: 'wallet-1',
          voidedInvoiceId: 'voided-invoice-1',
        })

        const mocks = [
          createWalletForTopUpMock(),
          createCustomerInfoMock(),
          createInvoiceStatusMock(),
          createVoidInvoiceMock((vars) => {
            voidCapturedVars = vars
          }),
          createMutationMock((vars) => {
            createCapturedVars = vars
          }),
        ] as TestMocksType

        render(<CreateWalletTopUp />, { mocks })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(voidCapturedVars).toBeDefined()
          expect((voidCapturedVars as Record<string, Record<string, unknown>>).input.id).toBe(
            'voided-invoice-1',
          )
        })

        await waitFor(() => {
          expect(createCapturedVars).toBeDefined()
          expect(
            (createCapturedVars as Record<string, Record<string, unknown>>).input.priority,
          ).toBe(50)
        })
      })
    })

    describe('WHEN voiding the invoice to replace fails with a network error', () => {
      it('THEN should report it and not create the top up', async () => {
        const user = userEvent.setup()
        let createCapturedVars: Record<string, unknown> | undefined

        const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

        useParamsMock.mockReturnValue({
          customerId: 'customer-1',
          walletId: 'wallet-1',
          voidedInvoiceId: 'voided-invoice-1',
        })

        const mocks = [
          createWalletForTopUpMock(),
          createCustomerInfoMock(),
          createInvoiceStatusMock(),
          {
            request: { query: VoidInvoiceDocument },
            variableMatcher: () => true,
            error: new Error('Response not successful: Received status code 500'),
          },
          createMutationMock((vars) => {
            createCapturedVars = vars
          }),
        ] as TestMocksType

        render(<CreateWalletTopUp />, { mocks })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await user.type(getPaidCreditsInput(), '10')

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(onNetworkError).toHaveBeenCalled()
        })

        expect(createCapturedVars).toBeUndefined()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN regenerating a voided invoice that has a PO number', () => {
      it('THEN should prefill the PO number and send it in the mutation', async () => {
        const user = userEvent.setup()
        let createCapturedVars: Record<string, unknown> | undefined

        const useParamsMock = jest.requireMock('react-router').useParams as jest.Mock

        useParamsMock.mockReturnValue({
          customerId: 'customer-1',
          walletId: 'wallet-1',
          voidedInvoiceId: 'voided-invoice-1',
        })

        const mocks = [
          createWalletForTopUpMock(),
          createCustomerInfoMock(),
          createInvoiceStatusMock('PO-1'),
          createVoidInvoiceMock(),
          createMutationMock((vars) => {
            createCapturedVars = vars
          }),
        ] as TestMocksType

        render(<CreateWalletTopUp />, { mocks })

        // The PO number from the voided invoice is prefilled into the input.
        await waitFor(() => {
          const poInput = screen
            .getByTestId(PURCHASE_ORDER_FORM_BLOCK_INPUT_TEST_ID)
            .querySelector('input') as HTMLInputElement

          expect(poInput).toHaveValue('PO-1')
        })

        // The prefill lands through the defaults reseed, so the form must
        // stay pristine — closing navigates straight back instead of opening
        // the unsaved-changes warning. (The submit button itself is enabled
        // upfront by TanStack convention, so it can't witness dirtiness.)
        await user.click(screen.getByTestId(CLOSE_CREATE_TOPUP_BUTTON_DATA_TEST))
        expect(mockGoBack).toHaveBeenCalled()

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(createCapturedVars).toBeDefined()
          expect(
            (createCapturedVars as Record<string, Record<string, unknown>>).input
              .purchaseOrderNumber,
          ).toBe('PO-1')
        })
      })
    })

    describe('WHEN mutation succeeds', () => {
      it('THEN should show a success toast', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        })
      })
    })
  })

  describe('GIVEN no credit amount is set', () => {
    describe('WHEN submitting the form', () => {
      it('THEN should show the required error on the credits input, disable the button and not call the mutation', async () => {
        const user = userEvent.setup()
        let mutationCalled = false

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks(() => {
            mutationCalled = true
          }),
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toHaveAttribute('aria-invalid', 'true')
        })
        expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).toBeDisabled()
        expect(mutationCalled).toBe(false)
      })

      it('THEN should clear the error and re-enable the button when an amount is typed', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toHaveAttribute('aria-invalid', 'true')
        })

        await user.type(getPaidCreditsInput(), '10')

        await waitFor(() => {
          expect(getPaidCreditsInput()).toHaveAttribute('aria-invalid', 'false')
        })
        expect(screen.getByTestId(SUBMIT_WALLET_DATA_TEST)).not.toBeDisabled()
      })
    })
  })

  describe('GIVEN the customer billing settings sections', () => {
    const customerInfoMockWith = (customerOverride: Record<string, unknown>): MockedResponse => ({
      request: {
        query: GetCustomerInfosForWalletFormDocument,
        variables: { id: 'customer-1' },
      },
      result: {
        data: { customer: { ...mockCustomerData.customer, ...customerOverride } },
      },
    })

    const mocksWithCustomer = (customerOverride: Record<string, unknown>): TestMocksType =>
      [
        createWalletForTopUpMock(),
        customerInfoMockWith(customerOverride),
        createMutationMock(),
      ] as TestMocksType

    describe('WHEN the customer has both an id and an externalId', () => {
      it('THEN should render both the invoicing and payment settings selectors', async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({}) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByTestId(INVOICING_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(PAYMENT_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the customer has only an id', () => {
      it('THEN should render only the invoicing settings selector', async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({ externalId: null }) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByTestId(INVOICING_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(PAYMENT_SETTINGS_SELECTOR_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the customer has only an externalId', () => {
      it('THEN should render only the payment settings selector', async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({ id: null }) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByTestId(PAYMENT_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(INVOICING_SETTINGS_SELECTOR_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the multi_connection flag is ON', () => {
      beforeEach(() => {
        mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.MultiConnection)
      })

      afterEach(() => {
        mockHasFeatureFlag.mockImplementation(() => false)
      })

      it('THEN should swap to the connection selectors', async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({}) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(screen.getByTestId(CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
        expect(
          screen.getByTestId(ADDITIONAL_INTEGRATION_SETTINGS_SELECTOR_TEST_ID),
        ).toBeInTheDocument()
        expect(screen.queryByTestId(PAYMENT_SETTINGS_SELECTOR_TEST_ID)).not.toBeInTheDocument()
      })

      it("THEN should resolve both selectors' inherit option through the wallet's own connections", async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({}) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        const expectedParentConnections = {
          [ConnectionCategory.Payment]: { code: 'stripe_us' },
          [ConnectionCategory.Accounting]: { behavior: ConnectionBehaviorEnum.Skip },
          [ConnectionCategory.Crm]: undefined,
          [ConnectionCategory.Tax]: undefined,
        }

        expect(mockSelectorProps.connectionPayment?.parentConnections).toEqual(
          expectedParentConnections,
        )
        expect(mockSelectorProps.integration?.parentConnections).toEqual(expectedParentConnections)
      })

      it('THEN should send the connections picked in both drawers on submit', async () => {
        const user = userEvent.setup()
        let capturedVariables: Record<string, Record<string, unknown>> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVariables = vars as Record<string, Record<string, unknown>>
          }),
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        act(() => {
          mockSelectorProps.connectionPayment?.onChange({
            connection: { code: 'stripe_eu' },
            paymentMethod: { paymentMethodId: 'pm_1' },
          })
          mockSelectorProps.integration?.onChange({
            [ConnectionCategory.Accounting]: { behavior: ConnectionBehaviorEnum.Skip },
            [ConnectionCategory.Crm]: undefined,
            [ConnectionCategory.Tax]: { code: 'anrok_us' },
          })
        })

        await user.type(getPaidCreditsInput(), '10')

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVariables?.input.connections).toEqual({
            payment: { code: 'stripe_eu' },
            accounting: { behavior: ConnectionBehaviorEnum.Skip },
            tax: { code: 'anrok_us' },
          })
        })
        expect(capturedVariables?.input.paymentMethod).toEqual({ paymentMethodId: 'pm_1' })
        expect(capturedVariables?.input).not.toHaveProperty('paymentConnection')
      })
    })

    describe('WHEN the multi_connection flag is OFF', () => {
      it('THEN should send the payment method picked in the legacy drawer and no connections', async () => {
        const user = userEvent.setup()
        let capturedVariables: Record<string, Record<string, unknown>> | undefined

        render(<CreateWalletTopUp />, {
          mocks: getDefaultMocks((vars) => {
            capturedVariables = vars as Record<string, Record<string, unknown>>
          }),
        })

        await waitFor(() => {
          expect(getPaidCreditsInput()).toBeInTheDocument()
        })

        act(() => {
          mockSelectorProps.legacyPayment?.onChange({ paymentMethodId: 'pm_1' })
        })

        await user.type(getPaidCreditsInput(), '10')

        await act(async () => {
          await user.click(screen.getByTestId(SUBMIT_WALLET_DATA_TEST))
        })

        await waitFor(() => {
          expect(capturedVariables?.input.paymentMethod).toEqual({ paymentMethodId: 'pm_1' })
        })
        expect(capturedVariables?.input).not.toHaveProperty('connections')
      })

      it('THEN should not render the additional integration selector', async () => {
        render(<CreateWalletTopUp />, { mocks: mocksWithCustomer({}) })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        expect(
          screen.queryByTestId(ADDITIONAL_INTEGRATION_SETTINGS_SELECTOR_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the metadata accordion', () => {
    const openMetadataAccordion = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(document.querySelector('.MuiAccordionSummary-root') as HTMLElement)

      await waitFor(() => {
        expect(document.querySelector('.MuiCollapse-entered')).toBeInTheDocument()
      })
    }

    describe('WHEN adding a metadata row', () => {
      it('THEN should display the key and value inputs', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await openMetadataAccordion(user)
        await user.click(screen.getByTestId(ADD_METADATA_DATA_TEST))

        await waitFor(() => {
          expect(document.querySelector('input[name="metadata[0].key"]')).toBeInTheDocument()
        })
        expect(document.querySelector('input[name="metadata[0].value"]')).toBeInTheDocument()
      })
    })

    describe('WHEN removing a metadata row', () => {
      it('THEN should remove its inputs', async () => {
        const user = userEvent.setup()

        render(<CreateWalletTopUp />, { mocks: getDefaultMocks() })

        await waitFor(() => {
          expect(screen.getByTestId(CREATE_WALLET_TOP_UP_FORM_TEST_ID)).toBeInTheDocument()
        })

        await openMetadataAccordion(user)
        await user.click(screen.getByTestId(ADD_METADATA_DATA_TEST))

        await waitFor(() => {
          expect(document.querySelector('input[name="metadata[0].key"]')).toBeInTheDocument()
        })

        const collapse = document.querySelector('.MuiCollapse-entered') as HTMLElement
        const trashIcon = collapse.querySelector('svg[data-test="trash/medium"]') as SVGElement

        await user.click(trashIcon.closest('button') as HTMLButtonElement)

        await waitFor(() => {
          expect(document.querySelector('input[name="metadata[0].key"]')).not.toBeInTheDocument()
        })
      })
    })
  })
})
