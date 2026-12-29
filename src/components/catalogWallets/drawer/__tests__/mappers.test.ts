import { FEE_TYPE_SCOPE_TYPE } from '~/components/catalogWallets/walletScope'
import { PRODUCT_SCOPE_TYPE } from '~/components/contracts/drawers/contractAlert/alertScope'
import { EMPTY_SCOPE_ENTRY } from '~/components/scope/scopeEntry'
import { WALLET_PRIORITY_MAX } from '~/components/wallets/tanstackForm/walletFormSchema'
import {
  CurrencyEnum,
  PlanWalletForWalletDrawerFragment,
  TaxForTaxesSelectorSectionFragment,
  WalletScopeFeeTypeEnum,
  WalletScopeTypeEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'

import {
  mapFromApiToForm,
  mapFromFormToCreateContractInput,
  mapFromFormToCreateInput,
  mapFromFormToUpdateContractInput,
  mapFromFormToUpdateInput,
} from '../mappers'
import { WALLET_FORM_DEFAULTS, WalletFormValues } from '../validationSchema'

const TAX: TaxForTaxesSelectorSectionFragment = {
  __typename: 'Tax',
  id: 'tax-1',
  code: 'vat',
  name: 'VAT',
  rate: 20,
}

const buildWallet = (
  overrides: Partial<PlanWalletForWalletDrawerFragment> = {},
): PlanWalletForWalletDrawerFragment => ({
  __typename: 'PlanWallet',
  id: 'wallet-1',
  name: 'Wallet',
  code: 'wallet_code',
  priority: 10,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
  ...overrides,
})

const buildValues = (overrides: Partial<WalletFormValues> = {}): WalletFormValues => ({
  ...WALLET_FORM_DEFAULTS,
  code: 'wallet_code',
  ...overrides,
})

const PRODUCT_ENTRY = {
  ...EMPTY_SCOPE_ENTRY,
  type: PRODUCT_SCOPE_TYPE,
  productCode: 'product_a',
}

const CREATE_CONTEXT = { planId: 'plan-1', currency: CurrencyEnum.Usd }
const UPDATE_CONTEXT = { id: 'wallet-1', currency: CurrencyEnum.Usd, isCodeLocked: false }
const CREATE_CONTRACT_CONTEXT = { contractId: 'contract-1', currency: CurrencyEnum.Usd }
const UPDATE_CONTRACT_CONTEXT = { id: 'wallet-1', currency: CurrencyEnum.Usd }

describe('mapFromApiToForm', () => {
  describe('GIVEN a wallet without a name', () => {
    it('THEN should map the name to an empty string', () => {
      expect(mapFromApiToForm(buildWallet({ name: null }), CurrencyEnum.Usd).name).toBe('')
    })
  })

  describe('GIVEN a numeric priority', () => {
    it('THEN should map it to a string', () => {
      expect(mapFromApiToForm(buildWallet({ priority: 7 }), CurrencyEnum.Usd).priority).toBe('7')
    })
  })

  describe('GIVEN top-up amounts in cents', () => {
    it.each([
      [CurrencyEnum.Usd, '10'],
      [CurrencyEnum.Jpy, '1000'],
    ])('WHEN the currency is %s THEN should convert 1000 cents to %p', (currency, expected) => {
      const result = mapFromApiToForm(
        buildWallet({ topUpMinAmountCents: 1000, topUpMaxAmountCents: 1000 }),
        currency,
      )

      expect(result.topUpMinAmount).toBe(expected)
      expect(result.topUpMaxAmount).toBe(expected)
    })
  })

  describe('GIVEN both top-up amounts are null', () => {
    it('THEN should disable top-up limits with empty amounts', () => {
      const result = mapFromApiToForm(buildWallet(), CurrencyEnum.Usd)

      expect(result).toMatchObject({
        hasTopUpLimits: false,
        topUpMinAmount: '',
        topUpMaxAmount: '',
      })
    })
  })

  describe.each([
    ['min', { topUpMinAmountCents: 500 }],
    ['max', { topUpMaxAmountCents: 500 }],
  ])('GIVEN only the %s top-up amount is set', (_label, overrides) => {
    it('THEN should enable top-up limits', () => {
      expect(mapFromApiToForm(buildWallet(overrides), CurrencyEnum.Usd).hasTopUpLimits).toBe(true)
    })
  })

  describe('GIVEN a wallet with taxes and scope', () => {
    it('THEN should pass taxes through and map the scope', () => {
      const result = mapFromApiToForm(
        buildWallet({
          taxes: [TAX],
          scope: [
            {
              type: WalletScopeTypeEnum.Contract,
              feeTypes: [WalletScopeFeeTypeEnum.Fixed],
              productCode: null,
              productFilterCodes: null,
              withProductFilters: null,
            },
          ],
        }),
        CurrencyEnum.Usd,
      )

      expect(result.taxes).toEqual([TAX])
      expect(result.scope).toEqual([
        {
          ...EMPTY_SCOPE_ENTRY,
          type: FEE_TYPE_SCOPE_TYPE,
          feeTypes: [WalletScopeFeeTypeEnum.Fixed],
        },
      ])
    })
  })
})

describe('mapFromFormToCreateInput', () => {
  describe('GIVEN minimal values', () => {
    it('THEN should send the base fields with defaults', () => {
      const result = mapFromFormToCreateInput(
        buildValues({ code: '  wallet_code  ', name: '', priority: '' }),
        CREATE_CONTEXT,
      )

      expect(result).toEqual({
        planId: 'plan-1',
        currency: CurrencyEnum.Usd,
        code: 'wallet_code',
        name: null,
        priority: WALLET_PRIORITY_MAX,
        taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
      })
    })
  })

  describe.each([
    ['7', 7],
    ['', WALLET_PRIORITY_MAX],
  ])('GIVEN the priority is %p', (priority, expected) => {
    it('THEN should send it as a number', () => {
      expect(mapFromFormToCreateInput(buildValues({ priority }), CREATE_CONTEXT).priority).toBe(
        expected,
      )
    })
  })

  describe('GIVEN taxes', () => {
    describe('WHEN the tax application is on purchase', () => {
      it('THEN should send the tax codes', () => {
        const result = mapFromFormToCreateInput(buildValues({ taxes: [TAX] }), CREATE_CONTEXT)

        expect(result.taxCodes).toEqual(['vat'])
      })
    })

    describe.each([
      ['on purchase without taxes', WalletTaxApplicationEnum.TaxOnPurchase, []],
      ['on consumption with taxes', WalletTaxApplicationEnum.TaxOnConsumption, [TAX]],
    ])('WHEN the tax application is %s', (_label, taxApplication, taxes) => {
      it('THEN should omit the tax codes', () => {
        const result = mapFromFormToCreateInput(
          buildValues({ taxApplication, taxes }),
          CREATE_CONTEXT,
        )

        expect(result).not.toHaveProperty('taxCodes')
      })
    })
  })

  describe('GIVEN top-up amounts', () => {
    describe('WHEN top-up limits are enabled and filled', () => {
      it('THEN should send the amounts in cents', () => {
        const result = mapFromFormToCreateInput(
          buildValues({ hasTopUpLimits: true, topUpMinAmount: '10', topUpMaxAmount: 25.5 }),
          CREATE_CONTEXT,
        )

        expect(result).toMatchObject({ topUpMinAmountCents: 1000, topUpMaxAmountCents: 2550 })
      })
    })

    describe.each([
      ['disabled', false, '10', '20'],
      ['enabled but empty', true, '', undefined],
    ])('WHEN top-up limits are %s', (_label, hasTopUpLimits, topUpMinAmount, topUpMaxAmount) => {
      it('THEN should omit the amounts', () => {
        const result = mapFromFormToCreateInput(
          buildValues({ hasTopUpLimits, topUpMinAmount, topUpMaxAmount }),
          CREATE_CONTEXT,
        )

        expect(result).not.toHaveProperty('topUpMinAmountCents')
        expect(result).not.toHaveProperty('topUpMaxAmountCents')
      })
    })
  })

  describe('GIVEN the scope', () => {
    describe('WHEN it is empty', () => {
      it('THEN should omit the scope', () => {
        expect(mapFromFormToCreateInput(buildValues(), CREATE_CONTEXT)).not.toHaveProperty('scope')
      })
    })

    describe('WHEN it has a product entry', () => {
      it('THEN should send the mapped contract scope', () => {
        const result = mapFromFormToCreateInput(
          buildValues({ scope: [PRODUCT_ENTRY] }),
          CREATE_CONTEXT,
        )

        expect(result.scope).toEqual([
          {
            type: WalletScopeTypeEnum.Contract,
            productCode: 'product_a',
            withProductFilters: false,
          },
        ])
      })
    })
  })
})

describe('mapFromFormToUpdateInput', () => {
  describe('GIVEN the code is locked', () => {
    it('THEN should omit the code', () => {
      const result = mapFromFormToUpdateInput(buildValues(), {
        ...UPDATE_CONTEXT,
        isCodeLocked: true,
      })

      expect(result).not.toHaveProperty('code')
    })
  })

  describe('GIVEN the code is not locked', () => {
    it('THEN should send the trimmed code', () => {
      const result = mapFromFormToUpdateInput(buildValues({ code: ' new_code ' }), UPDATE_CONTEXT)

      expect(result.code).toBe('new_code')
    })
  })

  describe('GIVEN minimal values', () => {
    it('THEN should send explicit empty values and no currency', () => {
      const result = mapFromFormToUpdateInput(buildValues(), UPDATE_CONTEXT)

      expect(result).toEqual({
        id: 'wallet-1',
        code: 'wallet_code',
        name: null,
        priority: WALLET_PRIORITY_MAX,
        taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
        taxCodes: [],
        topUpMinAmountCents: null,
        topUpMaxAmountCents: null,
        scope: [],
      })
      expect(result).not.toHaveProperty('currency')
    })
  })

  describe('GIVEN taxes with a tax application on consumption', () => {
    it('THEN should send empty tax codes', () => {
      const result = mapFromFormToUpdateInput(
        buildValues({ taxApplication: WalletTaxApplicationEnum.TaxOnConsumption, taxes: [TAX] }),
        UPDATE_CONTEXT,
      )

      expect(result.taxCodes).toEqual([])
    })
  })

  describe('GIVEN filled top-up amounts', () => {
    describe('WHEN top-up limits are disabled', () => {
      it('THEN should send null amounts', () => {
        const result = mapFromFormToUpdateInput(
          buildValues({ hasTopUpLimits: false, topUpMinAmount: '10', topUpMaxAmount: '20' }),
          UPDATE_CONTEXT,
        )

        expect(result).toMatchObject({ topUpMinAmountCents: null, topUpMaxAmountCents: null })
      })
    })

    describe('WHEN top-up limits are enabled', () => {
      it('THEN should send the amounts in cents', () => {
        const result = mapFromFormToUpdateInput(
          buildValues({ hasTopUpLimits: true, topUpMinAmount: '10', topUpMaxAmount: '20' }),
          UPDATE_CONTEXT,
        )

        expect(result).toMatchObject({ topUpMinAmountCents: 1000, topUpMaxAmountCents: 2000 })
      })
    })
  })

  describe.each([
    ['7', 7],
    ['', WALLET_PRIORITY_MAX],
  ])('GIVEN the priority is %p', (priority, expected) => {
    it('THEN should send it as a number', () => {
      expect(mapFromFormToUpdateInput(buildValues({ priority }), UPDATE_CONTEXT).priority).toBe(
        expected,
      )
    })
  })

  describe('GIVEN a product scope entry', () => {
    it('THEN should send the mapped contract scope', () => {
      const result = mapFromFormToUpdateInput(
        buildValues({ scope: [PRODUCT_ENTRY] }),
        UPDATE_CONTEXT,
      )

      expect(result.scope).toEqual([
        { type: WalletScopeTypeEnum.Contract, productCode: 'product_a', withProductFilters: false },
      ])
    })
  })
})

describe('mapFromFormToCreateContractInput', () => {
  describe('GIVEN minimal values', () => {
    it('THEN should send the contract id, the currency and the base fields with defaults', () => {
      const result = mapFromFormToCreateContractInput(
        buildValues({ code: '  wallet_code  ', name: '', priority: '' }),
        CREATE_CONTRACT_CONTEXT,
      )

      expect(result).toEqual({
        contractId: 'contract-1',
        currency: CurrencyEnum.Usd,
        code: 'wallet_code',
        name: null,
        priority: WALLET_PRIORITY_MAX,
        taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
      })
      expect(result).not.toHaveProperty('planId')
    })
  })

  describe('GIVEN filled optional fields', () => {
    it('THEN should send the tax codes, the amounts in cents and the scope', () => {
      const result = mapFromFormToCreateContractInput(
        buildValues({
          taxes: [TAX],
          hasTopUpLimits: true,
          topUpMinAmount: '10',
          topUpMaxAmount: '20',
          scope: [PRODUCT_ENTRY],
        }),
        CREATE_CONTRACT_CONTEXT,
      )

      expect(result).toMatchObject({
        taxCodes: ['vat'],
        topUpMinAmountCents: 1000,
        topUpMaxAmountCents: 2000,
        scope: [
          {
            type: WalletScopeTypeEnum.Contract,
            productCode: 'product_a',
            withProductFilters: false,
          },
        ],
      })
    })
  })

  describe('GIVEN taxes with a tax application on consumption', () => {
    it('THEN should omit the tax codes', () => {
      const result = mapFromFormToCreateContractInput(
        buildValues({ taxApplication: WalletTaxApplicationEnum.TaxOnConsumption, taxes: [TAX] }),
        CREATE_CONTRACT_CONTEXT,
      )

      expect(result).not.toHaveProperty('taxCodes')
    })
  })

  describe('GIVEN filled top-up amounts with the limits disabled', () => {
    it('THEN should omit the amounts', () => {
      const result = mapFromFormToCreateContractInput(
        buildValues({ hasTopUpLimits: false, topUpMinAmount: '10', topUpMaxAmount: '20' }),
        CREATE_CONTRACT_CONTEXT,
      )

      expect(result).not.toHaveProperty('topUpMinAmountCents')
      expect(result).not.toHaveProperty('topUpMaxAmountCents')
    })
  })

  describe('GIVEN an empty scope', () => {
    it('THEN should omit the scope', () => {
      expect(
        mapFromFormToCreateContractInput(buildValues(), CREATE_CONTRACT_CONTEXT),
      ).not.toHaveProperty('scope')
    })
  })
})

describe('mapFromFormToUpdateContractInput', () => {
  describe('GIVEN minimal values', () => {
    it('THEN should send explicit empty values without the code, currency or tax application', () => {
      const result = mapFromFormToUpdateContractInput(
        buildValues({ code: 'new_code' }),
        UPDATE_CONTRACT_CONTEXT,
      )

      expect(result).toEqual({
        id: 'wallet-1',
        name: null,
        priority: WALLET_PRIORITY_MAX,
        taxCodes: [],
        topUpMinAmountCents: null,
        topUpMaxAmountCents: null,
        scope: [],
      })
      expect(result).not.toHaveProperty('code')
      expect(result).not.toHaveProperty('currency')
      expect(result).not.toHaveProperty('taxApplication')
    })
  })

  describe('GIVEN taxes', () => {
    describe('WHEN the tax application is on purchase', () => {
      it('THEN should send the tax codes', () => {
        const result = mapFromFormToUpdateContractInput(
          buildValues({ taxes: [TAX] }),
          UPDATE_CONTRACT_CONTEXT,
        )

        expect(result.taxCodes).toEqual(['vat'])
      })
    })

    describe('WHEN the tax application is on consumption', () => {
      it('THEN should send empty tax codes', () => {
        const result = mapFromFormToUpdateContractInput(
          buildValues({ taxApplication: WalletTaxApplicationEnum.TaxOnConsumption, taxes: [TAX] }),
          UPDATE_CONTRACT_CONTEXT,
        )

        expect(result.taxCodes).toEqual([])
      })
    })
  })

  describe('GIVEN filled top-up amounts', () => {
    describe('WHEN top-up limits are disabled', () => {
      it('THEN should send null amounts', () => {
        const result = mapFromFormToUpdateContractInput(
          buildValues({ hasTopUpLimits: false, topUpMinAmount: '10', topUpMaxAmount: '20' }),
          UPDATE_CONTRACT_CONTEXT,
        )

        expect(result).toMatchObject({ topUpMinAmountCents: null, topUpMaxAmountCents: null })
      })
    })

    describe('WHEN top-up limits are enabled', () => {
      it('THEN should send the amounts in cents', () => {
        const result = mapFromFormToUpdateContractInput(
          buildValues({ hasTopUpLimits: true, topUpMinAmount: '10', topUpMaxAmount: '20' }),
          UPDATE_CONTRACT_CONTEXT,
        )

        expect(result).toMatchObject({ topUpMinAmountCents: 1000, topUpMaxAmountCents: 2000 })
      })
    })
  })

  describe('GIVEN a name and a priority', () => {
    it('THEN should send the trimmed name and the priority as a number', () => {
      const result = mapFromFormToUpdateContractInput(
        buildValues({ name: '  Renamed  ', priority: '3' }),
        UPDATE_CONTRACT_CONTEXT,
      )

      expect(result).toMatchObject({ name: 'Renamed', priority: 3 })
    })
  })
})
