import { CurrencyEnum, WalletCreditAllocationTriggerEnum } from '~/generated/graphql'

import {
  buildBillingCycleAllocation,
  buildOngoingBalanceAllocation,
} from '../../__tests__/fixtures'
import { mapFromApiToForm, mapFromFormToCreateFields, mapFromFormToUpdateFields } from '../mappers'
import { CREDIT_ALLOCATION_FORM_DEFAULTS, CreditAllocationFormValues } from '../validationSchema'

const { BillingCycle, OngoingBalance } = WalletCreditAllocationTriggerEnum

const buildValues = (
  overrides: Partial<CreditAllocationFormValues> = {},
): CreditAllocationFormValues => ({
  ...CREDIT_ALLOCATION_FORM_DEFAULTS,
  code: ' grant ',
  productCode: 'storage',
  creditAmount: '10.',
  ...overrides,
})

const ONGOING_OVERRIDES: Partial<CreditAllocationFormValues> = {
  trigger: OngoingBalance,
  productCode: '',
  thresholdCredits: '5.5',
  purchaseAmount: '80',
  invoiceRequiresSuccessfulPayment: true,
}

describe('mapFromApiToForm', () => {
  it('GIVEN a billing cycle allocation THEN should fill its source fields', () => {
    expect(mapFromApiToForm(buildBillingCycleAllocation(), CurrencyEnum.Usd)).toEqual({
      ...CREDIT_ALLOCATION_FORM_DEFAULTS,
      code: 'monthly_grant',
      priority: '10',
      creditAmount: '100',
      billingCycles: '3',
      productCode: 'storage',
    })
  })

  it('GIVEN a product filter THEN should reveal the filter field', () => {
    expect(
      mapFromApiToForm(
        buildBillingCycleAllocation({ productFilterCode: 'europe', billingCycles: null }),
        CurrencyEnum.Usd,
      ),
    ).toEqual(
      expect.objectContaining({
        isFilterAdded: true,
        productFilterCode: 'europe',
        billingCycles: '',
      }),
    )
  })

  it.each([
    [CurrencyEnum.Usd, '80'],
    [CurrencyEnum.Jpy, '8000'],
  ])(
    'GIVEN an ongoing balance allocation in %s THEN should fill its amounts',
    (currency, amount) => {
      expect(mapFromApiToForm(buildOngoingBalanceAllocation(), currency)).toEqual({
        ...CREDIT_ALLOCATION_FORM_DEFAULTS,
        code: 'low_balance',
        priority: '10',
        trigger: OngoingBalance,
        creditAmount: '100',
        thresholdCredits: '5.5',
        purchaseAmount: amount,
        invoiceRequiresSuccessfulPayment: true,
      })
    },
  )
})

describe('mapFromFormToCreateFields', () => {
  it('GIVEN a minimal billing cycle form THEN should omit the empty optional fields', () => {
    expect(mapFromFormToCreateFields(buildValues(), CurrencyEnum.Usd)).toEqual({
      code: 'grant',
      priority: 50,
      trigger: BillingCycle,
      creditAmount: '10',
      productCode: 'storage',
    })
  })

  it('GIVEN cycles, priority and a filter THEN should send them', () => {
    expect(
      mapFromFormToCreateFields(
        buildValues({ billingCycles: '4', priority: '2', productFilterCode: 'europe' }),
        CurrencyEnum.Usd,
      ),
    ).toEqual(
      expect.objectContaining({ billingCycles: 4, priority: 2, productFilterCode: 'europe' }),
    )
  })

  it('GIVEN an ongoing balance form THEN should send its amounts and no source', () => {
    expect(mapFromFormToCreateFields(buildValues(ONGOING_OVERRIDES), CurrencyEnum.Usd)).toEqual({
      code: 'grant',
      priority: 50,
      trigger: OngoingBalance,
      creditAmount: '10',
      thresholdCredits: '5.5',
      purchaseAmountCents: 8000,
      invoiceRequiresSuccessfulPayment: true,
    })
  })

  it('GIVEN a free ongoing balance form THEN should drop the payment requirement', () => {
    expect(
      mapFromFormToCreateFields(
        buildValues({ ...ONGOING_OVERRIDES, purchaseAmount: '0' }),
        CurrencyEnum.Usd,
      ),
    ).toEqual(
      expect.objectContaining({ purchaseAmountCents: 0, invoiceRequiresSuccessfulPayment: false }),
    )
  })
})

describe('mapFromFormToUpdateFields', () => {
  const context = { currency: CurrencyEnum.Usd, isCodeLocked: false }

  it('GIVEN a billing cycle form THEN should clear emptied cycles and send no source', () => {
    expect(mapFromFormToUpdateFields(buildValues(), context)).toEqual({
      code: 'grant',
      priority: 50,
      creditAmount: '10',
      billingCycles: null,
    })
  })

  it('GIVEN a locked code THEN should not send it', () => {
    expect(
      mapFromFormToUpdateFields(buildValues(), { ...context, isCodeLocked: true }),
    ).not.toHaveProperty('code')
  })

  it('GIVEN an ongoing balance form THEN should send its amounts and no trigger', () => {
    expect(mapFromFormToUpdateFields(buildValues(ONGOING_OVERRIDES), context)).toEqual({
      code: 'grant',
      priority: 50,
      creditAmount: '10',
      thresholdCredits: '5.5',
      purchaseAmountCents: 8000,
      invoiceRequiresSuccessfulPayment: true,
    })
  })
})
