import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { intlFormatDateTime } from '~/core/timezone/utils'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { countBillingDecimals, formatBillingUnitNoun } from '../common/formatBillingUnits'
import { BillingUsageLine } from '../common/types'

const QUANTITY_KEY = 'text_179640503145443rxtmqj6ul'
const PERIOD_KEY = 'text_633dae57ca9a923dd53c2097'

// Never rounds: a fixed product reads "1.00 unit", a billing volume "18,432.55 USD" (or
// "1,000,000 USD" when whole), events "1,284,311 events".
const getFractionDigits = ({ unit, units }: Pick<BillingUsageLine, 'unit' | 'units'>): number => {
  const decimals = countBillingDecimals(units)

  if (unit === 'unit' || (unit === 'usd' && decimals > 0)) return Math.max(2, decimals)

  return decimals
}

export const formatBillingUsageQuantity = (
  line: Pick<BillingUsageLine, 'unit' | 'units'>,
  translate: TranslateFunc,
): string => {
  const fractionDigits = getFractionDigits(line)
  const quantity = intlFormatNumber(Number(line.units), {
    style: 'decimal',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })

  if (!line.unit) return quantity

  return translate(QUANTITY_KEY, {
    quantity,
    unit: formatBillingUnitNoun(line.unit, Number(line.units), translate),
  })
}

// The UTC date part of each bound: the window is the billing customer's calendar days, so the
// browser's or the organization's timezone would move a bound by a day.
export const formatBillingUsagePeriod = (
  fromDatetime: string,
  toDatetime: string,
  translate: TranslateFunc,
): string =>
  translate(PERIOD_KEY, {
    fromDate: intlFormatDateTime(fromDatetime).date,
    toDate: intlFormatDateTime(toDatetime).date,
  })
