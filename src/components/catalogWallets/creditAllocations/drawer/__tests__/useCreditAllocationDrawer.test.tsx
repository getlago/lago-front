import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLFormattedError } from 'graphql'
import { useSyncExternalStore } from 'react'

import { CREATE_MORE_SWITCH_TEST_ID } from '~/components/drawers/createMore/CreateMoreControl'
import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { LagoApiError, WalletCreditAllocationTriggerEnum } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import {
  buildBillingCycleAllocation,
  buildRateCard,
  CONTRACT_WALLET,
  PLAN_WALLET,
  STORAGE_FILTER,
} from '../../__tests__/fixtures'
import {
  CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PRIORITY_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID,
} from '../CreditAllocationDrawerContent'
import {
  CREDIT_ALLOCATION_DRAWER_SUBMIT_TEST_ID,
  useCreditAllocationDrawer,
} from '../useCreditAllocationDrawer'

type DrawerArgs = Partial<FormDrawerProps>
type OpenDrawer = ReturnType<typeof useCreditAllocationDrawer>['openDrawer']
type OpenDrawerProps = Parameters<OpenDrawer>[0]

const mockDrawerStore: { args: DrawerArgs | null; listeners: Set<() => void> } = {
  args: null,
  listeners: new Set(),
}
const mockSetDrawerArgs = (args: DrawerArgs | null): void => {
  mockDrawerStore.args = args
  mockDrawerStore.listeners.forEach((listener) => listener())
}
const mockOpen = jest.fn((args: DrawerArgs) => mockSetDrawerArgs(args))
const mockClose = jest.fn(() => mockSetDrawerArgs(null))
const mockUpdate = jest.fn((props: DrawerArgs) => {
  if (mockDrawerStore.args) mockSetDrawerArgs({ ...mockDrawerStore.args, ...props })
})

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: mockUpdate }),
  useFormDrawer: () => ({ open: mockOpen, close: mockClose, update: mockUpdate }),
}))

jest.mock('~/components/form/ComboBox/ComboBox', () => {
  const { ComboBox } = jest.requireActual('~/components/form/ComboBox/ComboBox')

  return {
    ComboBox: (props: ComboBoxProps) => <ComboBox {...props} virtualized={false} />,
  }
})

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

type MutationResult = {
  data?: Record<string, { id: string } | null>
  errors?: GraphQLFormattedError[]
}
type Mutate = jest.Mock<
  Promise<MutationResult>,
  [{ variables: { input: Record<string, unknown> } }]
>

const mockCreatePlan: Mutate = jest.fn()
const mockUpdatePlan: Mutate = jest.fn()
const mockCreateContract: Mutate = jest.fn()
const mockUpdateContract: Mutate = jest.fn()
const mockMutationOptions = jest.fn()
const mockQueryOptions = jest.fn()
let mockCollections: { rateCards: object[]; allocations: object[] }
let mockIsLoading = false

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetPlanWalletCreditAllocationDrawerDataQuery: (options: { skip: boolean }) => {
    mockQueryOptions('plan', options)
    if (options.skip || mockIsLoading) return { data: undefined, loading: !options.skip }

    return {
      loading: false,
      data: {
        planAppliedRateCards: { collection: mockCollections.rateCards },
        planWalletCreditAllocations: { collection: mockCollections.allocations },
      },
    }
  },
  useGetContractWalletCreditAllocationDrawerDataQuery: (options: { skip: boolean }) => {
    mockQueryOptions('contract', options)
    if (options.skip || mockIsLoading) return { data: undefined, loading: !options.skip }

    return {
      loading: false,
      data: {
        contractAppliedRateCards: { collection: mockCollections.rateCards },
        contractWalletCreditAllocations: { collection: mockCollections.allocations },
      },
    }
  },
  useCreatePlanWalletCreditAllocationMutation: (options: unknown) => {
    mockMutationOptions('createPlan', options)
    return [mockCreatePlan]
  },
  useUpdatePlanWalletCreditAllocationMutation: (options: unknown) => {
    mockMutationOptions('updatePlan', options)
    return [mockUpdatePlan]
  },
  useCreateContractWalletCreditAllocationMutation: (options: unknown) => {
    mockMutationOptions('createContract', options)
    return [mockCreateContract]
  },
  useUpdateContractWalletCreditAllocationMutation: (options: unknown) => {
    mockMutationOptions('updateContract', options)
    return [mockUpdateContract]
  },
}))

