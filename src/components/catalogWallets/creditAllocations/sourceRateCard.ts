import { RateCardRateBillingIntervalUnitEnum } from '~/generated/graphql'

type Slice = {
  productCode?: string | null
  productFilterCode?: string | null
}

type BillingInterval = {
  count: number
  unit: RateCardRateBillingIntervalUnitEnum
}

type AppliedRateCardForSlice = {
  id: string
  createdAt: string
  product: { code: string }
  rateCard: { productFilter?: { code: string } | null }
}

type SourceRateCard = AppliedRateCardForSlice & {
  rateCard: {
    activeRate?: {
      billingIntervalCount: number
      billingIntervalUnit: RateCardRateBillingIntervalUnitEnum
    } | null
  }
  ratePhases: Array<{
    rateOverride?: {
      billingIntervalCount?: number | null
      billingIntervalUnit?: RateCardRateBillingIntervalUnitEnum | null
    } | null
  }>
}

export const findSourceRateCard = <TCard extends AppliedRateCardForSlice>(
  appliedRateCards: TCard[],
  { productCode, productFilterCode }: Slice,
): TCard | undefined =>
  appliedRateCards
    .filter(
      ({ product, rateCard }) =>
        product.code === productCode &&
        (rateCard.productFilter?.code ?? null) === (productFilterCode || null),
    )
    .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id))[0]

export const getGrantInterval = ({
  rateCard: { activeRate },
  ratePhases,
}: SourceRateCard): BillingInterval | undefined => {
  if (!activeRate) return undefined

  const { billingIntervalCount: count, billingIntervalUnit: unit } = activeRate
  const isConstant = ratePhases.every(
    ({ rateOverride }) =>
      (rateOverride?.billingIntervalCount ?? count) === count &&
      (rateOverride?.billingIntervalUnit ?? unit) === unit,
  )

  return isConstant ? { count, unit } : undefined
}
