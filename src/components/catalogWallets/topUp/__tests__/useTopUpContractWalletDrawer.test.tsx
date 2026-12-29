import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { GraphQLFormattedError } from 'graphql'
import { useSyncExternalStore } from 'react'

import { CREATE_MORE_SWITCH_TEST_ID } from '~/components/drawers/createMore/CreateMoreControl'
import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { CurrencyEnum, LagoApiError } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import translations from '../../../../../translations/base.json'
import {
  TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID,
  TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID,
  TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID,
  TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID,
  TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID,
} from '../TopUpContractWalletDrawerContent'
import {
  TOP_UP_DRAWER_SUBMIT_TEST_ID,
  TopUpContractWalletDrawerProps,
  useTopUpContractWalletDrawer,
} from '../useTopUpContractWalletDrawer'

type DrawerArgs = Partial<FormDrawerProps>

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

type MutationResult = {
  data?: { topUpContractWallet: { id: string } | null }
  errors?: GraphQLFormattedError[]
}

const mockTopUpContractWallet = jest.fn<
  Promise<MutationResult>,
  [{ variables: { input: Record<string, unknown> } }]
>()

const mockTopUpMutationOptions = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useTopUpContractWalletMutation: (options: unknown) => {
    mockTopUpMutationOptions(options)
    return [mockTopUpContractWallet]
  },
}))

const nativeCrypto = globalThis.crypto

let uuidCounter = 0
const mockRandomUUID = jest.fn(() => {
  uuidCounter += 1

  return `generated-uuid-${uuidCounter}`
})

Object.defineProperty(globalThis, 'crypto', {
  value: { ...globalThis.crypto, randomUUID: mockRandomUUID },
  writable: true,
})

const WALLET_ID = 'contract-wallet-1'
const SUCCESS_RESULT: MutationResult = { data: { topUpContractWallet: { id: WALLET_ID } } }

const errorResult = (details: Record<string, string[]>): MutationResult => ({
  data: { topUpContractWallet: null },
  errors: [
    { message: 'Unprocessable Entity', extensions: { code: 'unprocessable_entity', details } },
  ],
})

const getTranslationKey = (copy: string): string | undefined =>
  Object.keys(translations).find((key) =>
    (translations as Record<string, string>)[key].startsWith(copy),
  )

let openDrawerRef: ((props: TopUpContractWalletDrawerProps) => void) | null = null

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
  const { openDrawer } = useTopUpContractWalletDrawer()

  openDrawerRef = openDrawer

  return <DrawerOutlet />
}

const renderHost = async (): Promise<void> => {
  await act(async () => {
    render(
      <AllTheProviders>
        <Host />
      </AllTheProviders>,
    )
  })
}

