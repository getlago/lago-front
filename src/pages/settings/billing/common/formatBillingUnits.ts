import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { BillingUsageUnit } from './types'

// The most fraction digits `toLocaleString` accepts in every supported browser.
export const MAX_BILLING_FRACTION_DIGITS = 20

const UNIT_NOUN_KEY: Record<Exclude<BillingUsageUnit, 'usd'>, string> = {
  unit: 'text_17476657511358tgyvof5x1u',
  event: 'text_17936131674161z4bfd6cpig',
}

// Significant decimals of a decimal string: "1000.50" has 1, "2.0" none.
export const countBillingDecimals = (value: string): number =>
  Math.min((value.split('.')[1] ?? '').replace(/0+$/, '').length, MAX_BILLING_FRACTION_DIGITS)

export const formatBillingUnitNoun = (
  unit: BillingUsageUnit | null,
  count: number,
  translate: TranslateFunc,
): string => {
  if (unit === 'usd') return CurrencyEnum.Usd

  return translate(UNIT_NOUN_KEY[unit ?? 'unit'], undefined, count)
}
