import { ApolloLink } from '@apollo/client'
import { MockedProvider, MockedResponse, MockLink } from '@apollo/client/testing'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { GraphQLError } from 'graphql'
import { useSyncExternalStore } from 'react'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { CREATE_MORE_SWITCH_TEST_ID } from '~/components/drawers/createMore/CreateMoreControl'
import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { SCOPE_ROW_ERROR_TEST_ID, SCOPE_ROW_REMOVE_TEST_ID } from '~/components/scope/ScopeRow'
import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import { addToast } from '~/core/apolloClient'
import {
  ContractWalletForWalletDrawerFragment,
  CreateContractWalletDocument,
  CreatePlanWalletDocument,
  CurrencyEnum,
  GetContractWalletDrawerScopeOptionsDocument,
  GetPlanWalletDrawerScopeOptionsDocument,
  LagoApiError,
  PlanWalletForWalletDrawerFragment,
  UpdateContractWalletDocument,
  UpdatePlanWalletDocument,
  WalletScopeFeeTypeEnum,
  WalletScopeTypeEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import { WALLET_SCOPE_ADD_TEST_ID, WALLET_SCOPE_CLEAR_ALL_TEST_ID } from '../../WalletScopeFields'
import {
  useWalletDrawer,
  WALLET_DRAWER_SUBMIT_TEST_ID,
  WalletDrawerProps,
} from '../useWalletDrawer'
import {
  WALLET_DRAWER_CODE_TEST_ID,
  WALLET_DRAWER_PRIORITY_TEST_ID,
  WALLET_DRAWER_SCOPE_SKELETON_TEST_ID,
  WALLET_DRAWER_TAX_APPLICATION_TEST_ID,
  WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID,
} from '../WalletDrawerContent'

type DrawerArgs = Partial<FormDrawerProps>
type PlanDrawerProps = Extract<WalletDrawerProps, { owner: 'plan' }>
type ContractDrawerProps = Extract<WalletDrawerProps, { owner: 'contract' }>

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

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/components/form/ComboBox/ComboBox', () => ({
  ComboBox: ({ data, disabled, value, onChange, 'data-test': dataTest }: ComboBoxProps) => (
    <select
      data-test={dataTest}
      disabled={disabled}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" />
      {data?.map(({ value: optionValue, label }) => (
        <option key={optionValue} value={optionValue}>
          {label}
        </option>
      ))}
    </select>
  ),
}))

jest.mock('~/components/form/MultipleComboBox/MultipleComboBox', () => ({
  MultipleComboBox: () => null,
}))

const PLAN_ID = 'plan-1'
const NEW_WALLET_DETAILS_PATH = `/plan-pricing/${PLAN_ID}/wallets/new-wallet`

const EXISTING_WALLET: PlanWalletForWalletDrawerFragment = {
  id: 'wallet-1',
  name: 'Main wallet',
  code: 'main_wallet',
  priority: 10,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
}

const CONTRACT_ID = 'contract-1'

const EXISTING_CONTRACT_WALLET: ContractWalletForWalletDrawerFragment = {
  id: 'contract-wallet-1',
  name: 'Contract wallet',
  code: 'contract_wallet',
  priority: 5,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
}

const TWO_SCOPE_ROWS_WALLET: PlanWalletForWalletDrawerFragment = {
  ...EXISTING_WALLET,
  scope: [
    {
      type: WalletScopeTypeEnum.Contract,
      feeTypes: [WalletScopeFeeTypeEnum.Fixed],
      productCode: null,
      productFilterCodes: null,
      withProductFilters: null,
    },
    {
      type: WalletScopeTypeEnum.Contract,
      feeTypes: [WalletScopeFeeTypeEnum.Metered],
      productCode: null,
      productFilterCodes: null,
      withProductFilters: null,
    },
  ],
}

const SILENT_ERROR_DETAILS = [
  LagoApiError.ValueAlreadyExist,
  LagoApiError.PlanLocked,
  LagoApiError.ValueIsOutOfRange,
  LagoApiError.ValueIsInvalid,
  LagoApiError.ValueIsMandatory,
  LagoApiError.ProductNotFound,
  LagoApiError.ProductFilterNotFound,
]

