import {
  BillingCheckout,
  clearBillingReturnIntent,
  storeBillingReturnIntent,
  takeBillingReturnIntent,
} from '../billingReturnIntent'

const KEY = 'billingReturnIntent'
const DAY_MS = 24 * 60 * 60 * 1000

const payInvoice: BillingCheckout = {
  kind: 'payInvoice',
  organizationId: 'organization-1',
  invoiceId: 'invoice-1',
}

const storageError = (): never => {
  throw new DOMException('The operation is insecure.', 'SecurityError')
}

describe('billingReturnIntent', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN a checkout was stored', () => {
    describe('WHEN the return route takes it', () => {
      it('THEN should return it once, with the time it left', () => {
        jest.spyOn(Date, 'now').mockReturnValue(1_000)
        storeBillingReturnIntent(payInvoice)

        expect(takeBillingReturnIntent()).toEqual({ ...payInvoice, leftAt: 1_000 })
        expect(takeBillingReturnIntent()).toBeNull()
      })
    })

    describe('WHEN it is taken 24 hours later', () => {
      it('THEN should return null', () => {
        const now = jest.spyOn(Date, 'now').mockReturnValue(1_000)

        storeBillingReturnIntent(payInvoice)
        now.mockReturnValue(1_000 + DAY_MS)

        expect(takeBillingReturnIntent()).toBeNull()
      })
    })

    describe('WHEN it is cleared before the return', () => {
      it('THEN should return null', () => {
        storeBillingReturnIntent(payInvoice)
        clearBillingReturnIntent()

        expect(takeBillingReturnIntent()).toBeNull()
      })
    })
  })

  describe('GIVEN the stored entry is not a valid intent', () => {
    describe.each([
      ['not JSON', '{'],
      ['an unknown kind', JSON.stringify({ kind: 'topUp', organizationId: 'o', leftAt: 1 })],
      ['no time it left', JSON.stringify(payInvoice)],
    ])('WHEN it is %s', (_, stored) => {
      it('THEN should return null and drop it', () => {
        sessionStorage.setItem(KEY, stored)

        expect(takeBillingReturnIntent()).toBeNull()
        expect(sessionStorage.getItem(KEY)).toBeNull()
      })
    })
  })

  describe('GIVEN the session storage is unavailable', () => {
    describe('WHEN storing or clearing an intent', () => {
      it('THEN should not throw', () => {
        jest.spyOn(Storage.prototype, 'setItem').mockImplementation(storageError)
        jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(storageError)

        expect(() => storeBillingReturnIntent(payInvoice)).not.toThrow()
        expect(() => clearBillingReturnIntent()).not.toThrow()
      })
    })

    describe('WHEN taking the intent', () => {
      it('THEN should return null without throwing', () => {
        jest.spyOn(Storage.prototype, 'getItem').mockImplementation(storageError)

        expect(takeBillingReturnIntent()).toBeNull()
      })
    })
  })
})
