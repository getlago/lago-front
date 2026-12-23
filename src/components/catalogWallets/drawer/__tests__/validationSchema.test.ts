import { PRODUCT_SCOPE_TYPE } from '~/components/contracts/drawers/contractAlert/alertScope'
import { EMPTY_SCOPE_ENTRY } from '~/components/scope/scopeEntry'

import {
  PRIORITY_RANGE_ERROR,
  TOP_UP_MIN_ABOVE_MAX_ERROR,
  WALLET_FORM_DEFAULTS,
  walletFormSchema,
  WalletFormValues,
} from '../validationSchema'

const buildValues = (overrides: Partial<WalletFormValues> = {}): WalletFormValues => ({
  ...WALLET_FORM_DEFAULTS,
  code: 'wallet_code',
  ...overrides,
})

const getIssues = (values: WalletFormValues): Array<{ path: PropertyKey[]; message: string }> => {
  const result = walletFormSchema.safeParse(values)

  return result.success ? [] : result.error.issues.map(({ path, message }) => ({ path, message }))
}

const getIssuePaths = (values: WalletFormValues): PropertyKey[][] =>
  getIssues(values).map(({ path }) => path)

describe('walletFormSchema', () => {
  describe('GIVEN complete default-based values', () => {
    it('THEN should pass', () => {
      expect(getIssues(buildValues())).toEqual([])
    })
  })

  describe('GIVEN the name is empty', () => {
    it('THEN should pass because the name is optional', () => {
      expect(getIssues(buildValues({ name: '' }))).toEqual([])
    })
  })

  describe('GIVEN the code', () => {
    describe.each([
      ['empty', ''],
      ['whitespace only', '   '],
    ])('WHEN it is %s', (_label, code) => {
      it('THEN should report issues on code only', () => {
        const paths = getIssuePaths(buildValues({ code }))

        expect(paths.length).toBeGreaterThan(0)
        expect(paths.every((path) => path.length === 1 && path[0] === 'code')).toBe(true)
      })
    })

    describe('WHEN it matches the code format', () => {
      it('THEN should pass', () => {
        expect(getIssues(buildValues({ code: 'abc_1-2.x' }))).toEqual([])
      })
    })

    describe.each(['a b', 'é', '..', '.'])('WHEN it is %p', (code) => {
      it('THEN should report an issue on code', () => {
        expect(getIssuePaths(buildValues({ code }))).toEqual([['code']])
      })
    })
  })

  describe('GIVEN the priority', () => {
    describe.each(['', '1', '50'])('WHEN it is %p', (priority) => {
      it('THEN should pass', () => {
        expect(getIssues(buildValues({ priority }))).toEqual([])
      })
    })

    describe.each(['0', '51', '1.5', 'abc'])('WHEN it is %p', (priority) => {
      it('THEN should report the range error on priority', () => {
        expect(getIssues(buildValues({ priority }))).toEqual([
          { path: ['priority'], message: PRIORITY_RANGE_ERROR },
        ])
      })
    })
  })

  describe('GIVEN top-up amounts', () => {
    describe('WHEN top-up limits are disabled and min is above max', () => {
      it('THEN should pass', () => {
        const values = buildValues({
          hasTopUpLimits: false,
          topUpMinAmount: '50',
          topUpMaxAmount: '10',
        })

        expect(getIssues(values)).toEqual([])
      })
    })

    describe('WHEN top-up limits are enabled and min is above max', () => {
      it('THEN should report the error on both amounts', () => {
        const values = buildValues({
          hasTopUpLimits: true,
          topUpMinAmount: '50',
          topUpMaxAmount: '10',
        })

        expect(getIssues(values)).toEqual([
          { path: ['topUpMinAmount'], message: TOP_UP_MIN_ABOVE_MAX_ERROR },
          { path: ['topUpMaxAmount'], message: TOP_UP_MIN_ABOVE_MAX_ERROR },
        ])
      })
    })

    describe.each<[string, WalletFormValues['topUpMinAmount'], WalletFormValues['topUpMaxAmount']]>(
      [
        ['only min is set', '50', ''],
        ['only max is set', '', '10'],
        ['min equals max', '10', '10'],
        ['min is a string and max a number', '5', 10],
        ['min is a number and max a string', 5, '10'],
      ],
    )('WHEN top-up limits are enabled and %s', (_label, topUpMinAmount, topUpMaxAmount) => {
      it('THEN should pass', () => {
        const values = buildValues({ hasTopUpLimits: true, topUpMinAmount, topUpMaxAmount })

        expect(getIssues(values)).toEqual([])
      })
    })
  })

  describe('GIVEN a scope row without a product', () => {
    it('THEN should report an issue on the scope row', () => {
      const values = buildValues({
        scope: [{ ...EMPTY_SCOPE_ENTRY, type: PRODUCT_SCOPE_TYPE, productCode: '' }],
      })

      expect(getIssuePaths(values)).toEqual([['scope', 0, 'productCode']])
    })
  })
})
