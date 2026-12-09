import { bigNumberShortenNotation, intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { getCurrencyPrecision } from '~/core/serializers/serializeAmount'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { countBillingDecimals, formatBillingUnitNoun } from '../common/formatBillingUnits'
import {
  BillingGraduatedRange,
  BillingIntervalUnit,
  BillingPlanProduct,
  BillingUsageUnit,
} from '../common/types'

const PERCENTAGE_PRICE_KEY = 'text_1796403912388gz39f255nv3'
const FREE_TIER_KEY = 'text_1796403912389xlegkhc4y0e'
const UNIT_PRICE_KEY = 'text_1796403912389ym3vmjumenf'
const NEXT_TIER_KEY = 'text_17964039123897zbkmi15f3p'
const FLAT_FEE_KEY = 'text_17966747142546mr37hyqif9'
const TIER_UP_TO_KEY = 'text_17968041177804b8b8vc9fu9'
const TIER_FROM_TO_KEY = 'text_1796804117780apbze3im9q8'
const TIER_ABOVE_KEY = 'text_1796804117780z2ex6o36f3l'

// "Daily|Every {{count}} days": the plural picks the "Every" form from 2 on.
const INTERVAL_KEY: Record<BillingIntervalUnit, string> = {
  day: 'text_1796804117780siwz8uodr0e',
  week: 'text_17968041177803v7cdb4ygbw',
  month: 'text_1796804117780hxz74wuft89',
  year: 'text_1796804117780guquk1ho11f',
}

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

const formatTierBound = (value: string): string => bigNumberShortenNotation(Number(value))

// A tier starts where the previous one ends, so each tier reads its bounds from both ranges.
const withTierBounds = (
  price: string,
  { fromValue, toValue }: { fromValue: string | null; toValue: string | null },
  translate: TranslateFunc,
): string => {
  if (fromValue === null) {
    if (toValue === null) return price

    return translate(TIER_UP_TO_KEY, { price, to: formatTierBound(toValue) })
  }

  if (toValue === null)
    return translate(TIER_ABOVE_KEY, { price, from: formatTierBound(fromValue) })

  return translate(TIER_FROM_TO_KEY, {
    price,
    from: formatTierBound(fromValue),
    to: formatTierBound(toValue),
  })
}

const formatGraduatedTier = (
  range: BillingGraduatedRange,
  fromValue: string | null,
  { unit, currency }: { unit: BillingUsageUnit | null; currency: CurrencyEnum },
  translate: TranslateFunc,
): string => {
  const isFirstTier = fromValue === null

  if (
    isFirstTier &&
    range.to_value !== null &&
    isZero(range.per_unit_amount) &&
    isZero(range.flat_amount)
  ) {
    return translate(FREE_TIER_KEY, {
      count: formatTierBound(range.to_value),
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
  const boundedPrice = withTierBounds(price, { fromValue, toValue: range.to_value }, translate)

  return isFirstTier ? boundedPrice : translate(NEXT_TIER_KEY, { price: boundedPrice })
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
    .map((range, index, ranges) =>
      formatGraduatedTier(
        range,
        index === 0 ? null : ranges[index - 1].to_value,
        { unit, currency: price.currency },
        translate,
      ),
    )
    .join('. ')
}

export const formatBillingInterval = (
  {
    billing_interval_unit: unit,
    billing_interval_count: count,
  }: Pick<BillingPlanProduct, 'billing_interval_unit' | 'billing_interval_count'>,
  translate: TranslateFunc,
): string => {
  if (!unit) return ''

  const intervalCount = count ?? 1

  return translate(INTERVAL_KEY[unit], { count: intervalCount }, intervalCount)
}
