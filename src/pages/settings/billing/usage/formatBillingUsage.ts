import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { intlFormatDateTime } from '~/core/timezone/utils'
import { TimezoneEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { countBillingDecimals, formatBillingUnitNoun } from '../common/formatBillingUnits'
import { BillingUsageLine } from '../common/types'

const QUANTITY_KEY = 'text_179640503145443rxtmqj6ul'
const PERIOD_KEY = 'text_633dae57ca9a923dd53c2097'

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

// The bounds are the UTC instants of the period's day boundaries: read in the organization's
// timezone, they give its calendar days, whatever the browser's timezone.
export const formatBillingUsagePeriod = (
  fromDatetime: string,
  toDatetime: string,
  timezone: TimezoneEnum | undefined,
  translate: TranslateFunc,
): string =>
  translate(PERIOD_KEY, {
    fromDate: intlFormatDateTime(fromDatetime, { timezone }).date,
    toDate: intlFormatDateTime(toDatetime, { timezone }).date,
  })