const errorResult = (code: string, details: Record<string, string[]>): MutationResult => ({
  data: {},
  errors: [{ message: 'Error', extensions: { code, details } }],
})
const validationError = (details: Record<string, string[]>): MutationResult =>
  errorResult('unprocessable_entity', details)

let openDrawerRef: OpenDrawer | null = null

const subscribe = (listener: () => void): (() => void) => {
  mockDrawerStore.listeners.add(listener)

  return () => mockDrawerStore.listeners.delete(listener)
}

const DrawerOutlet = (): JSX.Element => {
  const args = useSyncExternalStore(subscribe, () => mockDrawerStore.args)

  return (
    <>
      <div id={args?.form?.id}>{args?.children}</div>
      {args?.secondaryAction}
      {args?.mainAction}
    </>
  )
}

const Host = (): JSX.Element => {
  openDrawerRef = useCreditAllocationDrawer().openDrawer

  return <DrawerOutlet />
}

const openDrawer = async (props: OpenDrawerProps): Promise<void> => {
  await act(async () => openDrawerRef?.(props))
}

const renderAndOpen = async (props: OpenDrawerProps): Promise<void> => {
  await act(async () => {
    render(
      <AllTheProviders>
        <Host />
      </AllTheProviders>,
    )
  })
  await openDrawer(props)
}

const typeInto = async (testId: string, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(within(screen.getByTestId(testId)).getByRole('textbox'), {
      target: { value },
    })
  })
}

const submit = async (): Promise<void> => {
  await act(async () => {
    await mockDrawerStore.args?.form?.submit()
  })
}

const fillOngoingBalance = async (): Promise<void> => {
  await act(async () => {
    fireEvent.click(
      within(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID)).getAllByRole('radio')[1],
    )
  })
  await typeInto(CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID, 'low_balance')
  await typeInto(CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID, '5')
  await typeInto(CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID, '80')
  await typeInto(CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID, '100')
}

const fillBillingCycle = async (): Promise<void> => {
  await typeInto(CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID, 'monthly_grant')
  await typeInto(CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID, '3')
  await userEvent.click(
    within(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID)).getByRole('combobox'),
  )
  await userEvent.click(await screen.findByRole('option', { name: /storage/i }))
  await typeInto(CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID, '100')
}

const selectFilter = async (): Promise<void> => {
  await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID))
  await userEvent.click(await screen.findByRole('option', { name: /europe/i }))
}

const BILLING_CYCLE_FIELDS = {
  code: 'monthly_grant',
  priority: 50,
  trigger: WalletCreditAllocationTriggerEnum.BillingCycle,
  creditAmount: '100',
  billingCycles: 3,
  productCode: 'storage',
}

const ONGOING_FIELDS = {
  code: 'low_balance',
  priority: 50,
  trigger: WalletCreditAllocationTriggerEnum.OngoingBalance,
  creditAmount: '100',
  thresholdCredits: '5',
  purchaseAmountCents: 8000,
  invoiceRequiresSuccessfulPayment: false,
}

const expectFieldError = async (testId: string): Promise<void> => {
  await waitFor(() =>
    expect(screen.getByTestId(testId).querySelector('.Mui-error')).toBeInTheDocument(),
  )
}

