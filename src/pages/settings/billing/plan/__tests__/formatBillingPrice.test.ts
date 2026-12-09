import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { formatBillingInterval, formatBillingPrice } from '../formatBillingPrice'

let translate: TranslateFunc

beforeAll(async () => {
  const translations = await getTranslations(LocaleEnum.en)

  translate = (key, data, plural) =>
    translateKey({ translations, locale: LocaleEnum.en, appEnv: undefined }, key, data, plural)
})

describe('formatBillingPrice', () => {
  describe('GIVEN graduated ranges with flat fees', () => {
    it('THEN should show each tier flat fee and not call a paid tier free', () => {
      const price = formatBillingPrice(
        {
          unit: 'event',
          price: {
            rate_model: 'graduated',
            currency: CurrencyEnum.Usd,
            graduated_ranges: [
              { to_value: '1000', per_unit_amount: '0', flat_amount: '49' },
              { to_value: null, per_unit_amount: '0.01', flat_amount: '10' },
            ],
          },
        },
        translate,
      )

      expect(price).toBe(
        '$0/event + $49 flat fee up to 1k. Then $0.01/event + $10 flat fee above 1k',
      )
    })
  })

  describe('GIVEN graduated ranges with a free first tier', () => {
    it('THEN should show where each paid tier starts and ends', () => {
      const price = formatBillingPrice(
        {
          unit: 'event',
          price: {
            rate_model: 'graduated',
            currency: CurrencyEnum.Usd,
            graduated_ranges: [
              { to_value: '10000', per_unit_amount: '0', flat_amount: '0' },
              { to_value: '1000000', per_unit_amount: '0.005', flat_amount: '0' },
              { to_value: null, per_unit_amount: '0.001', flat_amount: '0' },
            ],
          },
        },
        translate,
      )

      expect(price).toBe(
        '10k events for free. Then $0.005/event from 10k to 1M. Then $0.001/event above 1M',
      )
    })
  })

  describe('GIVEN a single graduated range without an end', () => {
    it('THEN should show its price without bounds', () => {
      const price = formatBillingPrice(
        {
          unit: 'unit',
          price: {
            rate_model: 'graduated',
            currency: CurrencyEnum.Usd,
            graduated_ranges: [{ to_value: null, per_unit_amount: '2', flat_amount: '0' }],
          },
        },
        translate,
      )

      expect(price).toBe('$2/unit')
    })
  })
})

describe('formatBillingInterval', () => {
  it.each([
    ['month', 1, 'Monthly'],
    ['year', 1, 'Yearly'],
    ['week', 1, 'Weekly'],
    ['day', 1, 'Daily'],
    ['month', 3, 'Every 3 months'],
    ['year', 2, 'Every 2 years'],
    ['month', null, 'Monthly'],
  ] as const)('GIVEN every %s × %s THEN should read %s', (unit, count, expected) => {
    expect(
      formatBillingInterval(
        { billing_interval_unit: unit, billing_interval_count: count },
        translate,
      ),
    ).toBe(expected)
  })

  it('GIVEN no interval THEN should read nothing', () => {
    expect(
      formatBillingInterval(
        { billing_interval_unit: null, billing_interval_count: null },
        translate,
      ),
    ).toBe('')
  })
})