const scopeOptionsMock = ({
  delay = 0,
  onVariables,
}: { delay?: number; onVariables?: (variables: unknown) => void } = {}): MockedResponse => ({
  request: { query: GetPlanWalletDrawerScopeOptionsDocument },
  variableMatcher: (variables) => {
    onVariables?.(variables)
    return true
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
  delay,
  result: { data: { planAppliedRateCards: { collection: [] } } },
})

const contractScopeOptionsMock = ({
  onVariables,
}: { onVariables?: (variables: unknown) => void } = {}): MockedResponse => ({
  request: { query: GetContractWalletDrawerScopeOptionsDocument },
  variableMatcher: (variables) => {
    onVariables?.(variables)
    return true
  },
  maxUsageCount: Number.POSITIVE_INFINITY,
  result: { data: { contractAppliedRateCards: { collection: [] } } },
})

const graphQLError = (details: Record<string, string[]>): GraphQLError =>
  new GraphQLError('Unprocessable Entity', {
    extensions: { code: 'unprocessable_entity', details },
  })

const notFoundError = (resource: string): GraphQLError =>
  new GraphQLError('Resource not found', {
    extensions: { code: 'not_found', details: { [resource]: ['not_found'] } },
  })

const createMock = (
  onInput: (input: Record<string, unknown>) => void,
  errors?: GraphQLError[],
): MockedResponse => ({
  request: { query: CreatePlanWalletDocument },
  variableMatcher: (variables) => {
    onInput(variables?.input)
    return true
  },
  result: errors
    ? { data: { createPlanWallet: null }, errors }
    : { data: { createPlanWallet: { id: 'new-wallet' } } },
})

const updateMock = (
  onInput: (input: Record<string, unknown>) => void,
  errors?: GraphQLError[],
): MockedResponse => ({
  request: { query: UpdatePlanWalletDocument },
  variableMatcher: (variables) => {
    onInput(variables?.input)
    return true
  },
  result: errors
    ? { data: { updatePlanWallet: null }, errors }
    : { data: { updatePlanWallet: EXISTING_WALLET } },
})

const createContractMock = (onInput: (input: Record<string, unknown>) => void): MockedResponse => ({
  request: { query: CreateContractWalletDocument },
  variableMatcher: (variables) => {
    onInput(variables?.input)
    return true
  },
  result: { data: { createContractWallet: { id: 'new-contract-wallet' } } },
})

const updateContractMock = (
  onInput: (input: Record<string, unknown>) => void,
  errors?: GraphQLError[],
): MockedResponse => ({
  request: { query: UpdateContractWalletDocument },
  variableMatcher: (variables) => {
    onInput(variables?.input)
    return true
  },
  result: errors
    ? { data: { updateContractWallet: null }, errors }
    : { data: { updateContractWallet: EXISTING_CONTRACT_WALLET } },
})

let openDrawerRef: ((props: WalletDrawerProps) => void) | null = null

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
  const { openDrawer } = useWalletDrawer()

  openDrawerRef = openDrawer

  return <DrawerOutlet />
}

type CapturedOperation = {
  operationName: string
  silentErrorDetails: unknown
  silentErrorCodes?: unknown
}

const renderHost = async (
  mocks: MockedResponse[],
  capturedOperations: CapturedOperation[] = [],
): Promise<void> => {
  const captureLink = new ApolloLink((operation, forward) => {
    capturedOperations.push({
      operationName: operation.operationName,
      silentErrorDetails: operation.getContext().silentErrorDetails,
      silentErrorCodes: operation.getContext().silentErrorCodes,
    })

    return forward(operation)
  })

  await act(async () => {
    render(
      <AllTheProviders>
        <MockedProvider
          addTypename={false}
          link={ApolloLink.from([captureLink, new MockLink(mocks, false)])}
          defaultOptions={{
            mutate: { errorPolicy: 'all' },
            watchQuery: { nextFetchPolicy: 'cache-first', errorPolicy: 'all' },
          }}
        >
          <Host />
        </MockedProvider>
      </AllTheProviders>,
    )
  })
}

