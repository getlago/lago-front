import { PRODUCT_SCOPE_TYPE } from '~/components/contracts/drawers/contractAlert/alertScope'
import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import {
  ProductTypeEnum,
  WalletScopeFeeTypeEnum,
  WalletScopeInput,
  WalletScopeTypeEnum,
} from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import {
  deriveWalletScopeOptions,
  FEE_TYPE_SCOPE_TYPE,
  getWalletScopeChipLabels,
  mapWalletScopeFromApi,
  mapWalletScopeToApi,
  walletScopeSchema,
} from '../walletScope'

const CONTRACT = WalletScopeTypeEnum.Contract

let translate: TranslateFunc

beforeAll(async () => {
  const translations = await getTranslations(LocaleEnum.en)

  translate = (key, data, plural) =>
    translateKey({ translations, locale: LocaleEnum.en, appEnv: undefined }, key, data, plural)
})

const appliedRateCard = (
  code: string,
  productType: ProductTypeEnum,
  productFilter?: { code: string; name: string; invoiceDisplayName?: string | null },
) => ({
  product: {
    id: `id-${code}`,
    code,
    name: `Product ${code}`,
    invoiceDisplayName: code === 'P' ? 'Storage' : null,
    productType,
    productCategory: null,
  },
  rateCard: { productFilter: productFilter ?? null },
})

const OPTIONS = deriveWalletScopeOptions([
  appliedRateCard('P', ProductTypeEnum.Metered, { code: 'EU', name: 'Europe' }),
  appliedRateCard('P', ProductTypeEnum.Metered, {
    code: 'US',
    name: 'United States',
    invoiceDisplayName: 'USA',
  }),
  appliedRateCard('X', ProductTypeEnum.Fixed),
])

const entry = (values: Partial<ScopeEntryFormValues>): ScopeEntryFormValues => ({
  ...EMPTY_SCOPE_ENTRY,
  ...values,
})

