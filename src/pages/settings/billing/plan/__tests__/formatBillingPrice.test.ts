import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { BillingGraduatedRange, BillingPlanProduct } from '../../common/types'
import {
  formatBillingInterval,
  formatBillingPrice,
  formatBillingPriceAmount,
} from '../formatBillingPrice'

const MONTHLY: BillingPlanProduct['billingInterval'] = { unit: 'month', count: 1 }

const graduated = (
  graduatedRanges: BillingGraduatedRange[],
  overrides: Partial<Pick<BillingPlanProduct, 'unit' | 'billingInterval'>> = {},
): Pick<BillingPlanProduct, 'price' | 'unit' | 'billingInterval'> => ({
  price: { rateModel: 'graduated', currency: CurrencyEnum.Usd, graduatedRanges },
  unit: 'event',
  billingInterval: MONTHLY,
  ...overrides,
})

// The real English copy, so each expectation reads as the page shows it.
let translate: TranslateFunc

beforeAll(async () => {
  const translations = await getTranslations(LocaleEnum.en)

  translate = (key, data, plural) =>
    translateKey({ translations, locale: LocaleEnum.en, appEnv: undefined }, key, data, plural)
})

describe('formatBillingPrice', () => {
  describe('formatBillingPriceAmount', () => {
    it.each([
      ['0', CurrencyEnum.Usd, '$0'],
      ['12', CurrencyEnum.Usd, '$12'],
      ['2.0', CurrencyEnum.Usd, '$2'],
      ['0.005', CurrencyEnum.Usd, '$0.005'],
      ['1000.5', CurrencyEnum.Usd, '$1,000.50'],
      ['0.123456', CurrencyEnum.Usd, '$0.123456'],
      ['1.5', CurrencyEnum.Kwd, 'KWD 1.500'],
    ])('GIVEN %s %s THEN should read %s, without rounding', (amount, currency, expected) => {
      expect(formatBillingPriceAmount(amount, currency).replace(/\u00a0/g, ' ')).toBe(expected)
    })
  })

  describe('GIVEN no price', () => {
    it('THEN should answer an empty text', () => {
      expect(
        formatBillingPrice({ price: null, unit: 'event', billingInterval: null }, translate),
      ).toBe('')
    })
  })

  describe('GIVEN a standard price', () => {
    it('THEN should show the amount', () => {
      expect(
        formatBillingPrice(
          {
            price: { rateModel: 'standard', currency: CurrencyEnum.Usd, amount: '0' },
            unit: 'unit',
            billingInterval: MONTHLY,
          },
          translate,
        ),
      ).toBe('$0')
    })
  })

  describe('GIVEN a percentage price', () => {
    it('THEN should show the rate as sent', () => {
      expect(
        formatBillingPrice(
          {
            price: { rateModel: 'percentage', currency: CurrencyEnum.Usd, rate: '0.7' },
            unit: 'usd',
            billingInterval: MONTHLY,
          },
          translate,
        ),
      ).toBe('0.7% of your billing volume')
    })
  })

  describe('GIVEN a graduated price', () => {
    it('WHEN the first tier is free THEN should read it as a free allowance per interval', () => {
      expect(
        formatBillingPrice(
          graduated([
            { toValue: '5000000', perUnitAmount: '0', flatAmount: '0' },
            { toValue: null, perUnitAmount: '0.005', flatAmount: '0' },
          ]),
          translate,
        ),
      ).toBe('5M events for free per month. Then $0.005/event')
    })

    it('WHEN the interval spans several units THEN should count them in the allowance', () => {
      expect(
        formatBillingPrice(
          graduated(
            [
              { toValue: '1500', perUnitAmount: '0', flatAmount: '0' },
              { toValue: null, perUnitAmount: '0.01', flatAmount: '0' },
            ],
            { billingInterval: { unit: 'month', count: 3 } },
          ),
          translate,
        ),
      ).toBe('1.5K events for free per 3 months. Then $0.01/event')
    })

    it('WHEN the product has no interval THEN should not name one', () => {
      expect(
        formatBillingPrice(
          graduated([{ toValue: '1000', perUnitAmount: '0', flatAmount: '0' }], {
            billingInterval: null,
          }),
          translate,
        ),
      ).toBe('1K events for free')
    })

    it('WHEN tiers are paid, bounded and carry a flat amount THEN should read each in order', () => {
      expect(
        formatBillingPrice(
          graduated([
            { toValue: '1000', perUnitAmount: '0.02', flatAmount: '0' },
            { toValue: '1234567', perUnitAmount: '0.01', flatAmount: '10' },
            { toValue: null, perUnitAmount: '0.005', flatAmount: '0' },
          ]),
          translate,
        ),
      ).toBe(
        '$0.02/event up to 1K events. Then $0.01/event up to 1.234567M events + $10. Then $0.005/event',
      )
    })

    it('WHEN the product has no unit THEN should use the generic noun', () => {
      expect(
        formatBillingPrice(
          graduated(
            [
              { toValue: '100', perUnitAmount: '0', flatAmount: '0' },
              { toValue: null, perUnitAmount: '1', flatAmount: '0' },
            ],
            { unit: null },
          ),
          translate,
        ),
      ).toBe('100 units for free per month. Then $1/unit')
    })
  })
})

describe('formatBillingInterval', () => {
  it.each([
    [{ unit: 'month', count: 1 }, 'Monthly'],
    [{ unit: 'year', count: 1 }, 'Yearly'],
    [{ unit: 'week', count: 1 }, 'Weekly'],
    [{ unit: 'day', count: 1 }, 'Daily'],
    [{ unit: 'month', count: 3 }, 'Every 3 months'],
    [{ unit: 'day', count: 14 }, 'Every 14 days'],
    [null, ''],
  ] satisfies Array<[BillingPlanProduct['billingInterval'], string]>)(
    'GIVEN %j THEN should read %s',
    (billingInterval, expected) => {
      expect(formatBillingInterval(billingInterval, translate)).toBe(expected)
    },
  )
})
