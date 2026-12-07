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
const MONTHLY_KEY = 'text_624453d52e945301380e49aa'

const isZero = (value: string): boolean => Number(value) === 0

export const formatBillingPriceAmount = (amount: string, currency: CurrencyEnum): string => {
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
  if (index === 0 && range.toValue !== null && isZero(range.perUnitAmount)) {
    return translate(FREE_TIER_KEY, {
      count: Number(range.toValue).toLocaleString('en-US', { notation: 'compact' }),
      unit: formatBillingUnitNoun(unit, Number(range.toValue), translate),
    })
  }

  const price = translate(UNIT_PRICE_KEY, {
    amount: formatBillingPriceAmount(range.perUnitAmount, currency),
    unit: formatBillingUnitNoun(unit, 1, translate),
  })

  return index === 0 ? price : translate(NEXT_TIER_KEY, { price })
}

export const formatBillingPrice = (
  { price, unit }: Pick<BillingPlanProduct, 'price' | 'unit'>,
  translate: TranslateFunc,
): string => {
  if (!price) return ''

  if (price.rateModel === 'standard') return formatBillingPriceAmount(price.amount, price.currency)

  if (price.rateModel === 'percentage') {
    return translate(PERCENTAGE_PRICE_KEY, { rate: formatDecimal(price.rate) })
  }

  return price.graduatedRanges
    .map((range, index) =>
      formatGraduatedTier(range, index, { unit, currency: price.currency }, translate),
    )
    .join('. ')
}

export const formatBillingInterval = (
  { billingInterval }: Pick<BillingPlanProduct, 'billingInterval'>,
  translate: TranslateFunc,
): string =>
  billingInterval?.unit === 'month' && billingInterval.count === 1 ? translate(MONTHLY_KEY) : ''
