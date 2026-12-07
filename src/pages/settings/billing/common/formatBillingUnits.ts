import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { BillingUsageUnit } from './types'

const UNIT_NOUN_KEY: Record<Exclude<BillingUsageUnit, 'usd'>, string> = {
  unit: 'text_17476657511358tgyvof5x1u',
  event: 'text_17936131674161z4bfd6cpig',
}

export const countBillingDecimals = (value: string): number =>
  (value.split('.')[1] ?? '').replace(/0+$/, '').length

export const formatBillingUnitNoun = (
  unit: BillingUsageUnit | null,
  count: number,
  translate: TranslateFunc,
): string => {
  if (unit === 'usd') return CurrencyEnum.Usd

  return translate(UNIT_NOUN_KEY[unit ?? 'unit'], undefined, count)
}