const openDrawer = async (
  overrides: Partial<Omit<PlanDrawerProps, 'owner'>> = {},
): Promise<void> => {
  const props: PlanDrawerProps = {
    owner: 'plan',
    planId: PLAN_ID,
    currency: CurrencyEnum.Eur,
    isCodeLocked: false,
    ...overrides,
  }

  await act(async () => {
    openDrawerRef?.(props)
  })
}

const openContractDrawer = async (
  overrides: Partial<Omit<ContractDrawerProps, 'owner'>> = {},
): Promise<void> => {
  const props: ContractDrawerProps = {
    owner: 'contract',
    contractId: CONTRACT_ID,
    currency: CurrencyEnum.Eur,
    ...overrides,
  }

  await act(async () => {
    openDrawerRef?.(props)
  })
}

const waitForDataReady = async (): Promise<void> => {
  await waitFor(() => expect(screen.getByTestId(WALLET_DRAWER_SUBMIT_TEST_ID)).not.toBeDisabled())
}

const typeInto = async (input: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(input, { target: { value } })
  })
}

const submit = async (): Promise<void> => {
  await act(async () => {
    await mockDrawerStore.args?.form?.submit()
  })
}

const getNameInput = (): HTMLInputElement => screen.getByPlaceholderText('Type a name')
const getCodeInput = (): HTMLElement =>
  within(screen.getByTestId(WALLET_DRAWER_CODE_TEST_ID)).getByRole('textbox')
const getPriorityInput = (): HTMLElement =>
  within(screen.getByTestId(WALLET_DRAWER_PRIORITY_TEST_ID)).getByRole('textbox')

const getTaxApplicationRadios = (): HTMLInputElement[] =>
  within(screen.getByTestId(WALLET_DRAWER_TAX_APPLICATION_TEST_ID)).getAllByRole(
    'radio',
  ) as HTMLInputElement[]

const getTopUpAmountInputs = (): HTMLElement[] =>
  within(screen.getByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).getAllByRole('textbox')

const openFilledCreateDrawer = async (mocks: MockedResponse[]): Promise<void> => {
  await renderHost([scopeOptionsMock(), ...mocks])
  await openDrawer()
  await waitForDataReady()
  await typeInto(getNameInput(), 'My wallet')
}

