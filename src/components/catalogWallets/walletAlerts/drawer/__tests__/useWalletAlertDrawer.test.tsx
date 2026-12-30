import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { GraphQLFormattedError } from 'graphql'
import { useSyncExternalStore } from 'react'

import { RESOLVED_WEBHOOK_NOTICE_TEST_ID } from '~/components/alerts/ResolvedWebhookNotice'
import {
  THRESHOLDS_ADD_ROW_TEST_ID,
  THRESHOLDS_CODE_ERROR_TEST_ID,
  THRESHOLDS_NOTIFY_WHEN_RESOLVED_TEST_ID,
  THRESHOLDS_RECURRING_SWITCH_TEST_ID,
  THRESHOLDS_ROW_LABEL_TEST_ID,
} from '~/components/alerts/Thresholds'
import { FormDrawerProps } from '~/components/drawers/FormDrawer'
import { ComboBoxProps } from '~/components/form/ComboBox/types'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { LagoApiError, NotifyOnEnum, WalletAlertTypeEnum } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import {
  buildThreshold,
  buildWalletAlert,
  CONTRACT_WALLET,
  PLAN_WALLET,
} from '../../__tests__/fixtures'
import { useWalletAlertDrawer, WALLET_ALERT_DRAWER_SUBMIT_TEST_ID } from '../useWalletAlertDrawer'
import { WALLET_ALERT_DRAWER_ALERT_TYPE_TEST_ID } from '../WalletAlertDrawerContent'

type DrawerArgs = Partial<FormDrawerProps>
type OpenDrawer = ReturnType<typeof useWalletAlertDrawer>['openDrawer']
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

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: jest.fn() }),
  useFormDrawer: () => ({ open: mockOpen, close: mockClose, update: jest.fn() }),
}))

jest.mock('~/components/form/ComboBox/ComboBox', () => ({
  ComboBox: ({ data, disabled, value, error, onChange, 'data-test': dataTest }: ComboBoxProps) => (
    <select
      data-test={dataTest}
      disabled={disabled}
      aria-invalid={!!error}
      value={value ?? ''}
      onChange={(event) => onChange(event.target.value)}
    >
      <option value="" />
      {data?.map(({ value: optionValue, label, disabled: optionDisabled }) => (
        <option key={optionValue} value={optionValue} disabled={optionDisabled}>
          {label}
        </option>
      ))}
    </select>
  ),
}))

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

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreatePlanWalletAlertMutation: (options: unknown) => {
    mockMutationOptions('createPlan', options)
    return [mockCreatePlan]
  },
  useUpdatePlanWalletAlertMutation: (options: unknown) => {
    mockMutationOptions('updatePlan', options)
    return [mockUpdatePlan]
  },
  useCreateContractWalletAlertMutation: (options: unknown) => {
    mockMutationOptions('createContract', options)
    return [mockCreateContract]
  },
  useUpdateContractWalletAlertMutation: (options: unknown) => {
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
      {args?.mainAction}
    </>
  )
}

const Host = (): JSX.Element => {
  openDrawerRef = useWalletAlertDrawer().openDrawer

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

const getInput = (name: string): HTMLInputElement =>
  document.querySelector(`input[name="${name}"]`) as HTMLInputElement
const getAmountInputs = (): HTMLInputElement[] => screen.queryAllByPlaceholderText('0.00')
const getTypeSelect = (): HTMLSelectElement =>
  screen.getByTestId<HTMLSelectElement>(WALLET_ALERT_DRAWER_ALERT_TYPE_TEST_ID)

const change = async (input: HTMLElement, value: string): Promise<void> => {
  await act(async () => {
    fireEvent.change(input, { target: { value } })
  })
}

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element)
  })
}

const toggleRecurring = (): Promise<void> =>
  click(within(screen.getByTestId(THRESHOLDS_RECURRING_SWITCH_TEST_ID)).getByRole('checkbox'))

const submit = async (): Promise<void> => {
  await act(async () => {
    await mockDrawerStore.args?.form?.submit()
  })
}

const fillAlert = async (alertType = WalletAlertTypeEnum.Balance): Promise<void> => {
  await change(getInput('name'), 'Low balance')
  await change(getTypeSelect(), alertType)
  await change(getAmountInputs()[0], '10')
}

const CREATED_FIELDS = {
  name: 'Low balance',
  code: 'low_balance',
  alertType: WalletAlertTypeEnum.Balance,
  thresholds: [{ code: '', recurring: false, value: '1000', notifyOn: [NotifyOnEnum.Triggered] }],
}

