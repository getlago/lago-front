import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionStatusEnum,
  CurrencyEnum,
  TimezoneEnum,
} from '~/generated/graphql'

import {
  formatCreditAmount,
  formatSignedCreditAmount,
  formatTransactionDateTime,
  getCreditAmountColor,
} from '../utils'

const { Inbound, Outbound } = ContractWalletTransactionDirectionEnum
const { Failed, Pending, Settled } = ContractWalletTransactionStatusEnum

const translate = (_key: string, data?: Record<string, unknown>): string => JSON.stringify(data)

describe('contract wallet transaction utils', () => {
  describe('GIVEN formatCreditAmount', () => {
    it.each([
      ['a two-decimal currency', '1234', CurrencyEnum.Usd, '$12.34'],
      ['a zero-decimal currency', '1234', CurrencyEnum.Jpy, '¥1,234'],
      ['a missing amount', null, CurrencyEnum.Usd, '$0.00'],
    ])('WHEN given %s THEN should format it', (_, amountCents, currency, expected) => {
      expect(formatCreditAmount(amountCents, currency)).toBe(expected)
    })
  })

  describe('GIVEN formatSignedCreditAmount', () => {
    it.each([
      [Inbound, '+$12.34'],
      [Outbound, '-$12.34'],
    ])('WHEN the direction is %s THEN should return %s', (direction, expected) => {
      expect(
        formatSignedCreditAmount({
          direction,
          creditAmountCents: '1234',
          currency: CurrencyEnum.Usd,
        }),
      ).toBe(expected)
    })
  })

  describe('GIVEN getCreditAmountColor', () => {
    it.each([
      [Inbound, Settled, 'success600'],
      [Outbound, Settled, 'grey700'],
      [Inbound, Pending, 'grey500'],
      [Outbound, Failed, 'grey500'],
    ])('WHEN %s and %s THEN should return %s', (direction, status, expected) => {
      expect(getCreditAmountColor({ direction, status })).toBe(expected)
    })
  })

  describe('GIVEN formatTransactionDateTime', () => {
    it.each([null, undefined])('WHEN the date is %s THEN should return undefined', (date) => {
      expect(
        formatTransactionDateTime({ date, timezone: TimezoneEnum.TzUtc, translate }),
      ).toBeUndefined()
    })

    it.each([
      [TimezoneEnum.TzUtc, 'Dec 15, 2024', '23:45:15', 'UTC'],
      [TimezoneEnum.TzAsiaTokyo, 'Dec 16, 2024', '08:45:15', 'GMT+9'],
    ])(
      'WHEN the timezone is %s THEN should convert the instant to it',
      (timezone, date, time, displayedTimezone) => {
        expect(
          JSON.parse(
            formatTransactionDateTime({
              date: '2024-12-15T23:45:15Z',
              timezone,
              translate,
            }) ?? '',
          ),
        ).toEqual({ date, time, timezone: displayedTimezone })
      },
    )
  })
})
