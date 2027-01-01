import { renderHook } from '@testing-library/react'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'

import { useStripeIntegrationTitleAndDescriptionMapping } from '../useStripeIntegrationTitleAndDescriptionMapping'

// Echoes the key and its interpolations, so each assertion names the copy and the values it got.
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data?: Record<string, string>) =>
      data ? `${key}(${Object.values(data).join(',')})` : key,
  }),
}))

const STRIPE_NAME_KEY = 'text_62b1edddbf5f461ab971277d'

const getTitleAndDescription = (formType: MappableTypeEnum | MappingTypeEnum | undefined) => {
  const { result } = renderHook(() => useStripeIntegrationTitleAndDescriptionMapping())

  return result.current.getTitleAndDescription(formType)
}

describe('useStripeIntegrationTitleAndDescriptionMapping', () => {
  it('names Stripe in the title and the description of the prepaid credits mapping', () => {
    expect(getTitleAndDescription(MappingTypeEnum.PrepaidCredit)).toEqual({
      title: `text_6668821d94e4da4dfd8b3884(${STRIPE_NAME_KEY})`,
      description: `text_6668821d94e4da4dfd8b389a(${STRIPE_NAME_KEY})`,
    })
  })

  // Coupons and credit notes are not sent to Stripe: the list has no row that opens them.
  it.each([MappingTypeEnum.Coupon, MappingTypeEnum.CreditNote, MappableTypeEnum.AddOn, undefined])(
    'gives no text for %s',
    (formType) => {
      expect(getTitleAndDescription(formType)).toEqual({ title: '', description: '' })
    },
  )
})
