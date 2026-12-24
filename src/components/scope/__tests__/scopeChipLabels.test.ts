import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { getProductScopeChipLabels } from '../scopeChipLabels'

let translate: TranslateFunc

beforeAll(async () => {
  const translations = await getTranslations(LocaleEnum.en)

  translate = (key, data, plural) =>
    translateKey({ translations, locale: LocaleEnum.en, appEnv: undefined }, key, data, plural)
})

describe('getProductScopeChipLabels', () => {
  describe('GIVEN a product scope entry', () => {
    it.each([
      ['the product alone', [], false, ['Product: Storage']],
      ['the product with all its filters', [], true, ['Product: Storage and all filters']],
      ['one filter', ['EU'], false, ['Filter: EU from Storage']],
      [
        'several filters, one chip each',
        ['EU', 'US'],
        false,
        ['Filter: EU from Storage', 'Filter: US from Storage'],
      ],
      [
        'filters even when the all-filters flag is stale',
        ['EU'],
        true,
        ['Filter: EU from Storage'],
      ],
    ])('WHEN it holds %s THEN should label it', (_, filterNames, withProductFilters, expected) => {
      expect(
        getProductScopeChipLabels(
          { productName: 'Storage', filterNames, withProductFilters },
          translate,
        ),
      ).toEqual(expected)
    })
  })
})