describe('useCreditAllocationDrawer', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView
  const mockScrollIntoView = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    mockSetDrawerArgs(null)
    mockIsLoading = false
    mockCollections = { rateCards: [buildRateCard()], allocations: [] }
    Element.prototype.scrollIntoView = mockScrollIntoView
    mockCreatePlan.mockResolvedValue({
      data: { createPlanWalletCreditAllocation: { id: 'new-1' } },
    })
    mockCreateContract.mockResolvedValue({
      data: { createContractWalletCreditAllocation: { id: 'new-1' } },
    })
    mockUpdatePlan.mockResolvedValue({
      data: { updatePlanWalletCreditAllocation: { id: 'allocation-1' } },
    })
    mockUpdateContract.mockResolvedValue({
      data: { updateContractWalletCreditAllocation: { id: 'allocation-1' } },
    })
  })

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView
  })

  describe('GIVEN the drawer data', () => {
    it.each([
      ['plan', PLAN_WALLET, 'contract'],
      ['contract', CONTRACT_WALLET, 'plan'],
    ])('WHEN the owner is a %s THEN should query only that owner', async (owner, wallet, other) => {
      await renderAndOpen({ wallet })

      expect(mockQueryOptions).toHaveBeenCalledWith(owner, expect.objectContaining({ skip: false }))
      expect(mockQueryOptions).not.toHaveBeenCalledWith(
        other,
        expect.objectContaining({ skip: false }),
      )
    })

    it('WHEN it is loading THEN should keep the submit disabled', async () => {
      mockIsLoading = true

      await renderAndOpen({ wallet: PLAN_WALLET })

      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_SUBMIT_TEST_ID)).toBeDisabled()
    })

    it('WHEN an ongoing balance allocation exists THEN should disable that trigger', async () => {
      mockCollections.allocations = [
        { id: 'a', trigger: WalletCreditAllocationTriggerEnum.OngoingBalance },
      ]

      await renderAndOpen({ wallet: PLAN_WALLET })

      expect(
        within(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID)).getAllByRole(
          'radio',
        )[1],
      ).toBeDisabled()
    })
  })

  describe('GIVEN a creation', () => {
    it.each([
      {
        wallet: PLAN_WALLET,
        mutate: mockCreatePlan,
        walletInput: { planWalletId: 'wallet-1' },
        path: '/plan-pricing/plan-1/wallets/wallet-1/credit-allocations/new-1',
      },
      {
        wallet: CONTRACT_WALLET,
        mutate: mockCreateContract,
        walletInput: { contractWalletId: 'wallet-1' },
        path: '/contracts/contract-1/wallets/wallet-1/credit-allocations/new-1',
      },
    ])(
      'WHEN it succeeds on a $wallet.owner wallet THEN should send the input and open the details',
      async ({ wallet, mutate, walletInput, path }) => {
        await renderAndOpen({ wallet })
        await fillOngoingBalance()
        await submit()

        expect(mutate).toHaveBeenCalledWith({
          variables: { input: { ...walletInput, ...ONGOING_FIELDS } },
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(mockClose).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).toHaveBeenCalledWith(path)
      },
    )

    it('WHEN a product is selected THEN should send it without a filter', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillBillingCycle()
      await submit()

      expect(mockCreatePlan).toHaveBeenCalledWith({
        variables: {
          input: {
            planWalletId: 'wallet-1',
            ...BILLING_CYCLE_FIELDS,
          },
        },
      })
    })

    it('WHEN an added product filter is left empty THEN should flag it and not save', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillBillingCycle()
      await userEvent.click(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID))
      await submit()

      await expectFieldError(CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID)
      expect(mockCreatePlan).not.toHaveBeenCalled()
    })

    it('WHEN a product filter is selected THEN should send both codes', async () => {
      mockCollections.rateCards = [buildRateCard({ productFilter: STORAGE_FILTER })]

      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillBillingCycle()
      await selectFilter()
      await submit()

      expect(mockCreatePlan).toHaveBeenCalledWith({
        variables: {
          input: {
            planWalletId: 'wallet-1',
            ...BILLING_CYCLE_FIELDS,
            productFilterCode: 'europe',
          },
        },
      })
    })

    it('WHEN create more is on THEN should reset the form and stay open', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillOngoingBalance()
      fireEvent.click(within(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID)).getByRole('checkbox'))
      await submit()

      expect(mockClose).not.toHaveBeenCalled()
      expect(testMockNavigateFn).not.toHaveBeenCalled()
      expect(mockDrawerStore.args?.shouldPromptOnClose?.()).toBe(false)
    })

    it('WHEN the form is empty THEN should not call the mutation', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET })
      await submit()

      expect(mockCreatePlan).not.toHaveBeenCalled()
    })

    it('WHEN the network fails THEN should leave the toast to the shared handler and stay open', async () => {
      mockCreatePlan.mockResolvedValue({})

      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillOngoingBalance()
      await submit()

      ;['createPlan', 'updatePlan', 'createContract', 'updateContract'].forEach((name) =>
        expect(mockMutationOptions).toHaveBeenCalledWith(
          name,
          expect.objectContaining({ onError: onNetworkError }),
        ),
      )
      expect(addToast).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN an edition', () => {
    const allocation = buildBillingCycleAllocation()

    it.each([
      {
        label: 'an unlocked plan',
        wallet: PLAN_WALLET,
        mutate: mockUpdatePlan,
        code: { code: 'monthly_grant' },
      },
      {
        label: 'a locked plan',
        wallet: { ...PLAN_WALLET, owner: 'plan' as const, isCodeLocked: true },
        mutate: mockUpdatePlan,
        code: {},
      },
      { label: 'a contract', wallet: CONTRACT_WALLET, mutate: mockUpdateContract, code: {} },
    ])(
      'WHEN it succeeds on $label THEN should send the editable fields and stay on the page',
      async ({ wallet, mutate, code }) => {
        await renderAndOpen({ wallet, allocation })

        expect(screen.queryByTestId(CREATE_MORE_SWITCH_TEST_ID)).not.toBeInTheDocument()

        await typeInto(CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID, '20')
        await submit()

        expect(mutate).toHaveBeenCalledWith({
          variables: {
            input: {
              id: 'allocation-1',
              ...code,
              priority: 10,
              creditAmount: '20',
              billingCycles: 3,
            },
          },
        })
        expect(mockClose).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      },
    )

    it('WHEN the allocation is gone THEN should toast once and close', async () => {
      mockUpdatePlan.mockResolvedValue(
        errorResult('not_found', { creditAllocation: ['not_found'] }),
      )

      await renderAndOpen({ wallet: PLAN_WALLET, allocation })
      await submit()

      expect(mockMutationOptions).toHaveBeenCalledWith(
        'updatePlan',
        expect.objectContaining({
          context: expect.objectContaining({ silentErrorCodes: [LagoApiError.NotFound] }),
        }),
      )
      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      expect(mockClose).toHaveBeenCalledTimes(1)
    })

    it('WHEN something else is not found THEN should toast and stay open', async () => {
      mockUpdatePlan.mockResolvedValue(errorResult('not_found', { product: ['not_found'] }))

      await renderAndOpen({ wallet: PLAN_WALLET, allocation })
      await submit()

      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the backend refuses the values', () => {
    it.each([
      ['code', 'value_already_exist', CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID],
      ['code', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID],
      ['code', 'plan_locked', CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID],
      ['priority', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_PRIORITY_TEST_ID],
      ['creditAmount', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID],
      ['thresholdCredits', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID],
      ['purchaseAmountCents', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID],
    ])(
      'WHEN %s is %s THEN should flag the field without a toast and scroll to it',
      async (key, code, fieldTestId) => {
        mockCreatePlan.mockResolvedValue(validationError({ [key]: [code] }))

        await renderAndOpen({ wallet: PLAN_WALLET })
        await fillOngoingBalance()
        await submit()

        await expectFieldError(fieldTestId)
        expect(mockScrollIntoView.mock.contexts).toEqual([
          within(screen.getByTestId(fieldTestId)).getByRole('textbox'),
        ])
        expect(addToast).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['billingCycles', 'value_is_invalid', CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID],
      ['productCode', 'product_not_found', CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID],
      ['productCode', 'product_not_priced', CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID],
      ['productFilterCode', 'product_filter_not_found', CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID],
      ['productFilterCode', 'product_filter_not_priced', CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID],
    ])(
      'WHEN %s is %s on a billing cycle THEN should flag the field without a toast',
      async (key, code, fieldTestId) => {
        mockCollections.rateCards = [buildRateCard({ productFilter: STORAGE_FILTER })]
        mockCreatePlan.mockResolvedValue(validationError({ [key]: [code] }))

        await renderAndOpen({ wallet: PLAN_WALLET })
        await fillBillingCycle()
        await selectFilter()
        await submit()

        await expectFieldError(fieldTestId)
        expect(addToast).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
      },
    )

    it('WHEN a silenced code has no field THEN should show the generic toast', async () => {
      mockCreatePlan.mockResolvedValue(validationError({ trigger: ['value_already_exist'] }))

      await renderAndOpen({ wallet: PLAN_WALLET })
      await fillOngoingBalance()
      await submit()

      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    })
  })

  describe('GIVEN the drawer was reopened while a creation was pending', () => {
    it.each([
      ['succeeds', { data: { createPlanWalletCreditAllocation: { id: 'new-1' } } }, 'success'],
      ['is refused', validationError({ code: ['value_already_exist'] }), 'danger'],
    ])(
      'WHEN the first one %s THEN should say so and leave the new form alone',
      async (_, result, severity) => {
        let answer: (value: MutationResult) => void = () => undefined

        mockCreatePlan.mockReturnValueOnce(
          new Promise((resolve) => {
            answer = resolve
          }),
        )

        await renderAndOpen({ wallet: PLAN_WALLET })
        await fillOngoingBalance()
        await act(async () => {
          void mockDrawerStore.args?.form?.submit()
        })
        await act(async () => mockDrawerStore.args?.onClose?.())
        await openDrawer({ wallet: PLAN_WALLET })
        await typeInto(CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID, 'second')
        await act(async () => answer(result))

        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity }))
        expect(mockClose).not.toHaveBeenCalled()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
        expect(
          within(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID)).getByRole('textbox'),
        ).toHaveValue('second')
      },
    )
  })
})
