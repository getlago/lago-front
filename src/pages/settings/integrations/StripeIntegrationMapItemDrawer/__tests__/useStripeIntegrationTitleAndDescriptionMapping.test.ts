import { renderHook } from '@testing-library/react'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'

import { StripeIntegrationMapItemDrawerProps } from '../types'
import { useStripeIntegrationTitleAndDescriptionMapping } from '../useStripeIntegrationTitleAndDescriptionMapping'

// Echoes the key and its interpolations, so each assertion names the copy and the values it got.
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data?: Record<string, string>) =>
      data ? `${key}(${Object.values(data).join(',')})` : key,
  }),
}))

const STRIPE_NAME_KEY = 'text_62b1edddbf5f461ab971277d'

const drawerProps = (
  type: MappableTypeEnum | MappingTypeEnum,
): StripeIntegrationMapItemDrawerProps => ({
  type,
  integrationId: 'invoicing-id',
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: null,
      itemExternalId: null,
      itemExternalName: undefined,
      itemExternalCode: undefined,
      lagoMappableId: 'product-1',
      lagoMappableName: 'API calls',
    },
  },
})

const getTitleAndDescription = (props: StripeIntegrationMapItemDrawerProps | undefined) => {
  const { result } = renderHook(() => useStripeIntegrationTitleAndDescriptionMapping())

  return result.current.getTitleAndDescription(props)
}

describe('useStripeIntegrationTitleAndDescriptionMapping', () => {
  it('names Stripe in the title and the description of the prepaid credits mapping', () => {
    expect(getTitleAndDescription(drawerProps(MappingTypeEnum.PrepaidCredit))).toEqual({
      title: `text_6668821d94e4da4dfd8b3884(${STRIPE_NAME_KEY})`,
      description: `text_6668821d94e4da4dfd8b389a(${STRIPE_NAME_KEY})`,
    })
  })

  it('names the product and Stripe in the title of a product mapping', () => {
    expect(getTitleAndDescription(drawerProps(MappableTypeEnum.Product))).toEqual({
      title: `text_1791824479972csd47bqgz26(${STRIPE_NAME_KEY},API calls)`,
      description: `text_179182447997277lnl7262dw(${STRIPE_NAME_KEY})`,
    })
  })

  // Coupons, credit notes and add-ons are not sent to Stripe: the list has no row that opens them.
  it.each([MappingTypeEnum.Coupon, MappingTypeEnum.CreditNote, MappableTypeEnum.AddOn])(
    'gives no text for %s',
    (type) => {
      expect(getTitleAndDescription(drawerProps(type))).toEqual({ title: '', description: '' })
    },
  )

  it('gives no text before the drawer is opened', () => {
    expect(getTitleAndDescription(undefined)).toEqual({ title: '', description: '' })
  })
})