describe('useWalletDrawer', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView
  const mockScrollIntoView = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    mockSetDrawerArgs(null)
    Element.prototype.scrollIntoView = mockScrollIntoView
  })

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView
  })

  describe('GIVEN the drawer is opened', () => {
    describe('WHEN it is opened in create mode', () => {
      it('THEN should open the drawer with the create more control', async () => {
        await renderHost([scopeOptionsMock()])
        await openDrawer()

        expect(mockOpen).toHaveBeenCalledWith(
          expect.objectContaining({
            title: expect.any(String),
            secondaryAction: expect.anything(),
          }),
        )
        expect(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID)).toBeInTheDocument()
      })

      it('THEN should fetch the scope options of the plan', async () => {
        const onVariables = jest.fn()

        await renderHost([scopeOptionsMock({ onVariables })])
        await openDrawer()
        await waitForDataReady()

        expect(onVariables).toHaveBeenCalledWith(expect.objectContaining({ planId: PLAN_ID }))
      })

      it('THEN should show the scope skeleton and disable submit while options load', async () => {
        await renderHost([scopeOptionsMock({ delay: 60_000 })])
        await openDrawer()

        expect(screen.getByTestId(WALLET_DRAWER_SCOPE_SKELETON_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(WALLET_DRAWER_SUBMIT_TEST_ID)).toBeDisabled()
      })
    })

    describe('WHEN it is opened in edit mode', () => {
      it('THEN should open the drawer without the create more control', async () => {
        await renderHost([scopeOptionsMock()])
        await openDrawer({ wallet: EXISTING_WALLET })

        expect(mockOpen).toHaveBeenCalledWith(
          expect.objectContaining({ title: expect.any(String), secondaryAction: undefined }),
        )
        expect(screen.queryByTestId(CREATE_MORE_SWITCH_TEST_ID)).not.toBeInTheDocument()
        expect(getNameInput()).toHaveValue('Main wallet')
      })

      it('THEN should expand the top-up limits when the wallet stores a minimum', async () => {
        await renderHost([scopeOptionsMock()])
        await openDrawer({ wallet: { ...EXISTING_WALLET, topUpMinAmountCents: '1000' } })

        expect(screen.getByTestId(WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID)).toBeInTheDocument()
      })

      it('THEN should keep the tax application editable even when the code is locked', async () => {
        await renderHost([scopeOptionsMock()])
        await openDrawer({ wallet: EXISTING_WALLET, isCodeLocked: true })

        expect(getCodeInput()).toBeDisabled()
        getTaxApplicationRadios().forEach((radio) => expect(radio).toBeEnabled())
      })
    })

    describe('WHEN it is opened for a plan', () => {
      it('THEN should not fetch the contract scope options', async () => {
        const onPlanVariables = jest.fn()
        const onContractVariables = jest.fn()

        await renderHost([
          scopeOptionsMock({ onVariables: onPlanVariables }),
          contractScopeOptionsMock({ onVariables: onContractVariables }),
        ])
        await openDrawer()
        await waitForDataReady()

        expect(onPlanVariables).toHaveBeenCalled()
        expect(onContractVariables).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the create drawer is submitted', () => {
    describe('WHEN the wallet is created', () => {
      it('THEN should send the create input, toast and close the drawer', async () => {
        let capturedInput: Record<string, unknown> | undefined
        const capturedOperations: CapturedOperation[] = []

        await renderHost(
          [
            scopeOptionsMock(),
            createMock((input) => {
              capturedInput = input
            }),
          ],
          capturedOperations,
        )
        await openDrawer()
        await waitForDataReady()
        await typeInto(getNameInput(), 'My wallet')
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual({
          planId: PLAN_ID,
          currency: CurrencyEnum.Eur,
          code: 'my_wallet',
          name: 'My wallet',
          priority: WALLET_PRIORITY_MAX,
          taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(capturedOperations).toContainEqual({
          operationName: 'createPlanWallet',
          silentErrorDetails: SILENT_ERROR_DETAILS,
        })
      })

      it('THEN should navigate to the new wallet details page', async () => {
        await openFilledCreateDrawer([createMock(() => undefined)])

        expect(testMockNavigateFn).not.toHaveBeenCalled()

        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).toHaveBeenCalledWith(NEW_WALLET_DETAILS_PATH)
      })
    })

    describe('WHEN the user types a priority', () => {
      it('THEN should send it as a number, toast and close the drawer', async () => {
        let capturedInput: Record<string, unknown> | undefined

        await openFilledCreateDrawer([
          createMock((input) => {
            capturedInput = input
          }),
        ])
        await typeInto(getPriorityInput(), '7')

        expect(getPriorityInput()).toHaveValue('7')

        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual(expect.objectContaining({ priority: 7 }))
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN create more is on and the wallet is created', () => {
      it('THEN should reset the form and keep the drawer open', async () => {
        await renderHost([scopeOptionsMock(), createMock(() => undefined)])
        await openDrawer()
        await waitForDataReady()

        await act(async () => {
          fireEvent.click(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID))
        })
        await typeInto(getNameInput(), 'My wallet')
        await submit()

        await waitFor(() =>
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' })),
        )
        await waitFor(() => expect(getNameInput()).toHaveValue(''))
        expect(getCodeInput()).toHaveValue('')
        expect(mockClose).not.toHaveBeenCalled()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the backend rejects a field', () => {
      it.each([
        ['a taken code', { code: ['value_already_exist'] }, getCodeInput],
        ['a locked plan', { code: ['plan_locked'] }, getCodeInput],
        ['an out of range priority', { priority: ['value_is_out_of_range'] }, getPriorityInput],
      ])(
        'THEN should flag the field on %s, scroll to it and keep the drawer open',
        async (_, details, getInput) => {
          await openFilledCreateDrawer([createMock(() => undefined, [graphQLError(details)])])

          expect(getInput()).toBeValid()

          await submit()

          await waitFor(() => expect(getInput()).toBeInvalid())
          expect(mockScrollIntoView.mock.contexts).toEqual([getInput()])
          expect(mockClose).not.toHaveBeenCalled()
          expect(testMockNavigateFn).not.toHaveBeenCalled()
          expect(addToast).not.toHaveBeenCalledWith(
            expect.objectContaining({ severity: 'success' }),
          )
        },
      )
    })

    describe('WHEN the backend rejects a field the form does not map', () => {
      it('THEN should show a danger toast and keep the drawer open', async () => {
        await openFilledCreateDrawer([
          createMock(() => undefined, [graphQLError({ taxApplication: ['value_is_invalid'] })]),
        ])
        await submit()

        await waitFor(() =>
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
        )
        expect(mockClose).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })
  })

  describe('GIVEN the edit drawer is submitted', () => {
    describe('WHEN the code is locked and the wallet is updated', () => {
      it('THEN should send the update input without the code, toast and close', async () => {
        let capturedInput: Record<string, unknown> | undefined

        await renderHost([
          scopeOptionsMock(),
          updateMock((input) => {
            capturedInput = input
          }),
        ])
        await openDrawer({ wallet: EXISTING_WALLET, isCodeLocked: true })
        await waitForDataReady()
        await typeInto(getNameInput(), 'Renamed wallet')
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual({
          id: 'wallet-1',
          name: 'Renamed wallet',
          priority: 10,
          taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
          taxCodes: [],
          topUpMinAmountCents: null,
          topUpMaxAmountCents: null,
          scope: [],
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN the code is not locked and the wallet is updated', () => {
      it('THEN should send the code', async () => {
        let capturedInput: Record<string, unknown> | undefined

        await renderHost([
          scopeOptionsMock(),
          updateMock((input) => {
            capturedInput = input
          }),
        ])
        await openDrawer({ wallet: EXISTING_WALLET, isCodeLocked: false })
        await waitForDataReady()
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual(expect.objectContaining({ code: 'main_wallet' }))
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the user changes the priority', () => {
      it('THEN should send the new priority as a number', async () => {
        let capturedInput: Record<string, unknown> | undefined

        await renderHost([
          scopeOptionsMock(),
          updateMock((input) => {
            capturedInput = input
          }),
        ])
        await openDrawer({ wallet: EXISTING_WALLET })
        await waitForDataReady()

        expect(getPriorityInput()).toHaveValue('10')

        await typeInto(getPriorityInput(), '3')
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual(expect.objectContaining({ priority: 3 }))
      })
    })

    describe('WHEN the backend rejects the maximum top-up amount as out of range', () => {
      it('THEN should flag the minimum amount and keep the drawer open', async () => {
        await renderHost([
          scopeOptionsMock(),
          updateMock(
            () => undefined,
            [graphQLError({ topUpMaxAmountCents: ['value_is_out_of_range'] })],
          ),
        ])
        await openDrawer({
          wallet: { ...EXISTING_WALLET, topUpMinAmountCents: '1000', topUpMaxAmountCents: '5000' },
        })
        await waitForDataReady()

        const [minAmountInput] = getTopUpAmountInputs()

        expect(minAmountInput).toBeValid()

        await submit()

        await waitFor(() => expect(getTopUpAmountInputs()[0]).toBeInvalid())
        expect(mockClose).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN the backend rejects a scope row', () => {
      const openRejectedScopeDrawer = async (): Promise<void> => {
        await renderHost([
          scopeOptionsMock(),
          updateMock(
            () => undefined,
            [graphQLError({ 'scope[0].productCode': ['product_not_found'] })],
          ),
        ])
        await openDrawer({ wallet: TWO_SCOPE_ROWS_WALLET })
        await waitForDataReady()

        expect(screen.queryByTestId(SCOPE_ROW_ERROR_TEST_ID)).not.toBeInTheDocument()

        await submit()

        expect(await screen.findAllByTestId(SCOPE_ROW_ERROR_TEST_ID)).toHaveLength(1)
      }

      it('THEN should flag the row, scroll to the scope and keep the drawer open', async () => {
        await openRejectedScopeDrawer()

        await waitFor(() =>
          expect(mockScrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'center' }),
        )
        expect(mockClose).not.toHaveBeenCalled()
      })

      it('THEN should not move the error onto the remaining row once the flagged row is removed', async () => {
        await openRejectedScopeDrawer()

        await act(async () => {
          fireEvent.click(screen.getAllByTestId(SCOPE_ROW_REMOVE_TEST_ID)[0])
        })

        expect(screen.getAllByTestId(SCOPE_ROW_REMOVE_TEST_ID)).toHaveLength(1)
        expect(screen.queryByTestId(SCOPE_ROW_ERROR_TEST_ID)).not.toBeInTheDocument()
      })

      it.each([
        ['a row is added', WALLET_SCOPE_ADD_TEST_ID],
        ['the scope is cleared', WALLET_SCOPE_CLEAR_ALL_TEST_ID],
      ])('THEN should drop the row error when %s', async (_, testId) => {
        await openRejectedScopeDrawer()

        await act(async () => {
          fireEvent.click(screen.getByTestId(testId))
        })

        expect(screen.queryByTestId(SCOPE_ROW_ERROR_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the wallet was deleted meanwhile', () => {
      it('THEN should silence the global error, explain it with a danger toast and close', async () => {
        const capturedOperations: CapturedOperation[] = []

        await renderHost(
          [scopeOptionsMock(), updateMock(() => undefined, [notFoundError('planWallet')])],
          capturedOperations,
        )
        await openDrawer({ wallet: EXISTING_WALLET })
        await waitForDataReady()
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
        expect(capturedOperations).toContainEqual(
          expect.objectContaining({
            operationName: 'updatePlanWallet',
            silentErrorCodes: [LagoApiError.NotFound],
          }),
        )
      })
    })
  })

  describe('GIVEN a selected tax was deleted meanwhile', () => {
    it.each([
      [
        'plan',
        [scopeOptionsMock(), updateMock(() => undefined, [notFoundError('tax')])],
        () => openDrawer({ wallet: EXISTING_WALLET }),
      ],
      [
        'contract',
        [contractScopeOptionsMock(), updateContractMock(() => undefined, [notFoundError('tax')])],
        () => openContractDrawer({ wallet: EXISTING_CONTRACT_WALLET }),
      ],
    ])(
      'WHEN the %s wallet is saved THEN should show a danger toast and keep the drawer open',
      async (_, mocks, open) => {
        await renderHost(mocks)
        await open()
        await waitForDataReady()
        await submit()

        await waitFor(() => expect(addToast).toHaveBeenCalledTimes(1))
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
        expect(mockClose).not.toHaveBeenCalled()
      },
    )
  })

  describe('GIVEN the drawer is opened for a contract', () => {
    describe('WHEN it is opened in create mode', () => {
      it('THEN should fetch the contract scope options only', async () => {
        const onPlanVariables = jest.fn()
        const onContractVariables = jest.fn()

        await renderHost([
          scopeOptionsMock({ onVariables: onPlanVariables }),
          contractScopeOptionsMock({ onVariables: onContractVariables }),
        ])
        await openContractDrawer()
        await waitForDataReady()

        expect(onContractVariables).toHaveBeenCalledWith(
          expect.objectContaining({ contractId: CONTRACT_ID }),
        )
        expect(onPlanVariables).not.toHaveBeenCalled()
      })

      it('THEN should keep the code and the tax application editable', async () => {
        await renderHost([contractScopeOptionsMock()])
        await openContractDrawer()
        await waitForDataReady()

        expect(getCodeInput()).toBeEnabled()
        getTaxApplicationRadios().forEach((radio) => expect(radio).toBeEnabled())
      })
    })

    describe('WHEN it is opened in edit mode', () => {
      it('THEN should lock the code and the tax application', async () => {
        await renderHost([contractScopeOptionsMock()])
        await openContractDrawer({ wallet: EXISTING_CONTRACT_WALLET })
        await waitForDataReady()

        expect(getNameInput()).toHaveValue('Contract wallet')
        expect(getCodeInput()).toBeDisabled()
        getTaxApplicationRadios().forEach((radio) => expect(radio).toBeDisabled())
      })
    })

    describe('WHEN the create drawer is submitted', () => {
      it('THEN should create the contract wallet, toast and navigate to its details page', async () => {
        let capturedInput: Record<string, unknown> | undefined
        const capturedOperations: CapturedOperation[] = []

        await renderHost(
          [
            contractScopeOptionsMock(),
            createContractMock((input) => {
              capturedInput = input
            }),
          ],
          capturedOperations,
        )
        await openContractDrawer()
        await waitForDataReady()
        await typeInto(getNameInput(), 'My wallet')
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual({
          contractId: CONTRACT_ID,
          currency: CurrencyEnum.Eur,
          code: 'my_wallet',
          name: 'My wallet',
          priority: WALLET_PRIORITY_MAX,
          taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(capturedOperations).toContainEqual({
          operationName: 'createContractWallet',
          silentErrorDetails: SILENT_ERROR_DETAILS,
        })
        expect(testMockNavigateFn).toHaveBeenCalledWith(
          WALLET_DETAILS_CONFIG.contract.buildWalletPath({
            parentId: CONTRACT_ID,
            walletId: 'new-contract-wallet',
          }),
        )
      })
    })

    describe('WHEN the edit drawer is submitted', () => {
      it('THEN should update without the code, currency and tax application, toast and close', async () => {
        let capturedInput: Record<string, unknown> | undefined

        await renderHost([
          contractScopeOptionsMock(),
          updateContractMock((input) => {
            capturedInput = input
          }),
        ])
        await openContractDrawer({ wallet: EXISTING_CONTRACT_WALLET })
        await waitForDataReady()
        await typeInto(getNameInput(), 'Renamed wallet')
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(capturedInput).toEqual({
          id: 'contract-wallet-1',
          name: 'Renamed wallet',
          priority: 5,
          taxCodes: [],
          topUpMinAmountCents: null,
          topUpMaxAmountCents: null,
          scope: [],
        })
        expect(capturedInput).not.toHaveProperty('code')
        expect(capturedInput).not.toHaveProperty('currency')
        expect(capturedInput).not.toHaveProperty('taxApplication')
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the contract wallet was deleted meanwhile', () => {
      it('THEN should silence the global error, explain it with a danger toast and close', async () => {
        const capturedOperations: CapturedOperation[] = []

        await renderHost(
          [
            contractScopeOptionsMock(),
            updateContractMock(() => undefined, [notFoundError('contractWallet')]),
          ],
          capturedOperations,
        )
        await openContractDrawer({ wallet: EXISTING_CONTRACT_WALLET })
        await waitForDataReady()
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
        expect(capturedOperations).toContainEqual(
          expect.objectContaining({
            operationName: 'updateContractWallet',
            silentErrorCodes: [LagoApiError.NotFound],
          }),
        )
      })
    })
  })

  describe('GIVEN the drawer is closed', () => {
    describe('WHEN it is reopened in create mode', () => {
      it('THEN should start from empty values', async () => {
        await renderHost([scopeOptionsMock()])
        await openDrawer({ wallet: EXISTING_WALLET })

        expect(getNameInput()).toHaveValue('Main wallet')

        await act(async () => {
          mockDrawerStore.args?.onClose?.()
        })
        await openDrawer()

        expect(getNameInput()).toHaveValue('')
        expect(getCodeInput()).toHaveValue('')
        expect(getPriorityInput()).toHaveValue('')
      })
    })
  })
})
