import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { formatBillingPrice } from '../formatBillingPrice'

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

      expect(price).toBe('$0/event + $49 flat fee. Then $0.01/event + $10 flat fee')
    })
  })
})
