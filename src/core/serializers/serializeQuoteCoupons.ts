import type { EntityData } from '~/components/designSystem/RichTextEditor/common/RichTextEditorContext'
import { generateUuid } from '~/core/utils/generateUuid'
import { CouponFrequency, CouponTypeEnum, CurrencyEnum } from '~/generated/graphql'

import { deserializeAmount, serializeAmount } from './serializeAmount'

// --- Backend contract (camelCase) ---
export interface CouponPayload {
  position: number
  code: string
  id: string
  name: string
  type: 'fixed_amount' | 'percentage'
  amountCents: number | null
  percentageRate: number | null
  currency: string
  frequency: 'once' | 'recurring' | 'forever'
  frequencyDuration: number | null
  expirationAt: string | null
  limitedPlans: boolean
  planCodes: string[]
  limitedBillableMetrics: boolean
  billableMetricCodes: string[]
  couponOverrides: unknown
  catalogSnapshot: unknown
  resolvedPayload: unknown
}

type CouponOverrides = Pick<
  CouponPayload,
  'amountCents' | 'percentageRate' | 'frequency' | 'frequencyDuration'
> & {
  amountCurrency: string | null
}

export interface BillingItemCoupon {
  type: 'coupon'
  id: string // catalog coupon id (cpn_)
  localId: string // FE-generated per-line key
  payload: CouponPayload
  overrides: CouponOverrides
}

// --- UI/form shape (camelCase) ---
export interface DiscountFormItem {
  localId: string
  couponId: string
  couponType: CouponTypeEnum
  name: string
  code: string
  currency: CurrencyEnum
  amount: string
  percentageRate?: number | null
  frequency: CouponFrequency
  frequencyDuration?: number | null
}

export const toCoupons = (
  items: DiscountFormItem[],
  originalPayloads: Record<string, CouponPayload>,
  dealCurrency?: CurrencyEnum,
): BillingItemCoupon[] =>
  items.map((item, index) => {
    const original = originalPayloads[item.localId]
    const payload: CouponPayload = { ...original, position: index + 1 }

    const isFixed = item.couponType === CouponTypeEnum.FixedAmount
    const currency = dealCurrency ?? item.currency

    const overrides: CouponOverrides = {
      amountCents: isFixed ? serializeAmount(Number(item.amount), currency) : null,
      amountCurrency: isFixed ? currency : null,
      percentageRate: isFixed ? null : (item.percentageRate ?? null),
      frequency: item.frequency as CouponPayload['frequency'],
      frequencyDuration:
        item.frequency === CouponFrequency.Recurring ? (item.frequencyDuration ?? null) : null,
    }

    return { type: 'coupon' as const, id: item.couponId, localId: item.localId, payload, overrides }
  })

/** See the note on `IncomingBillingItemPlan`: the API may return no `overrides` at all. */
type IncomingBillingItemCoupon = Omit<BillingItemCoupon, 'overrides'> & {
  overrides?: CouponOverrides | null
}

export const fromCoupons = (
  coupons: IncomingBillingItemCoupon[],
  dealCurrency?: CurrencyEnum,
): {
  entities: Record<string, EntityData>
  discountItems: DiscountFormItem[]
  originalPayloads: Record<string, CouponPayload>
} => {
  const entities: Record<string, EntityData> = {}
  const discountItems: DiscountFormItem[] = []
  const originalPayloads: Record<string, CouponPayload> = {}

  const sorted = [...coupons].sort((a, b) => a.payload.position - b.payload.position)

  for (const coupon of sorted) {
    const { payload, id, localId: savedLocalId } = coupon
    const overrides: Partial<CouponOverrides> = coupon.overrides ?? {}
    const localId = savedLocalId ?? generateUuid()
    const currency = (dealCurrency ??
      overrides.amountCurrency ??
      payload.currency ??
      CurrencyEnum.Usd) as CurrencyEnum

    const effectiveAmountCents = overrides.amountCents ?? payload.amountCents ?? 0
    const couponType =
      payload.type === 'percentage' ? CouponTypeEnum.Percentage : CouponTypeEnum.FixedAmount
    const frequency = (overrides.frequency ?? payload.frequency) as CouponFrequency

    entities[localId] = {
      entityId: localId,
      entityType: 'coupon',
      name: payload.name,
      code: payload.code,
      couponType,
      amountCents: String(effectiveAmountCents),
      amountCurrency: currency,
      percentageRate: overrides.percentageRate ?? payload.percentageRate,
      frequency,
      frequencyDuration: overrides.frequencyDuration ?? payload.frequencyDuration,
    }

    const amountNumber = deserializeAmount(effectiveAmountCents, currency)

    discountItems.push({
      localId,
      couponId: id,
      couponType,
      name: payload.name,
      code: payload.code,
      currency,
      // toString() (not toFixed) so whole amounts show as "90" not "90.00",
      // matching the fresh-coupon-select prefill in useDiscountDrawer.
      amount: amountNumber.toString(),
      percentageRate: overrides.percentageRate ?? payload.percentageRate,
      frequency,
      frequencyDuration: overrides.frequencyDuration ?? payload.frequencyDuration,
    })

    originalPayloads[localId] = payload
  }

  return { entities, discountItems, originalPayloads }
}
