import { CouponLimitationFeeTypesEnum } from '~/generated/graphql'

export const COUPON_LIMITATION_FEE_TYPES: CouponLimitationFeeTypesEnum[] = [
  CouponLimitationFeeTypesEnum.Subscription,
  CouponLimitationFeeTypesEnum.Charge,
  CouponLimitationFeeTypesEnum.FixedCharge,
]

export const COUPON_LIMITATION_FEE_TYPE_LABEL_KEYS: Record<CouponLimitationFeeTypesEnum, string> = {
  [CouponLimitationFeeTypesEnum.Subscription]: 'text_6630e3210c13c500cd398ea2',
  [CouponLimitationFeeTypesEnum.Charge]: 'text_1748441354191rj96qhw3twa',
  [CouponLimitationFeeTypesEnum.FixedCharge]: 'text_1787723331045u6dbfhsdn6n',
}
