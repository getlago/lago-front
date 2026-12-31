import { WalletCreditAllocationTriggerEnum } from '~/generated/graphql'

import {
  CREDIT_ALLOCATION_FORM_DEFAULTS,
  creditAllocationFormSchema,
  CreditAllocationFormValues,
} from '../validationSchema'

const BILLING_CYCLE_VALUES: CreditAllocationFormValues = {
  ...CREDIT_ALLOCATION_FORM_DEFAULTS,
  code: 'grant',
  productCode: 'storage',
  creditAmount: '10',
}
const ONGOING_VALUES: CreditAllocationFormValues = {
  ...CREDIT_ALLOCATION_FORM_DEFAULTS,
  trigger: WalletCreditAllocationTriggerEnum.OngoingBalance,
  code: 'grant',
  thresholdCredits: '0',
  purchaseAmount: '0',
  creditAmount: '10',
}

const getInvalidPaths = (values: CreditAllocationFormValues): PropertyKey[] => {
  const result = creditAllocationFormSchema.safeParse(values)

  return result.success ? [] : result.error.issues.map(({ path }) => path[0])
}

describe('creditAllocationFormSchema', () => {
  describe('GIVEN valid values', () => {
    it.each<[string, CreditAllocationFormValues]>([
      ['a billing cycle allocation', BILLING_CYCLE_VALUES],
      [
        'a selected filter',
        { ...BILLING_CYCLE_VALUES, isFilterAdded: true, productFilterCode: 'europe' },
      ],
      [
        'an empty filter left behind by a trigger switch',
        { ...ONGOING_VALUES, isFilterAdded: true },
      ],
      ['a cleared filter', { ...BILLING_CYCLE_VALUES, productFilterCode: undefined }],
      ['zero threshold and purchase amounts', ONGOING_VALUES],
    ])('WHEN it is %s THEN should pass', (_, values) => {
      expect(getInvalidPaths(values)).toEqual([])
    })
  })

  describe('GIVEN a billing cycle allocation', () => {
    it.each<[keyof CreditAllocationFormValues, Partial<CreditAllocationFormValues>]>([
      ['productFilterCode', { isFilterAdded: true, productFilterCode: '' }],
      ['productFilterCode', { isFilterAdded: true, productFilterCode: undefined }],
      ['productCode', { isFilterAdded: true, productCode: '' }],
      ['code', { code: '  ' }],
      ['code', { code: 'a/b' }],
      ['priority', { priority: '51' }],
      ['priority', { priority: '0' }],
      ['billingCycles', { billingCycles: '0' }],
      ['productCode', { productCode: undefined }],
      ['creditAmount', { creditAmount: '' }],
      ['creditAmount', { creditAmount: '0' }],
    ])('WHEN %s is invalid in %j THEN should flag only that field', (path, overrides) => {
      expect(getInvalidPaths({ ...BILLING_CYCLE_VALUES, ...overrides })).toEqual([path])
    })
  })

  describe('GIVEN an ongoing balance allocation', () => {
    it.each<[keyof CreditAllocationFormValues, Partial<CreditAllocationFormValues>]>([
      ['thresholdCredits', { thresholdCredits: '' }],
      ['purchaseAmount', { purchaseAmount: undefined }],
    ])('WHEN %s is missing THEN should flag it', (path, overrides) => {
      expect(getInvalidPaths({ ...ONGOING_VALUES, ...overrides })).toEqual([path])
    })
  })
})
