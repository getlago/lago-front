import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeTimeoutError } from '~/core/selfServe/client'
import { BillingReturnState } from '~/core/utils/billingReturnIntent'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingPaymentMethod } from '../../common/types'
import {
  BILLING_RETURN_POLL_ATTEMPTS,
  BILLING_RETURN_POLL_INTERVAL_MS,
} from '../../common/useBillingReturnPoll'
import {
  BILLING_CARD_BEING_ADDED_TEST_ID,
  BILLING_CARD_STILL_CONFIRMING_TEST_ID,
  BILLING_PAYMENT_METHOD_DEFAULT_BADGE_TEST_ID,
  BILLING_PAYMENT_METHOD_ROW_TEST_ID,
  BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID,
  BILLING_PAYMENT_METHODS_BLOCK_TEST_ID,
  BILLING_PAYMENT_METHODS_EMPTY_STATE_TEST_ID,
  SettingsPaymentMethodsBlock,
} from '../SettingsPaymentMethodsBlock'

const mockGetBillingPaymentMethods = jest.fn()
const mockCreateBillingPaymentMethodCheckoutUrl = jest.fn()
const mockOpenStripeCheckout = jest.fn()
const mockAddToast = jest.fn()
const mockNavigate = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }
const mockLocation: { pathname: string; strippedPathname: string; state: BillingReturnState } = {
  pathname: '/',
  strippedPathname: '/',
  state: null,
}

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useLocation: () => mockLocation,
  useNavigate: () => mockNavigate,
}))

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

jest.mock('../../common/openStripeCheckout', () => ({
  openStripeCheckout: (...args: unknown[]) => mockOpenStripeCheckout(...args),
}))

const cardWithoutDetails = (lagoId: string, isDefault: boolean): BillingPaymentMethod => ({
  lago_id: lagoId,
  is_default: isDefault,
  type: null,
  brand: null,
  last4: null,
  expiration_month: null,
  expiration_year: null,
})

const PAYMENT_METHODS: BillingPaymentMethod[] = [
  cardWithoutDetails('default-card-id', true),
  cardWithoutDetails('other-card-id', false),
]

const CHECKOUT_URL = 'https://checkout.stripe.com/c/pay/cs_test_setup'

const paymentMethodRows = async (): Promise<HTMLElement[]> =>
  screen.findAllByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)

const OLD_CARD = cardWithoutDetails('old-card-id', true)
const NEW_CARDS: BillingPaymentMethod[] = [
  cardWithoutDetails('new-card-id', true),
  cardWithoutDetails('old-card-id', false),
]

const advancePoll = async (attempts: number): Promise<void> => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(BILLING_RETURN_POLL_INTERVAL_MS * attempts)
  })
}

