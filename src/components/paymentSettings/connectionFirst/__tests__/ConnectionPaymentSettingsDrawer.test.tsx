import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import {
  CONNECTION_FIELDS_SKIP_RADIO_TEST_ID,
  CONNECTION_FIELDS_SPECIFIC_RADIO_TEST_ID,
} from '~/components/connectionSelection/ConnectionBehaviorFields'
import { ConnectionBehavior, ParentConnections } from '~/components/connectionSelection/types'
import { ConnectionCategory } from '~/components/customerConnections/types'
import { VIEW_TYPE_INHERIT_LABEL_KEYS, ViewTypeEnum } from '~/core/constants/billingObjectViewTypes'
import { ConnectionBehaviorEnum, PaymentMethodTypeEnum } from '~/generated/graphql'
import { CustomerPaymentConnection } from '~/hooks/customer/useCustomerPaymentConnections'
import { render } from '~/test-utils'

import {
  CONNECTION_DEFAULT_CHIP_TEST_ID,
  CONNECTION_MANUAL_DEFAULT_CHIP_TEST_ID,
  CONNECTION_NO_DEFAULT_CHIP_TEST_ID,
} from '../ConnectionPaymentSettingsDrawerContent'
import {
  CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID,
  CONNECTION_SUMMARY_KEY_BY_BEHAVIOR,
  ConnectionPaymentSettingsSelector,
} from '../ConnectionPaymentSettingsSelector'

const mockOpen = jest.fn()
const mockClose = jest.fn()

const PAYMENT_METHOD_FIELDS_TEST_ID = 'payment-method-fields'

const STRIPE_CONNECTION: CustomerPaymentConnection = {
  id: 'conn-1',
  code: 'stripe_eu',
  name: 'Stripe EU',
  provider: null,
  isDefault: true,
}

const STRIPE_US_CONNECTION: CustomerPaymentConnection = {
  id: 'conn-2',
  code: 'stripe_us',
  name: 'Stripe US',
  provider: null,
  isDefault: false,
}

const buildParentConnections = (
  payment: ParentConnections[ConnectionCategory.Payment],
): ParentConnections => ({
  [ConnectionCategory.Payment]: payment,
  [ConnectionCategory.Accounting]: undefined,
  [ConnectionCategory.Crm]: undefined,
  [ConnectionCategory.Tax]: undefined,
})

const mockConnections = { current: [STRIPE_CONNECTION] as CustomerPaymentConnection[] }
const mockIsDefaultManual = { current: false }
const mockConnectionsLoading = { current: false }
const mockPaymentMethodsError = { current: false }
const mockMethodsComplete = { current: true }
const mockMethodsArgs: { current: Record<string, unknown> | null } = { current: null }
const mockPaymentMethods = {
  current: [] as Array<{ id: string; isDefault: boolean; paymentProviderCustomerId: string }>,
}
const mockPaymentMethodFieldsProps: { current: Record<string, unknown> | null } = { current: null }

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key, locale: 'en' }),
}))

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: mockOpen, close: mockClose }),
}))

jest.mock('~/components/drawers/useFocusTrap', () => ({
  focusFirstInput: jest.fn(),
}))

jest.mock('~/hooks/customer/useCustomerPaymentConnections', () => ({
  useCustomerPaymentConnections: () => ({
    connections: mockConnections.current,
    options: [],
    defaultConnection: mockConnections.current.find((connection) => connection.isDefault),
    isDefaultManual: mockIsDefaultManual.current,
    loading: mockConnectionsLoading.current,
  }),
}))

jest.mock('~/hooks/customer/useCustomerConnectionPaymentMethods', () => ({
  useCustomerConnectionPaymentMethods: (args: Record<string, unknown>) => {
    mockMethodsArgs.current = args

    return {
      data: mockPaymentMethods.current,
      loading: false,
      error: mockPaymentMethodsError.current,
      isComplete: mockMethodsComplete.current,
    }
  },
}))

jest.mock('../ConnectionPaymentMethodFields', () => ({
  ConnectionPaymentMethodFields: (props: Record<string, unknown>) => {
    mockPaymentMethodFieldsProps.current = props

    return <div data-test="payment-method-fields" />
  },
}))

type OpenedDrawer = {
  form: { submit: () => Promise<void> }
  children: ReactNode
}

const openDrawerFromSelector = async (
  props: Partial<React.ComponentProps<typeof ConnectionPaymentSettingsSelector>> = {},
) => {
  const user = userEvent.setup()
  const onChange = jest.fn()

  render(
    <ConnectionPaymentSettingsSelector
      viewType={ViewTypeEnum.WalletTopUp}
      customerId="customer-1"
      parentConnections={null}
      connection={undefined}
      paymentMethod={undefined}
      onChange={onChange}
      {...props}
    />,
  )

  await user.click(screen.getByTestId(CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID))

  const opened = mockOpen.mock.calls.at(-1)?.[0] as OpenedDrawer

  return { user, onChange, opened }
}

