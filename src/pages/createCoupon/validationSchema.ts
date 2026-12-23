import { DateTime } from 'luxon'
import { z } from 'zod'

import { addUnparseableDateIssue } from '~/formValidation/zodCustoms'
import {
  BillableMetricsForCouponsFragment,
  CouponExpiration,
  CouponFrequency,
  CouponLimitationFeeTypesEnum,
  CouponTypeEnum,
  CurrencyEnum,
  PlansForCouponsFragment,
} from '~/generated/graphql'

// Custom Zod types for complex objects
const planSchema = z.custom<PlansForCouponsFragment>()
const billableMetricSchema = z.custom<BillableMetricsForCouponsFragment>()

export const COUPON_EXPIRATION_REQUIRED_ERROR = 'text_1771402708247nxe22ntllvd'
export const COUPON_EXPIRATION_PAST_ERROR = 'text_632d68358f1fedc68eed3ef2'
export const COUPON_LIMIT_REQUIRED_ERROR = 'text_1771402708247jyowmhc424h'

export const getCouponMinExpirationDate = (): DateTime => DateTime.now().minus({ days: 1 })

export const couponValidationSchema = z
  .object({
    name: z.string().min(1, 'text_1771342980565bx64zqq2mjs'),
    code: z.string().min(1, 'text_1771342994699klxu2paz7g9'),
    description: z.string().optional(),
    couponType: z.enum(CouponTypeEnum),
    amountCents: z.string().optional(),
    amountCurrency: z.enum(CurrencyEnum),
    percentageRate: z.string().optional(),
    frequency: z.enum(CouponFrequency),
    frequencyDuration: z.string().optional(),
    reusable: z.boolean(),
    expiration: z.enum(CouponExpiration),
    expirationAt: z.string().optional(),
    hasPlanLimit: z.boolean(),
    limitPlansList: z.array(planSchema),
    hasBillableMetricLimit: z.boolean(),
    limitBillableMetricsList: z.array(billableMetricSchema),
    hasFeeTypeLimit: z.boolean(),
    limitFeeTypesList: z.array(z.enum(CouponLimitationFeeTypesEnum)),
  })
  // Validate amountCents when couponType is FixedAmount
  .refine(
    (data) => {
      if (data.couponType !== CouponTypeEnum.FixedAmount) {
        return true
      }

      if (data.amountCents === undefined || data.amountCents === '') {
        return false
      }

      const amount = Number(data.amountCents)

      if (isNaN(amount)) {
        return false
      }

      return amount >= 0.001
    },
    {
      message: 'text_632d68358f1fedc68eed3e91',
      path: ['amountCents'],
    },
  )
  // Validate percentageRate when couponType is Percentage
  .refine(
    (data) => {
      if (data.couponType !== CouponTypeEnum.Percentage) {
        return true
      }

      if (data.percentageRate === undefined || data.percentageRate === '') {
        return false
      }

      const rate = Number(data.percentageRate)

      if (isNaN(rate)) {
        return false
      }

      return rate >= 0.001
    },
    {
      message: 'text_633445d00315a713775f02a6',
      path: ['percentageRate'],
    },
  )
  // Validate frequencyDuration when frequency is Recurring
  .refine(
    (data) => {
      if (data.frequency !== CouponFrequency.Recurring) {
        return true
      }

      if (data.frequencyDuration === undefined || data.frequencyDuration === '') {
        return false
      }

      const duration = Number(data.frequencyDuration)

      if (isNaN(duration)) {
        return false
      }

      return duration >= 1
    },
    {
      message: 'text_63314cfeb607e57577d894c9',
      path: ['frequencyDuration'],
    },
  )
  // Validate expirationAt when expiration is TimeLimit
  .refine((data) => data.expiration !== CouponExpiration.TimeLimit || !!data.expirationAt, {
    message: COUPON_EXPIRATION_REQUIRED_ERROR,
    path: ['expirationAt'],
  })
  .superRefine((data, ctx) => {
    if (data.expiration === CouponExpiration.TimeLimit) {
      addUnparseableDateIssue(ctx, data.expirationAt, ['expirationAt'])
    }
  })
  .refine(
    (data) => {
      if (data.expiration !== CouponExpiration.TimeLimit || !data.expirationAt) {
        return true
      }

      if (!DateTime.fromISO(data.expirationAt).isValid) {
        return true
      }

      return DateTime.fromISO(data.expirationAt) >= getCouponMinExpirationDate()
    },
    {
      message: COUPON_EXPIRATION_PAST_ERROR,
      path: ['expirationAt'],
    },
  )
  // Validate limitPlansList when hasPlanLimit is true
  .refine((data) => !data.hasPlanLimit || data.limitPlansList.length > 0, {
    message: COUPON_LIMIT_REQUIRED_ERROR,
    path: ['limitPlansList'],
  })
  // Validate limitBillableMetricsList when hasBillableMetricLimit is true
  .refine((data) => !data.hasBillableMetricLimit || data.limitBillableMetricsList.length > 0, {
    message: COUPON_LIMIT_REQUIRED_ERROR,
    path: ['limitBillableMetricsList'],
  })
  // Validate limitFeeTypesList when hasFeeTypeLimit is true
  .refine((data) => !data.hasFeeTypeLimit || data.limitFeeTypesList.length > 0, {
    message: COUPON_LIMIT_REQUIRED_ERROR,
    path: ['limitFeeTypesList'],
  })

export type CouponFormValues = z.infer<typeof couponValidationSchema>

export const emptyCouponDefaultValues: CouponFormValues = {
  name: '',
  code: '',
  description: '',
  couponType: CouponTypeEnum.FixedAmount,
  amountCents: undefined,
  amountCurrency: CurrencyEnum.Usd,
  percentageRate: undefined,
  frequency: CouponFrequency.Once,
  frequencyDuration: undefined,
  reusable: true,
  expiration: CouponExpiration.NoExpiration,
  expirationAt: undefined,
  hasPlanLimit: false,
  limitPlansList: [],
  hasBillableMetricLimit: false,
  limitBillableMetricsList: [],
  hasFeeTypeLimit: false,
  limitFeeTypesList: [],
}
