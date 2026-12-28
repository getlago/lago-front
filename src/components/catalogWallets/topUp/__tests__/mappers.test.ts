import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import { CurrencyEnum } from '~/generated/graphql'

import { mapFromTopUpFormToInput } from '../mappers'
import { TOP_UP_FORM_DEFAULTS, TopUpFormValues } from '../validationSchema'

const WALLET_ID = 'contract-wallet-1'
const GENERATED_EXTERNAL_ID = 'generated-external-id'

const buildValues = (overrides: Partial<TopUpFormValues> = {}): TopUpFormValues => ({
  ...TOP_UP_FORM_DEFAULTS,
  creditAmount: '10',
  ...overrides,
})

const map = (
  overrides: Partial<TopUpFormValues> = {},
): ReturnType<typeof mapFromTopUpFormToInput> =>
  mapFromTopUpFormToInput(buildValues(overrides), {
    walletId: WALLET_ID,
    currency: CurrencyEnum.Usd,
    generatedExternalId: GENERATED_EXTERNAL_ID,
  })

describe('mapFromTopUpFormToInput', () => {
  describe('GIVEN default values with a credit amount', () => {
    it('THEN should send the minimal input', () => {
      expect(map()).toEqual({
        contractWalletId: WALLET_ID,
        externalId: GENERATED_EXTERNAL_ID,
        creditAmount: '10',
        purchaseAmountCents: 0,
        priority: WALLET_PRIORITY_MAX,
      })
    })
  })

  describe('GIVEN a purchase amount', () => {
    it.each([
      { purchaseAmount: '', expected: 0 },
      { purchaseAmount: undefined, expected: 0 },
      { purchaseAmount: '10.5', expected: 1050 },
      { purchaseAmount: 20, expected: 2000 },
    ])('THEN should send $expected cents for $purchaseAmount', ({ purchaseAmount, expected }) => {
      expect(map({ purchaseAmount }).purchaseAmountCents).toBe(expected)
    })
  })

  describe('GIVEN a credit amount ending with a decimal point', () => {
    it('THEN should drop the point the backend refuses', () => {
      expect(map({ creditAmount: '5.' }).creditAmount).toBe('5')
    })
  })

  describe('GIVEN a numeric credit amount', () => {
    it('THEN should send it as a string', () => {
      expect(map({ creditAmount: 12.5 }).creditAmount).toBe('12.5')
    })
  })

  describe('GIVEN an external id', () => {
    it.each([
      { label: 'typed', externalId: '  my-id  ', expected: 'my-id' },
      { label: 'empty', externalId: '', expected: GENERATED_EXTERNAL_ID },
      { label: 'whitespace only', externalId: '   ', expected: GENERATED_EXTERNAL_ID },
    ])('WHEN it is $label THEN should send $expected', ({ externalId, expected }) => {
      expect(map({ externalId }).externalId).toBe(expected)
    })
  })

  describe('GIVEN a priority', () => {
    it.each([
      { priority: '', expected: WALLET_PRIORITY_MAX },
      { priority: '3', expected: 3 },
    ])('THEN should send $expected for "$priority"', ({ priority, expected }) => {
      expect(map({ priority }).priority).toBe(expected)
    })
  })

  describe('GIVEN the ignore top-up limits flag', () => {
    it('THEN should send it when true', () => {
      expect(map({ ignoreTopUpLimits: true })).toEqual(
        expect.objectContaining({ ignoreTopUpLimits: true }),
      )
    })

    it('THEN should omit it when false', () => {
      expect(map({ ignoreTopUpLimits: false })).not.toHaveProperty('ignoreTopUpLimits')
    })
  })

  describe('GIVEN the invoice requires successful payment flag', () => {
    it('THEN should send it when true on a paid top-up', () => {
      expect(map({ invoiceRequiresSuccessfulPayment: true, purchaseAmount: '5' })).toEqual(
        expect.objectContaining({ invoiceRequiresSuccessfulPayment: true }),
      )
    })

    it.each([
      {
        label: 'true on a free top-up',
        invoiceRequiresSuccessfulPayment: true,
        purchaseAmount: '0',
      },
      {
        label: 'true without purchase amount',
        invoiceRequiresSuccessfulPayment: true,
        purchaseAmount: '',
      },
      {
        label: 'false on a paid top-up',
        invoiceRequiresSuccessfulPayment: false,
        purchaseAmount: '5',
      },
    ])(
      'THEN should omit it when $label',
      ({ invoiceRequiresSuccessfulPayment, purchaseAmount }) => {
        expect(map({ invoiceRequiresSuccessfulPayment, purchaseAmount })).not.toHaveProperty(
          'invoiceRequiresSuccessfulPayment',
        )
      },
    )
  })

  describe('GIVEN metadata', () => {
    it('THEN should omit it when empty', () => {
      expect(map({ metadata: [] })).not.toHaveProperty('metadata')
    })

    it('THEN should send only key and value when present', () => {
      const metadata = [{ key: 'source', value: 'manual', id: 'row-1' }]

      expect(map({ metadata }).metadata).toEqual([{ key: 'source', value: 'manual' }])
    })
  })
})