describe('ConnectionPaymentSettingsSelector', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockConnections.current = [STRIPE_CONNECTION]
    mockIsDefaultManual.current = false
    mockConnectionsLoading.current = false
    mockPaymentMethodsError.current = false
    mockMethodsComplete.current = true
    mockPaymentMethods.current = []
    mockPaymentMethodFieldsProps.current = null
  })

  it('THEN should include the supplied method summary in the connection selector', async () => {
    await openDrawerFromSelector({ paymentMethodSummary: 'Selected bank account' })
    expect(screen.getByTestId(CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID)).toHaveTextContent(
      '• Selected bank account',
    )
  })

  describe('GIVEN the details view asks for the drawer to open on landing', () => {
    describe('WHEN the selector mounts with autoOpen', () => {
      it('THEN should open the drawer once, seeded with the current values', () => {
        const { rerender } = render(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={{ code: 'stripe-connection' }}
            paymentMethod={undefined}
            onChange={jest.fn()}
            autoOpen
          />,
        )

        expect(mockOpen).toHaveBeenCalledTimes(1)

        rerender(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={{ code: 'stripe-connection' }}
            paymentMethod={undefined}
            onChange={jest.fn()}
            autoOpen
          />,
        )

        expect(mockOpen).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the selector mounts without autoOpen', () => {
      it('THEN should not open the drawer', () => {
        render(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={undefined}
            paymentMethod={undefined}
            onChange={jest.fn()}
          />,
        )

        expect(mockOpen).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the selector is mounted', () => {
    describe('WHEN it renders', () => {
      it('THEN should display the entry card without opening the drawer', () => {
        render(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={undefined}
            paymentMethod={undefined}
            onChange={jest.fn()}
          />,
        )

        expect(screen.getByTestId(CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID)).toBeInTheDocument()
        expect(mockOpen).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the card is clicked', () => {
      it('THEN should open the drawer seeded with the current values', async () => {
        const seededConnection = { code: 'stripe_eu' }
        const seededPaymentMethod = {
          paymentMethodId: 'pm_1',
          paymentMethodType: PaymentMethodTypeEnum.Provider,
        }

        const { onChange, opened } = await openDrawerFromSelector({
          connection: seededConnection,
          paymentMethod: seededPaymentMethod,
        })

        expect(mockOpen).toHaveBeenCalledTimes(1)

        await act(async () => {
          await opened.form.submit()
        })

        expect(onChange).toHaveBeenCalledWith({
          connection: seededConnection,
          paymentMethod: seededPaymentMethod,
        })
      })
    })
  })

  describe('GIVEN the drawer is open', () => {
    describe('WHEN the user saves an untouched choice', () => {
      it('THEN should commit the inherit-shaped seed and close', async () => {
        const { onChange, opened } = await openDrawerFromSelector({
          connection: { behavior: ConnectionBehaviorEnum.Inherit },
        })

        await act(async () => {
          await opened.form.submit()
        })

        expect(onChange).toHaveBeenCalledWith({
          connection: { behavior: ConnectionBehaviorEnum.Inherit },
          paymentMethod: undefined,
        })
        expect(mockClose).toHaveBeenCalled()
      })
    })

    describe('WHEN the customer has a default connection', () => {
      it('THEN should display the payment method sub-choice', async () => {
        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.getByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).toBeInTheDocument()
      })

      it('THEN should name the resolved connection on the option', async () => {
        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).toHaveTextContent(
          STRIPE_CONNECTION.code,
        )
      })
    })

    describe('WHEN the customer has no connection at all', () => {
      it('THEN should hide the payment method sub-choice', async () => {
        mockConnections.current = []

        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.queryByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the user picks the skip branch', () => {
      it('THEN should hide the payment method sub-choice and commit a manual payment method', async () => {
        const { user, onChange, opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        await user.click(
          screen
            .getByTestId(CONNECTION_FIELDS_SKIP_RADIO_TEST_ID)
            .querySelector('input') as HTMLInputElement,
        )

        expect(screen.queryByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).not.toBeInTheDocument()

        await act(async () => {
          await opened.form.submit()
        })

        expect(onChange).toHaveBeenCalledWith({
          connection: { behavior: ConnectionBehaviorEnum.Skip },
          paymentMethod: {
            paymentMethodId: null,
            paymentMethodType: PaymentMethodTypeEnum.Manual,
          },
        })
      })
    })

    describe('WHEN the user picks the specific branch without choosing a connection', () => {
      it('THEN should block the submit', async () => {
        const { user, onChange, opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        await user.click(
          screen
            .getByTestId(CONNECTION_FIELDS_SPECIFIC_RADIO_TEST_ID)
            .querySelector('input') as HTMLInputElement,
        )

        await act(async () => {
          await opened.form.submit()
        })

        expect(onChange).not.toHaveBeenCalled()
        expect(mockClose).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a stored choice', () => {
    describe('WHEN summarising it on the card', () => {
      it.each([
        [
          'the customer default',
          undefined,
          VIEW_TYPE_INHERIT_LABEL_KEYS[ViewTypeEnum.WalletTopUp].paymentSummary,
        ],
        [
          'a specific connection',
          { code: 'stripe_eu' },
          CONNECTION_SUMMARY_KEY_BY_BEHAVIOR[ConnectionBehavior.SPECIFIC],
        ],
        [
          'the skip branch',
          { behavior: ConnectionBehaviorEnum.Skip },
          CONNECTION_SUMMARY_KEY_BY_BEHAVIOR[ConnectionBehavior.SKIP],
        ],
      ])('THEN should show the %s summary', (_, connection, summaryKey) => {
        render(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={connection}
            paymentMethod={undefined}
            onChange={jest.fn()}
          />,
        )

        expect(screen.getByText(summaryKey)).toBeInTheDocument()
      })

      it.each([ViewTypeEnum.WalletTransactionTopUp, ViewTypeEnum.WalletRecurringTopUp])(
        'THEN should name the wallet in the inherit summary and option of a %s',
        async (viewType) => {
          const { opened } = await openDrawerFromSelector({ viewType })

          expect(
            screen.getByText(VIEW_TYPE_INHERIT_LABEL_KEYS[viewType].paymentSummary),
          ).toBeInTheDocument()

          render(<>{opened.children}</>)
          expect(
            screen.getByText(VIEW_TYPE_INHERIT_LABEL_KEYS[viewType].paymentOption),
          ).toBeInTheDocument()
        },
      )
    })
  })

  describe('GIVEN a wallet routed to manual payments before the flag existed', () => {
    const MANUAL_PAYMENT_METHOD = {
      paymentMethodId: undefined,
      paymentMethodType: PaymentMethodTypeEnum.Manual,
    }

    describe('WHEN the card renders', () => {
      it('THEN should summarise it as the skip branch instead of the customer default', () => {
        render(
          <ConnectionPaymentSettingsSelector
            viewType={ViewTypeEnum.WalletTopUp}
            customerId="customer-1"
            parentConnections={null}
            connection={undefined}
            paymentMethod={MANUAL_PAYMENT_METHOD}
            onChange={jest.fn()}
          />,
        )

        expect(
          screen.getByText(CONNECTION_SUMMARY_KEY_BY_BEHAVIOR[ConnectionBehavior.SKIP]),
        ).toBeInTheDocument()
      })
    })

    describe('WHEN the drawer opens', () => {
      it('THEN should preselect the skip branch rather than leaving no branch checked', async () => {
        const { onChange, opened } = await openDrawerFromSelector({
          paymentMethod: MANUAL_PAYMENT_METHOD,
        })

        render(<>{opened.children}</>)

        expect(screen.queryByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).not.toBeInTheDocument()

        await act(async () => {
          await opened.form.submit()
        })

        expect(onChange).toHaveBeenCalledWith(
          expect.objectContaining({ connection: { behavior: ConnectionBehaviorEnum.Skip } }),
        )
      })
    })
  })

  describe('GIVEN a customer with no default connection', () => {
    describe('WHEN the drawer content mounts', () => {
      it('THEN should flag the option instead of naming a connection', async () => {
        mockConnections.current = []

        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_NO_DEFAULT_CHIP_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a customer whose default routing is manual payments', () => {
    describe('WHEN the drawer content mounts', () => {
      it('THEN should say so on the option instead of naming a connection', async () => {
        mockConnections.current = []
        mockIsDefaultManual.current = true

        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_MANUAL_DEFAULT_CHIP_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_NO_DEFAULT_CHIP_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).not.toBeInTheDocument()
      })

      // Manual resolves to no connection, so there is no method to choose under it.
      it('THEN should not offer the payment method sub-choice', async () => {
        mockConnections.current = []
        mockIsDefaultManual.current = true

        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(screen.queryByTestId('payment-method-fields')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN an object that inherits from a parent before the customer', () => {
    beforeEach(() => {
      mockConnections.current = [STRIPE_CONNECTION, STRIPE_US_CONNECTION]
    })

    describe('WHEN the parent routes payments to a specific connection', () => {
      const parentConnections = buildParentConnections({ code: STRIPE_US_CONNECTION.code })

      it("THEN should name the parent's connection on the inherit option, not the customer default", async () => {
        const { opened } = await openDrawerFromSelector({ parentConnections })

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).toHaveTextContent(
          STRIPE_US_CONNECTION.code,
        )
        expect(screen.getByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).not.toHaveTextContent(
          STRIPE_CONNECTION.code,
        )
      })

      it("THEN should list the payment methods of the parent's connection", async () => {
        const { opened } = await openDrawerFromSelector({ parentConnections })

        render(<>{opened.children}</>)

        expect(mockMethodsArgs.current).toEqual({
          customerId: 'customer-1',
          connectionId: STRIPE_US_CONNECTION.id,
        })
        expect(screen.getByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the parent skips payments', () => {
      const parentConnections = buildParentConnections({ behavior: ConnectionBehaviorEnum.Skip })

      it('THEN should show manual payments on the inherit option', async () => {
        const { opened } = await openDrawerFromSelector({ parentConnections })

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_MANUAL_DEFAULT_CHIP_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).not.toBeInTheDocument()
      })

      it('THEN should not offer the payment method sub-choice', async () => {
        const { opened } = await openDrawerFromSelector({ parentConnections })

        render(<>{opened.children}</>)

        expect(screen.queryByTestId(PAYMENT_METHOD_FIELDS_TEST_ID)).not.toBeInTheDocument()
        expect(mockMethodsArgs.current).toEqual({
          customerId: 'customer-1',
          connectionId: undefined,
        })
      })
    })

    describe('WHEN the parent inherits too', () => {
      it('THEN should fall back to the customer default', async () => {
        const { opened } = await openDrawerFromSelector({
          parentConnections: buildParentConnections(undefined),
        })

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).toHaveTextContent(
          STRIPE_CONNECTION.code,
        )
        expect(mockMethodsArgs.current).toEqual({
          customerId: 'customer-1',
          connectionId: STRIPE_CONNECTION.id,
        })
      })
    })

    describe('WHEN the customer default is manual but the parent picked a connection', () => {
      it("THEN should name the parent's connection instead of manual payments", async () => {
        mockIsDefaultManual.current = true

        const { opened } = await openDrawerFromSelector({
          parentConnections: buildParentConnections({ code: STRIPE_US_CONNECTION.code }),
        })

        render(<>{opened.children}</>)

        expect(screen.getByTestId(CONNECTION_DEFAULT_CHIP_TEST_ID)).toHaveTextContent(
          STRIPE_US_CONNECTION.code,
        )
        expect(screen.queryByTestId(CONNECTION_MANUAL_DEFAULT_CHIP_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN payment methods spread across several connections', () => {
    describe('WHEN a connection resolves', () => {
      // A customer-wide page cannot answer for a connection: it is capped, so a method past the cap
      // would read as belonging to no connection at all.
      it('THEN should ask for that connection rather than filter a customer-wide list', async () => {
        const { opened } = await openDrawerFromSelector()

        render(<>{opened.children}</>)

        expect(mockMethodsArgs.current).toEqual({
          customerId: 'customer-1',
          connectionId: STRIPE_CONNECTION.id,
        })
      })
    })
  })

  describe('GIVEN a stored method belonging to another connection', () => {
    describe('WHEN the drawer content mounts', () => {
      // The customer default can change after the wallet was saved, leaving a method the resolved
      // connection cannot honour.
      it('THEN should drop it rather than submit it', async () => {
        mockPaymentMethods.current = [
          { id: 'pm-own', isDefault: true, paymentProviderCustomerId: STRIPE_CONNECTION.id },
        ]

        const { opened } = await openDrawerFromSelector({
          paymentMethod: {
            paymentMethodId: 'pm-other',
            paymentMethodType: PaymentMethodTypeEnum.Provider,
          },
        })

        render(<>{opened.children}</>)

        await waitFor(() =>
          expect(mockPaymentMethodFieldsProps.current?.value).toEqual({
            paymentMethodId: null,
            paymentMethodType: PaymentMethodTypeEnum.Provider,
          }),
        )
      })
    })
  })

  describe('GIVEN a stored method and an answer not in yet', () => {
    const storedMethod = {
      paymentMethodId: 'pm-own',
      paymentMethodType: PaymentMethodTypeEnum.Provider,
    }

    // Skipping the methods query reports loading: false, so an unguarded check reads the stored
    // method as foreign and drops a perfectly valid choice.
    it.each([
      ['the connections are still resolving', () => (mockConnectionsLoading.current = true)],
      ['the methods query failed', () => (mockPaymentMethodsError.current = true)],
    ])('WHEN %s THEN should keep the stored method', async (_, arrange) => {
      arrange()

      const { opened } = await openDrawerFromSelector({ paymentMethod: storedMethod })

      render(<>{opened.children}</>)

      await waitFor(() => expect(mockPaymentMethodFieldsProps.current?.value).toEqual(storedMethod))
    })
  })
})
