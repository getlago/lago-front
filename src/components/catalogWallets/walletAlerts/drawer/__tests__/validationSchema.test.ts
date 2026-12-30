import { NotifyOnEnum, ThresholdInput, WalletAlertTypeEnum } from '~/generated/graphql'

import {
  BALANCE_BELOW_ZERO_ERROR,
  EMPTY_WALLET_ALERT_THRESHOLD,
  POSITIVE_VALUE_ERROR,
  RECURRING_ABOVE_LOWEST_ERROR,
  walletAlertFormSchema,
  WalletAlertFormValues,
} from '../validationSchema'

const { Balance, OngoingBalance } = WalletAlertTypeEnum

const toThresholds = (values: string[], recurringValue?: string): ThresholdInput[] => [
  ...values.map((value) => ({ ...EMPTY_WALLET_ALERT_THRESHOLD, value })),
  ...(recurringValue === undefined
    ? []
    : [{ ...EMPTY_WALLET_ALERT_THRESHOLD, recurring: true, value: recurringValue }]),
]

const getIssues = (overrides: Partial<WalletAlertFormValues>): Record<string, string> => {
  const result = walletAlertFormSchema.safeParse({
    name: '',
    code: 'low_balance',
    alertType: Balance,
    thresholds: toThresholds(['50', '10']),
    ...overrides,
  })

  return Object.fromEntries(
    (result.error?.issues ?? []).map(({ path, message }) => [path.join('.'), message]),
  )
}

describe('walletAlertFormSchema', () => {
  describe('GIVEN the settings', () => {
    it('WHEN only the name is empty THEN should be valid', () => {
      expect(getIssues({ name: '' })).toEqual({})
    })

    it.each<[string, Partial<WalletAlertFormValues>, string]>([
      ['the code is empty', { code: '' }, 'code'],
      ['the code has a space', { code: 'low balance' }, 'code'],
      ['the type is empty', { alertType: '' }, 'alertType'],
      ['the type was cleared', { alertType: undefined }, 'alertType'],
    ])('WHEN %s THEN should flag it', (_, overrides, path) => {
      expect(Object.keys(getIssues(overrides))).toEqual([path])
    })
  })

  describe('GIVEN the thresholds', () => {
    it.each<[string, WalletAlertTypeEnum, ThresholdInput[]]>([
      ['a balance decreasing to zero', Balance, toThresholds(['10', '0'])],
      ['a recurring step equal to the lowest', Balance, toThresholds(['50', '10'], '10')],
      ['an ongoing balance below zero', OngoingBalance, toThresholds(['10', '-10'])],
      ['a step above the lowest on ongoing balance', OngoingBalance, toThresholds(['10'], '50')],
    ])('WHEN there is %s THEN should be valid', (_, alertType, thresholds) => {
      expect(getIssues({ alertType, thresholds })).toEqual({})
    })

    it.each<[string, WalletAlertTypeEnum, ThresholdInput[], Record<string, string>]>([
      ['an empty value', Balance, toThresholds(['']), { 'thresholds.0.value': expect.any(String) }],
      [
        'an increasing value',
        OngoingBalance,
        toThresholds(['10', '50']),
        { 'thresholds.1.value': expect.any(String) },
      ],
      [
        'a repeated value',
        OngoingBalance,
        toThresholds(['10', '10']),
        { 'thresholds.1.value': expect.any(String) },
      ],
      [
        'a balance below zero',
        Balance,
        toThresholds(['-1']),
        { 'thresholds.0.value': BALANCE_BELOW_ZERO_ERROR },
      ],
      [
        'a recurring step of zero',
        OngoingBalance,
        toThresholds(['10'], '0'),
        { 'thresholds.1.value': POSITIVE_VALUE_ERROR },
      ],
      [
        'a recurring step above the lowest balance',
        Balance,
        toThresholds(['50', '10'], '10.01'),
        { 'thresholds.2.value': RECURRING_ABOVE_LOWEST_ERROR },
      ],
    ])('WHEN there is %s THEN should flag that row', (_, alertType, thresholds, issues) => {
      expect(getIssues({ alertType, thresholds })).toEqual(issues)
    })

    it('WHEN a row notifies on resolved without a code THEN should flag its code', () => {
      expect(
        getIssues({
          thresholds: [
            {
              ...EMPTY_WALLET_ALERT_THRESHOLD,
              value: '10',
              notifyOn: [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved],
            },
          ],
        }),
      ).toEqual({ 'thresholds.0.code': expect.any(String) })
    })
  })
})