describe('walletScope', () => {
  describe('GIVEN applied rate cards of several product types', () => {
    describe('WHEN deriving the wallet scope options', () => {
      it('THEN should keep every product type', () => {
        expect(OPTIONS.products.map(({ code }) => code)).toEqual(['P', 'X'])
      })

      it('THEN should list the filters of each product', () => {
        expect(OPTIONS.filtersByProduct.P.map(({ code }) => code)).toEqual(['EU', 'US'])
      })
    })
  })

  describe('GIVEN a wallet scope from the API', () => {
    it.each<[string, WalletScopeInput]>([
      [
        'fee types',
        {
          type: CONTRACT,
          feeTypes: [WalletScopeFeeTypeEnum.Fixed, WalletScopeFeeTypeEnum.Metered],
        },
      ],
      [
        'a product with all its filters',
        { type: CONTRACT, productCode: 'P', withProductFilters: true },
      ],
      ['a product alone', { type: CONTRACT, productCode: 'P', withProductFilters: false }],
      [
        'a product and filters',
        { type: CONTRACT, productCode: 'P', productFilterCodes: ['EU', 'US'] },
      ],
    ])('WHEN round-tripping %s THEN should send it back unchanged', (_, apiEntry) => {
      expect(mapWalletScopeToApi(mapWalletScopeFromApi([apiEntry]))).toEqual([apiEntry])
    })

    describe('WHEN the scope is empty', () => {
      it('THEN should map to an empty list both ways', () => {
        expect(mapWalletScopeFromApi([])).toEqual([])
        expect(mapWalletScopeToApi([])).toEqual([])
      })
    })

    describe('WHEN mapping each entry to the form', () => {
      it('THEN should pick the row type from the entry shape', () => {
        expect(
          mapWalletScopeFromApi([
            { feeTypes: [WalletScopeFeeTypeEnum.Metered] },
            { productCode: 'P', productFilterCodes: ['EU'] },
            { productCode: 'P', withProductFilters: null },
          ]),
        ).toEqual([
          entry({ type: FEE_TYPE_SCOPE_TYPE, feeTypes: [WalletScopeFeeTypeEnum.Metered] }),
          entry({ type: PRODUCT_SCOPE_TYPE, productCode: 'P', productFilterCodes: ['EU'] }),
          entry({ type: PRODUCT_SCOPE_TYPE, productCode: 'P', withProductFilters: false }),
        ])
      })
    })
  })

  describe('GIVEN wallet scope form rows', () => {
    describe('WHEN a product row holds filters and a stale all-filters flag', () => {
      it('THEN should omit the withProductFilters key, which the API rejects next to filters', () => {
        const [input] = mapWalletScopeToApi([
          entry({
            type: PRODUCT_SCOPE_TYPE,
            productCode: 'P',
            productFilterCodes: ['EU'],
            withProductFilters: true,
          }),
        ])

        expect(input).toEqual({ type: CONTRACT, productCode: 'P', productFilterCodes: ['EU'] })
        expect(input).not.toHaveProperty('withProductFilters')
      })
    })

    describe('WHEN a fee type row still holds product values', () => {
      it('THEN should send the fee types only', () => {
        expect(
          mapWalletScopeToApi([
            entry({
              type: FEE_TYPE_SCOPE_TYPE,
              feeTypes: [WalletScopeFeeTypeEnum.Fixed],
              productCode: 'P',
            }),
          ]),
        ).toEqual([{ type: CONTRACT, feeTypes: [WalletScopeFeeTypeEnum.Fixed] }])
      })
    })
  })

  describe('GIVEN the wallet scope schema', () => {
    const getIssues = (entries: ScopeEntryFormValues[]) => {
      const result = walletScopeSchema.safeParse(entries)

      return result.success ? [] : result.error.issues.map(({ path }) => path)
    }

    describe('WHEN every row is complete', () => {
      it('THEN should pass', () => {
        expect(
          getIssues([
            entry({ type: FEE_TYPE_SCOPE_TYPE, feeTypes: ['fixed'] }),
            entry({ type: PRODUCT_SCOPE_TYPE, productCode: 'P' }),
            entry({
              type: PRODUCT_SCOPE_TYPE,
              productCode: 'P',
              isFilterAdded: true,
              productFilterCodes: ['EU'],
            }),
          ]),
        ).toEqual([])
      })
    })

    describe('WHEN the list is empty', () => {
      it('THEN should pass', () => {
        expect(getIssues([])).toEqual([])
      })
    })

    it.each<[string, ScopeEntryFormValues, string]>([
      ['no type', entry({}), 'type'],
      ['a fee type row without fee type', entry({ type: FEE_TYPE_SCOPE_TYPE }), 'feeTypes'],
      ['a product row without product', entry({ type: PRODUCT_SCOPE_TYPE }), 'productCode'],
      [
        'an added filter line left empty',
        entry({ type: PRODUCT_SCOPE_TYPE, productCode: 'P', isFilterAdded: true }),
        'productFilterCodes',
      ],
    ])('WHEN a row has %s THEN should flag that row field', (_, invalidRow, field) => {
      expect(
        getIssues([entry({ type: FEE_TYPE_SCOPE_TYPE, feeTypes: ['fixed'] }), invalidRow]),
      ).toEqual([[1, field]])
    })
  })

  describe('GIVEN a wallet scope to display', () => {
    describe('WHEN building the chip labels', () => {
      it('THEN should label each entry in scope order', () => {
        expect(
          getWalletScopeChipLabels(
            [
              { feeTypes: [WalletScopeFeeTypeEnum.Metered, WalletScopeFeeTypeEnum.Fixed] },
              { productCode: 'P', withProductFilters: false },
              { productCode: 'X', withProductFilters: true },
              { productCode: 'P', productFilterCodes: ['EU', 'US'] },
            ],
            OPTIONS,
            translate,
          ),
        ).toEqual([
          'All metered fees',
          'All fixed fees',
          'Product: Storage',
          'Product: Product X and all filters',
          'Filter: Europe from Storage',
          'Filter: USA from Storage',
        ])
      })

      it('THEN should fall back to the codes when names are not found', () => {
        expect(
          getWalletScopeChipLabels(
            [
              { productCode: 'GONE', withProductFilters: false },
              { productCode: 'P', productFilterCodes: ['ASIA'] },
            ],
            OPTIONS,
            translate,
          ),
        ).toEqual(['Product: GONE', 'Filter: ASIA from Storage'])
      })

      it('THEN should return no chip for an empty scope', () => {
        expect(getWalletScopeChipLabels([], OPTIONS, translate)).toEqual([])
      })
    })
  })
})
