import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeTimeoutError } from '~/core/selfServe/client'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingPaymentMethod } from '../../common/types'
import {
  BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID,
  BILLING_PAYMENT_METHOD_ROW_TEST_ID,
  BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID,
  BILLING_PAYMENT_METHODS_BLOCK_TEST_ID,
  BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID,
  SettingsPaymentMethodsBlock,
} from '../SettingsPaymentMethodsBlock'

const mockGetBillingPaymentMethods = jest.fn()
const mockCreateBillingPaymentMethodCheckoutUrl = jest.fn()
const mockAddToast = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingPaymentMethods: (...args: unknown[]) => mockGetBillingPaymentMethods(...args),
  createBillingPaymentMethodCheckoutUrl: (...args: unknown[]) =>
    mockCreateBillingPaymentMethodCheckoutUrl(...args),
}))

const PAYMENT_METHODS: BillingPaymentMethod[] = [
  { lagoId: 'default-card-id', isDefault: true },
  { lagoId: 'other-card-id', isDefault: false },
]

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_setup'

// jsdom locks `window.location`; its methods can only be stubbed on the implementation object.
const getLocationImpl = (): Location => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  ) as symbol

  return (window.location as unknown as Record<symbol, Location>)[implSymbol]
}

const paymentMethodRows = async (): Promise<HTMLElement[]> =>
  screen.findAllByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)

describe('SettingsPaymentMethodsBlock', () => {
  let mockAssign: jest.SpyInstance

  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
    mockAssign = jest.spyOn(getLocationImpl(), 'assign').mockImplementation(() => undefined)
  })

  afterEach(() => {
    mockAssign.mockRestore()
  })

  describe('GIVEN cards on the billing account', () => {
    beforeEach(() => {
      mockGetBillingPaymentMethods.mockResolvedValue(PAYMENT_METHODS)
    })

    it('THEN should list each card with the Default badge on the default one only', async () => {
      render(<SettingsPaymentMethodsBlock />)

      const [defaultCard, otherCard] = await paymentMethodRows()

      expect(mockGetBillingPaymentMethods).toHaveBeenCalledWith('production-id')
      expect(defaultCard).toHaveTextContent(/^CardDefault$/)
      expect(
        within(defaultCard).getByTestId(BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID),
      ).toBeInTheDocument()
      expect(otherCard).toHaveTextContent(/^Card$/)
      expect(
        within(otherCard).queryByTestId(BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID),
      ).not.toBeInTheDocument()
    })

    it('THEN should show no Status column and no row action', async () => {
      render(<SettingsPaymentMethodsBlock />)

      await paymentMethodRows()

      const block = screen.getByTestId(BILLING_PAYMENT_METHODS_BLOCK_TEST_ID)

      expect(block).not.toHaveTextContent('Status')
      expect(block.querySelector('[data-id="actionColumn"]')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no card yet', () => {
    it('THEN should show the empty state, not an error', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([])

      render(<SettingsPaymentMethodsBlock />)

      expect(
        await screen.findByTestId(BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID),
      ).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the cards fail to load', () => {
    it('THEN should show the block error, and the cards after a retry', async () => {
      mockGetBillingPaymentMethods
        .mockRejectedValueOnce(new SelfServeTimeoutError('billing-accounts', null))
        .mockResolvedValueOnce(PAYMENT_METHODS)

      render(<SettingsPaymentMethodsBlock />)

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      expect(await paymentMethodRows()).toHaveLength(2)
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN Add a payment method is clicked', () => {
    beforeEach(() => {
      mockGetBillingPaymentMethods.mockResolvedValue(PAYMENT_METHODS)
    })

    describe('WHEN billing-accounts answers a checkout link', () => {
      it('THEN should send the browser to Stripe Checkout and keep the button loading', async () => {
        mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)

        render(<SettingsPaymentMethodsBlock />)
        await paymentMethodRows()

        await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

        await waitFor(() => expect(mockAssign).toHaveBeenCalledWith(CHECKOUT_URL))
        expect(mockCreateBillingPaymentMethodCheckoutUrl).toHaveBeenCalledWith('production-id')
        expect(mockAddToast).not.toHaveBeenCalled()
        expect(
          within(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID)).getByTestId(
            'processing/medium',
          ),
        ).toBeInTheDocument()
      })
    })

    describe('WHEN billing-accounts refuses or times out', () => {
      it.each([
        ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
        ['a third-party error', new Error('third_party_error')],
      ])('THEN should show an error toast and stay on the page after %s', async (_, error) => {
        mockCreateBillingPaymentMethodCheckoutUrl.mockRejectedValue(error)

        render(<SettingsPaymentMethodsBlock />)
        await paymentMethodRows()

        await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

        await waitFor(() =>
          expect(mockAddToast).toHaveBeenCalledWith({
            severity: 'danger',
            translateKey: 'text_1796405859947dbe2udb8rkg',
          }),
        )
        expect(mockAssign).not.toHaveBeenCalled()
        expect(await paymentMethodRows()).toHaveLength(2)
      })
    })
  })
})
