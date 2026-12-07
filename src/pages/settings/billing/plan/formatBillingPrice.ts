import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { getCurrencyPrecision } from '~/core/serializers/serializeAmount'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { countBillingDecimals, formatBillingUnitNoun } from '../common/formatBillingUnits'
import { BillingGraduatedRange, BillingPlanProduct, BillingUsageUnit } from '../common/types'

const PERCENTAGE_PRICE_KEY = 'text_1796403912388gz39f255nv3'
const FREE_TIER_KEY = 'text_1796403912389xlegkhc4y0e'
const UNIT_PRICE_KEY = 'text_1796403912389ym3vmjumenf'
const NEXT_TIER_KEY = 'text_17964039123897zbkmi15f3p'
const FLAT_FEE_KEY = 'text_17966747142546mr37hyqif9'
const MONTHLY_KEY = 'text_624453d52e945301380e49aa'

const isZero = (value: string): boolean => Number(value) === 0

const formatBillingPriceAmount = (amount: string, currency: CurrencyEnum): string => {
  const decimals = countBillingDecimals(amount)
  const fractionDigits = decimals === 0 ? 0 : Math.max(getCurrencyPrecision(currency), decimals)

  return intlFormatNumber(Number(amount), {
    currency,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })
}

const formatDecimal = (value: string): string =>
  intlFormatNumber(Number(value), {
    style: 'decimal',
    maximumFractionDigits: countBillingDecimals(value),
  })

const formatGraduatedTier = (
  range: BillingGraduatedRange,
  index: number,
  { unit, currency }: { unit: BillingUsageUnit | null; currency: CurrencyEnum },
  translate: TranslateFunc,
): string => {
  if (
    index === 0 &&
    range.to_value !== null &&
    isZero(range.per_unit_amount) &&
    isZero(range.flat_amount)
  ) {
    return translate(FREE_TIER_KEY, {
      count: Number(range.to_value).toLocaleString('en-US', { notation: 'compact' }),
      unit: formatBillingUnitNoun(unit, Number(range.to_value), translate),
    })
  }

  const unitPrice = translate(UNIT_PRICE_KEY, {
    amount: formatBillingPriceAmount(range.per_unit_amount, currency),
    unit: formatBillingUnitNoun(unit, 1, translate),
  })
  const price = isZero(range.flat_amount)
    ? unitPrice
    : translate(FLAT_FEE_KEY, {
        price: unitPrice,
        amount: formatBillingPriceAmount(range.flat_amount, currency),
      })

  return index === 0 ? price : translate(NEXT_TIER_KEY, { price })
}

export const formatBillingPrice = (
  { price, unit }: Pick<BillingPlanProduct, 'price' | 'unit'>,
  translate: TranslateFunc,
): string => {
  if (!price) return ''

  if (price.rate_model === 'standard') return formatBillingPriceAmount(price.amount, price.currency)

  if (price.rate_model === 'percentage') {
    return translate(PERCENTAGE_PRICE_KEY, { rate: formatDecimal(price.rate) })
  }

  return price.graduated_ranges
    .map((range, index) =>
      formatGraduatedTier(range, index, { unit, currency: price.currency }, translate),
    )
    .join('. ')
}

export const formatBillingInterval = (
  {
    billing_interval_unit: unit,
    billing_interval_count: count,
  }: Pick<BillingPlanProduct, 'billing_interval_unit' | 'billing_interval_count'>,
  translate: TranslateFunc,
): string => (unit === 'month' && count === 1 ? translate(MONTHLY_KEY) : '')
