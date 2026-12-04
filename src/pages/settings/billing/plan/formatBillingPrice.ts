import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { getCurrencyPrecision } from '~/core/serializers/serializeAmount'
import { CurrencyEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import {
  countBillingDecimals,
  formatBillingUnitNoun,
  MAX_BILLING_FRACTION_DIGITS,
} from '../common/formatBillingUnits'
import {
  BillingGraduatedRange,
  BillingIntervalUnit,
  BillingPlanProduct,
  BillingUsageUnit,
} from '../common/types'

const PERCENTAGE_PRICE_KEY = 'text_1796403912388gz39f255nv3'
const FREE_TIER_PER_INTERVAL_KEY = 'text_1796403912389xlegkhc4y0e'
const FREE_TIER_KEY = 'text_1796403912389gai3haumz89'
const UNIT_PRICE_KEY = 'text_1796403912389ym3vmjumenf'
const UP_TO_KEY = 'text_1796403912389qsbrb8esafb'
const FLAT_AMOUNT_KEY = 'text_17964039123894ruyw8kthe7'
const NEXT_TIER_KEY = 'text_17964039123897zbkmi15f3p'
const EVERY_DURATION_KEY = 'text_17918384599832tqq2f0ezu9'

const INTERVAL_NOUN_KEY: Record<BillingIntervalUnit, string> = {
  day: 'text_179640391238993a1vecwm8l',
  week: 'text_1796403912389qafh86qfoxs',
  month: 'text_1796403912389iaycdp771b7',
  year: 'text_1796403912389jlrsibo0n0b',
}

const SINGLE_INTERVAL_KEY: Record<BillingIntervalUnit, string> = {
  day: 'text_1796403912389jypcwie1l9x',
  week: 'text_62b32ec6b0434070791c2d4c',
  month: 'text_624453d52e945301380e49aa',
  year: 'text_624453d52e945301380e49ac',
}

type BillingInterval = BillingPlanProduct['billingInterval']

const isZero = (value: string): boolean => Number(value) === 0

// Never rounds: a whole amount reads "$0", a sub-cent one keeps its digits ("$0.005"), any
// other one shows at least the currency's precision ("$1,000.50").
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

// Compact but exact: "5M", "1.5K", "1.234567M".
const formatTierBound = (value: string): string =>
  Number(value).toLocaleString('en-US', {
    notation: 'compact',
    maximumFractionDigits: MAX_BILLING_FRACTION_DIGITS,
  })

const formatFreeTier = (
  toValue: string,
  unit: BillingUsageUnit | null,
  billingInterval: BillingInterval,
  translate: TranslateFunc,
): string => {
  const data = {
    count: formatTierBound(toValue),
    unit: formatBillingUnitNoun(unit, Number(toValue), translate),
  }

  if (!billingInterval) return translate(FREE_TIER_KEY, data)

  return translate(FREE_TIER_PER_INTERVAL_KEY, {
    ...data,
    interval: translate(
      INTERVAL_NOUN_KEY[billingInterval.unit],
      { count: billingInterval.count },
      billingInterval.count,
    ),
  })
}

const formatGraduatedTier = (
  range: BillingGraduatedRange,
  isFirstTier: boolean,
  { unit, currency }: { unit: BillingUsageUnit | null; currency: CurrencyEnum },
  translate: TranslateFunc,
): string => {
  let text = translate(UNIT_PRICE_KEY, {
    amount: formatBillingPriceAmount(range.perUnitAmount, currency),
    unit: formatBillingUnitNoun(unit, 1, translate),
  })

  if (range.toValue !== null) {
    text = translate(UP_TO_KEY, {
      price: text,
      count: formatTierBound(range.toValue),
      unit: formatBillingUnitNoun(unit, Number(range.toValue), translate),
    })
  }

  if (!isZero(range.flatAmount)) {
    text = translate(FLAT_AMOUNT_KEY, {
      price: text,
      amount: formatBillingPriceAmount(range.flatAmount, currency),
    })
  }

  return isFirstTier ? text : translate(NEXT_TIER_KEY, { price: text })
}

// Builds the price from the structured fields the plan endpoint returns: the page never shows
// a price text written by the backend, nor computes with the amounts.
export const formatBillingPrice = (
  { price, unit, billingInterval }: Pick<BillingPlanProduct, 'price' | 'unit' | 'billingInterval'>,
  translate: TranslateFunc,
): string => {
  if (!price) return ''

  if (price.rateModel === 'standard') return formatBillingPriceAmount(price.amount, price.currency)

  if (price.rateModel === 'percentage') {
    return translate(PERCENTAGE_PRICE_KEY, { rate: formatDecimal(price.rate) })
  }

  return price.graduatedRanges
    .map((range, index) => {
      const isFirstTier = index === 0

      if (
        isFirstTier &&
        range.toValue !== null &&
        isZero(range.perUnitAmount) &&
        isZero(range.flatAmount)
      ) {
        return formatFreeTier(range.toValue, unit, billingInterval, translate)
      }

      return formatGraduatedTier(range, isFirstTier, { unit, currency: price.currency }, translate)
    })
    .join('. ')
}

export const formatBillingInterval = (
  billingInterval: BillingInterval,
  translate: TranslateFunc,
): string => {
  if (!billingInterval) return ''

  if (billingInterval.count === 1) return translate(SINGLE_INTERVAL_KEY[billingInterval.unit])

  return translate(EVERY_DURATION_KEY, {
    duration: translate(
      INTERVAL_NOUN_KEY[billingInterval.unit],
      { count: billingInterval.count },
      billingInterval.count,
    ),
  })
}