describe('useWalletAlertDrawer', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView
  const mockScrollIntoView = jest.fn()

  beforeEach(() => {
    jest.clearAllMocks()
    mockSetDrawerArgs(null)
    Element.prototype.scrollIntoView = mockScrollIntoView
    mockCreatePlan.mockResolvedValue({ data: { createPlanWalletAlert: { id: 'new-1' } } })
    mockCreateContract.mockResolvedValue({ data: { createContractWalletAlert: { id: 'new-1' } } })
    mockUpdatePlan.mockResolvedValue({ data: { updatePlanWalletAlert: { id: 'alert-1' } } })
    mockUpdateContract.mockResolvedValue({ data: { updateContractWalletAlert: { id: 'alert-1' } } })
  })

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView
  })

  describe('GIVEN a creation', () => {
    it('WHEN no type is picked THEN should not show the thresholds', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })

      expect(screen.queryByTestId(THRESHOLDS_ADD_ROW_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN a type is used THEN should disable only that option', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [WalletAlertTypeEnum.Balance] })

      expect(
        Array.from(getTypeSelect().options)
          .filter(({ disabled }) => disabled)
          .map(({ value }) => value),
      ).toEqual([WalletAlertTypeEnum.Balance])
    })

    it('WHEN the type changes THEN should keep the thresholds', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()
      await change(getTypeSelect(), WalletAlertTypeEnum.OngoingBalance)

      expect(getAmountInputs()[0]).toHaveValue('10')
    })

    it.each([
      [WalletAlertTypeEnum.Balance, '5'],
      [WalletAlertTypeEnum.OngoingBalance, '-5'],
    ])('WHEN -5 is typed on %s THEN the amount should be %s', async (alertType, expected) => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await change(getTypeSelect(), alertType)
      await change(getAmountInputs()[0], '-5')

      expect(getAmountInputs()[0]).toHaveValue(expected)
    })

    it('WHEN a threshold notifies on resolved THEN should show the webhook notice', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()

      expect(screen.queryByTestId(RESOLVED_WEBHOOK_NOTICE_TEST_ID)).not.toBeInTheDocument()

      await change(screen.getByTestId(THRESHOLDS_NOTIFY_WHEN_RESOLVED_TEST_ID), 'true')

      expect(screen.getByTestId(RESOLVED_WEBHOOK_NOTICE_TEST_ID)).toBeInTheDocument()
    })

    it.each([
      {
        wallet: PLAN_WALLET,
        mutate: mockCreatePlan,
        walletInput: { planWalletId: 'wallet-1' },
        path: '/plan-pricing/plan-1/wallets/wallet-1/alerts/new-1',
      },
      {
        wallet: CONTRACT_WALLET,
        mutate: mockCreateContract,
        walletInput: { contractWalletId: 'wallet-1' },
        path: '/contracts/contract-1/wallets/wallet-1/alerts/new-1',
      },
    ])(
      'WHEN it succeeds on a $wallet.owner wallet THEN should send cents and open the details',
      async ({ wallet, mutate, walletInput, path }) => {
        await renderAndOpen({ wallet, usedAlertTypes: [] })
        await fillAlert()
        await submit()

        expect(mutate).toHaveBeenCalledWith({
          variables: { input: { ...walletInput, ...CREATED_FIELDS } },
        })
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(mockClose).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).toHaveBeenCalledWith(path)
      },
    )

    it('WHEN the form is empty THEN should flag code and type and not save', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await submit()

      expect(getInput('code')).toBeInvalid()
      expect(getTypeSelect()).toBeInvalid()
      expect(screen.getByTestId(WALLET_ALERT_DRAWER_SUBMIT_TEST_ID)).toBeDisabled()
      expect(mockCreatePlan).not.toHaveBeenCalled()
    })

    it('WHEN the recurring step is above the lowest balance THEN should flag it', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()
      await toggleRecurring()
      await change(getAmountInputs()[1], '11')
      await submit()

      expect(getAmountInputs()[0]).toBeValid()
      expect(getAmountInputs()[1]).toBeInvalid()
      expect(mockCreatePlan).not.toHaveBeenCalled()
    })

    it('WHEN the network fails THEN should leave the toast to the shared handler', async () => {
      mockCreatePlan.mockResolvedValue({})

      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()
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

    it('THEN should refetch the list and the count of its owner', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })

      expect(mockMutationOptions).toHaveBeenCalledWith(
        'createPlan',
        expect.objectContaining({
          refetchQueries: ['getPlanWalletAlertsForSection', 'getPlanWalletAlertsCountForNav'],
        }),
      )
      expect(mockMutationOptions).toHaveBeenCalledWith(
        'createContract',
        expect.objectContaining({
          refetchQueries: [
            'getContractWalletAlertsForSection',
            'getContractWalletAlertsCountForNav',
          ],
        }),
      )
    })
  })

  describe('GIVEN an edition', () => {
    const alert = buildWalletAlert()

    it('THEN should lock code and type and show the highest amount first', async () => {
      await renderAndOpen({ wallet: PLAN_WALLET, alert })

      expect(getInput('code')).toBeDisabled()
      expect(getTypeSelect()).toBeDisabled()
      expect(getAmountInputs().map(({ value }) => value)).toEqual(['50', '10', '5'])
    })

    it.each([
      { wallet: PLAN_WALLET, mutate: mockUpdatePlan },
      { wallet: CONTRACT_WALLET, mutate: mockUpdateContract },
    ])(
      'WHEN it succeeds on a $wallet.owner wallet THEN should send id, name and thresholds only',
      async ({ wallet, mutate }) => {
        await renderAndOpen({ wallet, alert })
        await change(getInput('name'), '')
        await submit()

        expect(mutate).toHaveBeenCalledWith({
          variables: {
            input: {
              id: 'alert-1',
              name: null,
              thresholds: [
                {
                  code: 'soft',
                  recurring: false,
                  value: '5000',
                  notifyOn: [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved],
                },
                {
                  code: 'hard',
                  recurring: false,
                  value: '1000',
                  notifyOn: [NotifyOnEnum.Triggered],
                },
                { code: null, recurring: true, value: '500', notifyOn: [NotifyOnEnum.Triggered] },
              ],
            },
          },
        })
        expect(mockClose).toHaveBeenCalledTimes(1)
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      },
    )

    it('WHEN the only threshold is recurring and is switched off THEN should leave one empty row', async () => {
      await renderAndOpen({
        wallet: PLAN_WALLET,
        alert: buildWalletAlert({
          alertType: WalletAlertTypeEnum.OngoingBalance,
          thresholds: [buildThreshold({ recurring: true })],
        }),
      })

      expect(screen.queryByTestId(THRESHOLDS_ROW_LABEL_TEST_ID)).not.toBeInTheDocument()

      await toggleRecurring()

      expect(screen.getAllByTestId(THRESHOLDS_ROW_LABEL_TEST_ID)).toHaveLength(1)
      expect(getAmountInputs().map(({ value }) => value)).toEqual([''])
    })

    it('WHEN the alert is gone THEN should toast once and close', async () => {
      mockUpdatePlan.mockResolvedValue(errorResult('not_found', { alert: ['not_found'] }))

      await renderAndOpen({ wallet: PLAN_WALLET, alert })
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

    it('WHEN the wallet is gone THEN should toast and stay open', async () => {
      mockUpdatePlan.mockResolvedValue(errorResult('not_found', { planWallet: ['not_found'] }))

      await renderAndOpen({ wallet: PLAN_WALLET, alert })
      await submit()

      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      expect(mockClose).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the backend refuses the values', () => {
    it.each(['value_already_exist', 'value_is_invalid'])(
      'WHEN the code is %s THEN should flag it, scroll to it and show no toast',
      async (code) => {
        mockCreatePlan.mockResolvedValue(validationError({ code: [code] }))

        await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
        await fillAlert()
        await submit()

        await waitFor(() => expect(getInput('code')).toBeInvalid())
        expect(mockScrollIntoView.mock.contexts).toEqual([getInput('code')])
        expect(addToast).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
      },
    )

    it.each([
      ['value', 'duplicate_threshold_values'],
      ['value', 'recurring_value_is_negative'],
      ['value', 'value_is_invalid'],
      ['notifyOn', 'recurring_not_supported'],
    ])('WHEN a threshold %s is %s THEN should flag its amount', async (field, code) => {
      mockCreatePlan.mockResolvedValue(validationError({ [`thresholds[0].${field}`]: [code] }))

      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()

      expect(getAmountInputs()[0]).toBeValid()

      await submit()

      await waitFor(() => expect(getAmountInputs()[0]).toBeInvalid())
      expect(addToast).not.toHaveBeenCalled()
    })

    it('WHEN a threshold code is duplicated THEN should flag the code cell', async () => {
      mockCreatePlan.mockResolvedValue(
        validationError({ 'thresholds[0].code': ['duplicate_threshold_codes'] }),
      )

      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()
      await submit()

      expect(await screen.findByTestId(THRESHOLDS_CODE_ERROR_TEST_ID)).toBeInTheDocument()
    })

    it('WHEN a silenced code has no field THEN should show the generic toast', async () => {
      mockCreatePlan.mockResolvedValue(
        validationError({ 'thresholds[0].recurring': ['value_is_invalid'] }),
      )

      await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
      await fillAlert()
      await submit()

      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    })

    it.each(['contract_not_live', 'wallet_alerts_read_only', 'alert_already_exists'])(
      'WHEN the answer is %s THEN should not silence the shared error toast',
      async (code) => {
        await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })

        mockMutationOptions.mock.calls.forEach(([, options]) =>
          expect(options.context.silentErrorDetails).not.toContain(code),
        )
      },
    )
  })

  describe('GIVEN the drawer was reopened while a creation was pending', () => {
    it.each([
      ['succeeds', { data: { createPlanWalletAlert: { id: 'new-1' } } }, 'success'],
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

        await renderAndOpen({ wallet: PLAN_WALLET, usedAlertTypes: [] })
        await fillAlert()
        await act(async () => {
          void mockDrawerStore.args?.form?.submit()
        })
        await act(async () => mockDrawerStore.args?.onClose?.())
        await openDrawer({ wallet: PLAN_WALLET, usedAlertTypes: [] })
        await change(getInput('code'), 'second')
        await act(async () => answer(result))

        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity }))
        expect(mockClose).not.toHaveBeenCalled()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
        expect(getInput('code')).toHaveValue('second')
      },
    )
  })
})