const openDrawer = async (props: Partial<TopUpContractWalletDrawerProps> = {}): Promise<void> => {
  await act(async () => {
    openDrawerRef?.({
      walletId: WALLET_ID,
      currency: CurrencyEnum.Usd,
      topUpMinAmountCents: '1000',
      topUpMaxAmountCents: null,
      ...props,
    })
  })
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

const getLastInput = (): Record<string, unknown> | undefined =>
  mockTopUpContractWallet.mock.calls.at(-1)?.[0].variables.input

const openFilledDrawer = async (): Promise<void> => {
  await renderHost()
  await openDrawer()
  await typeInto(TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID, '10')
}

describe('useTopUpContractWalletDrawer', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView

  beforeEach(() => {
    jest.clearAllMocks()
    uuidCounter = 0
    mockSetDrawerArgs(null)
    Element.prototype.scrollIntoView = jest.fn()
    mockTopUpContractWallet.mockResolvedValue(SUCCESS_RESULT)
  })

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView
  })

  describe('GIVEN the drawer is opened', () => {
    it('THEN should open a form drawer with the create more control and submit button', async () => {
      await renderHost()
      await openDrawer()

      expect(mockOpen).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.any(String),
          form: expect.objectContaining({ id: expect.any(String), submit: expect.any(Function) }),
          secondaryAction: expect.anything(),
          shouldPromptOnClose: expect.any(Function),
        }),
      )
      expect(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(TOP_UP_DRAWER_SUBMIT_TEST_ID)).toBeInTheDocument()
    })

    describe('WHEN the form is untouched', () => {
      it('THEN should not prompt on close', async () => {
        await renderHost()
        await openDrawer()

        expect(mockDrawerStore.args?.shouldPromptOnClose?.()).toBe(false)
      })
    })

    describe('WHEN a field is edited', () => {
      it('THEN should prompt on close', async () => {
        await openFilledDrawer()

        expect(mockDrawerStore.args?.shouldPromptOnClose?.()).toBe(true)
      })
    })
  })

  describe('GIVEN the form is submitted without a credit amount', () => {
    it('THEN should not call the mutation', async () => {
      await renderHost()
      await openDrawer()
      await submit()

      expect(mockTopUpContractWallet).not.toHaveBeenCalled()
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN valid values are submitted', () => {
    describe('WHEN no external id is typed', () => {
      it('THEN should send the input with a generated external id', async () => {
        await openFilledDrawer()
        await typeInto(TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID, '5')
        await submit()

        expect(mockTopUpContractWallet).toHaveBeenCalledTimes(1)
        expect(getLastInput()).toEqual(
          expect.objectContaining({
            contractWalletId: WALLET_ID,
            creditAmount: '10',
            purchaseAmountCents: 500,
            externalId: expect.stringMatching(/^generated-uuid-\d+$/),
          }),
        )
      })
    })

    describe('WHEN the page is served over plain HTTP', () => {
      const securePageCrypto = globalThis.crypto

      beforeEach(() => {
        globalThis.crypto = {
          getRandomValues: (array) => nativeCrypto.getRandomValues(array),
        } as Crypto
      })

      afterEach(() => {
        globalThis.crypto = securePageCrypto
      })

      it('THEN should still open the drawer and send a generated external id', async () => {
        await openFilledDrawer()
        await submit()

        expect(getLastInput()?.externalId).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/)
      })
    })

    describe('WHEN an external id is typed', () => {
      it('THEN should send the typed external id', async () => {
        await openFilledDrawer()
        fireEvent.click(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID))
        await typeInto(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID, 'my-external-id')
        await submit()

        expect(getLastInput()).toEqual(expect.objectContaining({ externalId: 'my-external-id' }))
      })
    })

    describe('WHEN the mutation succeeds', () => {
      it('THEN should refetch the lists and the wallet showing the credits', async () => {
        await renderHost()

        expect(mockTopUpMutationOptions).toHaveBeenLastCalledWith(
          expect.objectContaining({
            refetchQueries: [
              'getContractWalletsForWalletsSection',
              'getContractWalletForDetails',
              'getContractWalletTransactionsForTransactionsSection',
            ],
          }),
        )
      })

      it('THEN should toast success and close the drawer', async () => {
        await openFilledDrawer()
        await submit()

        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      })
    })

    describe('WHEN create more is enabled and the mutation succeeds', () => {
      it('THEN should toast success, keep the drawer open and reset the form', async () => {
        await openFilledDrawer()
        fireEvent.click(
          within(screen.getByTestId(CREATE_MORE_SWITCH_TEST_ID)).getByRole('checkbox'),
        )
        await submit()

        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(mockClose).not.toHaveBeenCalled()
        expect(mockDrawerStore.args?.shouldPromptOnClose?.()).toBe(false)
      })
    })

    describe('WHEN the drawer is closed and reopened', () => {
      it('THEN should generate a different external id for the next top-up', async () => {
        await openFilledDrawer()
        await submit()

        const firstExternalId = getLastInput()?.externalId

        await openDrawer()
        await typeInto(TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID, '10')
        await submit()

        const secondExternalId = getLastInput()?.externalId

        expect(mockTopUpContractWallet).toHaveBeenCalledTimes(2)
        expect(firstExternalId).toEqual(expect.any(String))
        expect(secondExternalId).toEqual(expect.any(String))
        expect(secondExternalId).not.toBe(firstExternalId)
      })
    })
  })

  describe('GIVEN the drawer was reopened while a top-up was pending', () => {
    it.each([
      { label: 'succeeds', result: SUCCESS_RESULT, severity: 'success' },
      {
        label: 'is refused',
        result: errorResult({ purchaseAmountCents: ['amount_below_minimum'] }),
        severity: 'danger',
      },
      {
        label: 'finds no wallet',
        result: {
          data: { topUpContractWallet: null },
          errors: [
            {
              message: 'Resource not found',
              extensions: { code: 'not_found', details: { contractWallet: ['not_found'] } },
            },
          ],
        },
        severity: 'danger',
      },
    ])(
      'WHEN the first one $label THEN should say so and leave the new form alone',
      async ({ result, severity }) => {
        let answer: (value: MutationResult) => void = () => undefined

        mockTopUpContractWallet.mockReturnValueOnce(
          new Promise((resolve) => {
            answer = resolve
          }),
        )

        await openFilledDrawer()
        await act(async () => {
          void mockDrawerStore.args?.form?.submit()
        })
        await act(async () => mockDrawerStore.args?.onClose?.())
        await openDrawer({ walletId: 'contract-wallet-2' })
        await typeInto(TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID, '77')
        await act(async () => answer(result))

        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity }))
        expect(mockClose).not.toHaveBeenCalled()
        expect(screen.queryByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).not.toBeInTheDocument()
        expect(
          within(screen.getByTestId(TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID)).getByRole('textbox'),
        ).toHaveValue('77')
      },
    )
  })

  describe('GIVEN the mutation fails', () => {
    describe.each([
      { label: 'below the minimum', code: 'amount_below_minimum' },
      { label: 'above the maximum', code: 'amount_above_maximum' },
    ])('WHEN the purchase amount is $label', ({ code }) => {
      it('THEN should keep the drawer open and show the skip limits switch', async () => {
        mockTopUpContractWallet.mockResolvedValue(errorResult({ purchaseAmountCents: [code] }))

        await openFilledDrawer()
        await typeInto(TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID, '5')

        expect(screen.queryByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).not.toBeInTheDocument()

        await submit()

        expect(mockClose).not.toHaveBeenCalled()
        expect(mockUpdate).toHaveBeenCalledWith(
          expect.objectContaining({ children: expect.anything() }),
        )
        expect(screen.getByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).toBeInTheDocument()
        expect(addToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN limits are skipped after a limit error', () => {
      it('THEN should resubmit with ignoreTopUpLimits', async () => {
        mockTopUpContractWallet.mockResolvedValueOnce(
          errorResult({ purchaseAmountCents: ['amount_below_minimum'] }),
        )

        await openFilledDrawer()
        await typeInto(TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID, '5')
        await submit()
        await act(async () => {
          fireEvent.click(
            within(screen.getByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).getByRole('checkbox'),
          )
        })
        await submit()

        expect(mockTopUpContractWallet).toHaveBeenCalledTimes(2)
        expect(getLastInput()).toEqual(expect.objectContaining({ ignoreTopUpLimits: true }))
        await waitFor(() => expect(mockClose).toHaveBeenCalledTimes(1))
      })
    })

    describe('WHEN the typed external id is already used', () => {
      it('THEN should flag the external id field without a toast', async () => {
        mockTopUpContractWallet.mockResolvedValue(
          errorResult({ externalId: ['value_already_exists'] }),
        )

        await openFilledDrawer()
        fireEvent.click(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID))
        await typeInto(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID, 'taken-id')
        await submit()

        expect(mockClose).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
        await waitFor(() =>
          expect(
            screen.getByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID).querySelector('.Mui-error'),
          ).toBeInTheDocument(),
        )
      })
    })

    describe('WHEN the backend rejects the typed external id as too long', () => {
      it('THEN should flag the external id field without a toast', async () => {
        mockTopUpContractWallet.mockResolvedValue(
          errorResult({ externalId: ['value_is_too_long'] }),
        )

        await openFilledDrawer()
        fireEvent.click(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID))
        await typeInto(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID, 'typed-id')
        await submit()

        expect(mockClose).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
        await waitFor(() =>
          expect(
            screen.getByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID).querySelector('.Mui-error'),
          ).toBeInTheDocument(),
        )
      })
    })

    describe('WHEN the generated external id is already used', () => {
      it('THEN should toast a danger error and keep the drawer open', async () => {
        mockTopUpContractWallet.mockResolvedValue(
          errorResult({ externalId: ['value_already_exists'] }),
        )

        await openFilledDrawer()
        await submit()

        expect(mockClose).not.toHaveBeenCalled()
        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: getTranslationKey('An earlier attempt may have already gone through'),
        })
      })
    })

    describe('WHEN the network fails', () => {
      it('THEN should toast it, and retry with the same external id', async () => {
        mockTopUpContractWallet.mockResolvedValueOnce({})

        await openFilledDrawer()
        await submit()

        expect(mockTopUpMutationOptions).toHaveBeenLastCalledWith(
          expect.objectContaining({ onError: onNetworkError }),
        )
        expect(mockClose).not.toHaveBeenCalled()

        const firstExternalId = getLastInput()?.externalId

        await submit()

        expect(getLastInput()?.externalId).toBe(firstExternalId)
      })
    })

    describe('WHEN the contract wallet is not found', () => {
      it('THEN should silence the global error and explain why the drawer closes', async () => {
        mockTopUpContractWallet.mockResolvedValue({
          data: { topUpContractWallet: null },
          errors: [
            {
              message: 'Resource not found',
              extensions: { code: 'not_found', details: { contractWallet: ['not_found'] } },
            },
          ],
        })

        await openFilledDrawer()
        await submit()

        expect(mockTopUpMutationOptions).toHaveBeenLastCalledWith(
          expect.objectContaining({
            context: expect.objectContaining({ silentErrorCodes: [LagoApiError.NotFound] }),
          }),
        )
        expect(mockClose).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
    })
  })
})