describe('SettingsPaymentMethodsBlock', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
    mockLocation.state = null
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

  describe('GIVEN payment methods with card details', () => {
    it('THEN should show the brand, last 4 and expiry of each card, and the Default badge on the default one', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([
        {
          lago_id: 'default-card-id',
          is_default: true,
          type: 'card',
          brand: 'visa',
          last4: '4242',
          expiration_month: '04',
          expiration_year: '2027',
        },
        {
          lago_id: 'other-card-id',
          is_default: false,
          type: 'card',
          brand: 'american_express',
          last4: '0005',
          expiration_month: '11',
          expiration_year: '2028',
        },
      ] satisfies BillingPaymentMethod[])

      render(<SettingsPaymentMethodsBlock />)

      const [defaultCard, otherCard] = await paymentMethodRows()

      expect(defaultCard).toHaveTextContent(/^Card - Visa •••• 4242Exp 04\/2027Default$/)
      expect(otherCard).toHaveTextContent(/^Card - American Express •••• 0005Exp 11\/2028$/)
    })
  })

  describe('GIVEN payment methods missing some card details', () => {
    it('THEN should show what is known and fall back to Card without a type', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([
        {
          lago_id: 'sepa-id',
          is_default: true,
          type: 'sepa_debit',
          brand: null,
          last4: null,
          expiration_month: null,
          expiration_year: null,
        },
        {
          lago_id: 'no-expiry-year-id',
          is_default: false,
          type: 'card',
          brand: 'mastercard',
          last4: '4444',
          expiration_month: '04',
          expiration_year: null,
        },
        cardWithoutDetails('older-id', false),
      ] satisfies BillingPaymentMethod[])

      render(<SettingsPaymentMethodsBlock />)

      const [sepa, noExpiryYear, older] = await paymentMethodRows()

      expect(sepa).toHaveTextContent(/^Sepa DebitDefault$/)
      expect(noExpiryYear).toHaveTextContent(/^Card - Mastercard •••• 4444$/)
      expect(older).toHaveTextContent(/^Card$/)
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

  describe('GIVEN the cards are still loading', () => {
    it('WHEN clicking Add a payment method THEN should read the cards again for the intent', async () => {
      mockGetBillingPaymentMethods
        .mockReturnValueOnce(new Promise(() => undefined))
        .mockResolvedValueOnce([OLD_CARD])
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)

      render(<SettingsPaymentMethodsBlock />)
      await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL, {
          kind: 'addCard',
          organizationId: 'production-id',
          paymentMethodIds: ['old-card-id'],
        }),
      )
    })
  })

  describe('GIVEN the cards failed to load', () => {
    beforeEach(() => {
      mockGetBillingPaymentMethods.mockRejectedValueOnce(
        new SelfServeTimeoutError('billing-accounts', null),
      )
      mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)
    })

    it('THEN should still let the user add a card, reading the cards again for the intent', async () => {
      mockGetBillingPaymentMethods.mockResolvedValueOnce([OLD_CARD])

      render(<SettingsPaymentMethodsBlock />)
      await screen.findByTestId(BILLING_BLOCK_ERROR_TEST_ID)

      await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL, {
          kind: 'addCard',
          organizationId: 'production-id',
          paymentMethodIds: ['old-card-id'],
        }),
      )
    })

    it('WHEN the cards still cannot be read THEN should show an error toast and not open Stripe Checkout', async () => {
      mockGetBillingPaymentMethods.mockRejectedValueOnce(
        new SelfServeTimeoutError('billing-accounts', null),
      )

      render(<SettingsPaymentMethodsBlock />)
      await screen.findByTestId(BILLING_BLOCK_ERROR_TEST_ID)

      await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

      await waitFor(() =>
        expect(mockAddToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_1796405859947dbe2udb8rkg',
        }),
      )
      expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
      expect(mockCreateBillingPaymentMethodCheckoutUrl).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN Add a payment method is clicked', () => {
    beforeEach(() => {
      mockGetBillingPaymentMethods.mockResolvedValue(PAYMENT_METHODS)
    })

    describe('WHEN billing-accounts answers a checkout link', () => {
      it('THEN should store the listed cards in the intent, send the browser to Stripe Checkout and keep the button loading', async () => {
        mockCreateBillingPaymentMethodCheckoutUrl.mockResolvedValue(CHECKOUT_URL)

        render(<SettingsPaymentMethodsBlock />)
        await paymentMethodRows()

        await userEvent.click(screen.getByTestId(BILLING_PAYMENT_METHODS_ADD_BUTTON_TEST_ID))

        await waitFor(() =>
          expect(mockOpenStripeCheckout).toHaveBeenCalledWith(CHECKOUT_URL, {
            kind: 'addCard',
            organizationId: 'production-id',
            paymentMethodIds: ['default-card-id', 'other-card-id'],
          }),
        )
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
        expect(mockOpenStripeCheckout).not.toHaveBeenCalled()
        expect(await paymentMethodRows()).toHaveLength(2)
      })
    })
  })

  describe('GIVEN the page opens back from Add card', () => {
    beforeEach(() => {
      jest.useFakeTimers()
      mockLocation.state = {
        billingReturn: {
          kind: 'addCard',
          organizationId: 'production-id',
          paymentMethodIds: ['old-card-id'],
          leftAt: 0,
        },
      }
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('THEN should show the card being added, then the new card with the Default badge', async () => {
      mockGetBillingPaymentMethods.mockResolvedValueOnce([OLD_CARD]).mockResolvedValue(NEW_CARDS)

      render(<SettingsPaymentMethodsBlock />)

      expect(screen.getByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).toBeInTheDocument()
      expect(await paymentMethodRows()).toHaveLength(1)

      await advancePoll(1)

      await waitFor(() =>
        expect(screen.getAllByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)).toHaveLength(2),
      )
      expect(screen.getAllByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)[0]).toHaveTextContent(
        /^CardDefault$/,
      )
      expect(screen.queryByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_CARD_STILL_CONFIRMING_TEST_ID)).not.toBeInTheDocument()
    })

    it('THEN should drop the return from the history entry, so Back does not poll again', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([OLD_CARD])

      render(<SettingsPaymentMethodsBlock />)
      await paymentMethodRows()

      expect(mockNavigate).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/' }), {
        replace: true,
        state: null,
      })
      expect(screen.getByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).toBeInTheDocument()
    })

    it('THEN should read the cards again once the new card arrives', async () => {
      mockGetBillingPaymentMethods
        .mockResolvedValueOnce([OLD_CARD])
        .mockResolvedValueOnce([OLD_CARD])
        .mockResolvedValue(NEW_CARDS)

      render(<SettingsPaymentMethodsBlock />)
      await paymentMethodRows()
      await advancePoll(2)

      await waitFor(() => expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(4))
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)
      expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(4)
    })

    it('WHEN the card has not arrived after 30 seconds THEN should say it is still being confirmed', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([OLD_CARD])

      render(<SettingsPaymentMethodsBlock />)
      await paymentMethodRows()
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(await screen.findByTestId(BILLING_CARD_STILL_CONFIRMING_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).not.toBeInTheDocument()
      expect(await paymentMethodRows()).toHaveLength(1)
    })

    describe('WHEN a read fails during the poll', () => {
      it('THEN should keep polling until the card arrives', async () => {
        mockGetBillingPaymentMethods
          .mockResolvedValueOnce([OLD_CARD])
          .mockRejectedValueOnce(new SelfServeTimeoutError('billing-accounts', null))
          .mockResolvedValue(NEW_CARDS)

        render(<SettingsPaymentMethodsBlock />)
        await paymentMethodRows()
        await advancePoll(2)

        await waitFor(() =>
          expect(screen.getAllByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)).toHaveLength(2),
        )
        expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
      })

      it('THEN should leave the block on its error state with a retry when the budget ends on a failure', async () => {
        mockGetBillingPaymentMethods
          .mockResolvedValueOnce([OLD_CARD])
          .mockRejectedValue(new SelfServeTimeoutError('billing-accounts', null))

        render(<SettingsPaymentMethodsBlock />)
        await paymentMethodRows()
        await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

        expect(await screen.findByTestId(BILLING_BLOCK_ERROR_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID)).toBeInTheDocument()
        expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(BILLING_RETURN_POLL_ATTEMPTS + 2)
      })
    })

    it('WHEN another organization is open THEN should ignore the return and start no poll', async () => {
      mockLocation.state = {
        billingReturn: {
          kind: 'addCard',
          organizationId: 'other-organization-id',
          paymentMethodIds: ['old-card-id'],
          leftAt: 0,
        },
      }
      mockGetBillingPaymentMethods.mockResolvedValue(NEW_CARDS)

      render(<SettingsPaymentMethodsBlock />)
      await paymentMethodRows()
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(screen.queryByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).not.toBeInTheDocument()
      expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(1)
    })

    it('WHEN the page is left THEN should stop the poll', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([OLD_CARD])

      const { unmount } = render(<SettingsPaymentMethodsBlock />)

      await paymentMethodRows()
      unmount()
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN the page opens without an intent', () => {
    beforeEach(() => {
      jest.useFakeTimers()
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('THEN should show no card being added and start no poll', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue([OLD_CARD])

      render(<SettingsPaymentMethodsBlock />)
      await paymentMethodRows()
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(screen.queryByTestId(BILLING_CARD_BEING_ADDED_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_CARD_STILL_CONFIRMING_TEST_ID)).not.toBeInTheDocument()
      expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(1)
    })
  })
})
