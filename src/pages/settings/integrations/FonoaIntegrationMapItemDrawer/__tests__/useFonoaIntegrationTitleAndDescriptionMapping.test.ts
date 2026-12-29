import { renderHook } from '@testing-library/react'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'

import { FonoaIntegrationMapItemDrawerProps } from '../types'
import { useFonoaIntegrationTitleAndDescriptionMapping } from '../useFonoaIntegrationTitleAndDescriptionMapping'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, data?: Record<string, string>) =>
      data ? `${key}(${Object.values(data).join(',')})` : key,
  }),
}))

const FONOA = 'text_1797889460615oax2kituk62'

const drawerProps = (
  type: MappableTypeEnum | MappingTypeEnum,
): FonoaIntegrationMapItemDrawerProps => ({
  type,
  integrationId: 'integration-1',
  billingEntities: [{ id: null, key: 'default', name: 'Default' }],
  itemMappings: {
    default: {
      itemId: null,
      itemExternalId: null,
      itemExternalName: undefined,
      lagoMappableId: 'mappable-1',
      lagoMappableName: 'API calls',
    },
  },
})

const getTitleAndDescription = (
  props: FonoaIntegrationMapItemDrawerProps | undefined,
  type: MappableTypeEnum | MappingTypeEnum | undefined,
) => {
  const { result } = renderHook(() => useFonoaIntegrationTitleAndDescriptionMapping())

  return result.current.getTitleAndDescription(props, type)
}

describe('useFonoaIntegrationTitleAndDescriptionMapping', () => {
  describe('GIVEN no drawer data', () => {
    it('THEN should return an empty title and description', () => {
      expect(getTitleAndDescription(undefined, MappingTypeEnum.FallbackItem)).toEqual({
        title: '',
        description: '',
      })
    })
  })

  describe('GIVEN a mapping type', () => {
    it.each([
      [
        MappingTypeEnum.FallbackItem,
        'text_6630e51df0a194013daea61f',
        `text_1797889460615kjy2yamdr2r(${FONOA})`,
      ],
      [
        MappingTypeEnum.MinimumCommitment,
        `text_6668821d94e4da4dfd8b3822(${FONOA})`,
        `text_6668821d94e4da4dfd8b382e(${FONOA})`,
      ],
      [
        MappingTypeEnum.PrepaidCredit,
        `text_6668821d94e4da4dfd8b3884(${FONOA})`,
        `text_6668821d94e4da4dfd8b389a(${FONOA})`,
      ],
      [
        MappingTypeEnum.SubscriptionFee,
        `text_666886c73a2ea34eb2aa3e33(${FONOA})`,
        `text_666886c73a2ea34eb2aa3e34(${FONOA})`,
      ],
      [
        MappableTypeEnum.AddOn,
        `text_6668821d94e4da4dfd8b3820(API calls,${FONOA})`,
        `text_6668821d94e4da4dfd8b382c(${FONOA})`,
      ],
      [
        MappableTypeEnum.BillableMetric,
        `text_6668821d94e4da4dfd8b3824(API calls,${FONOA})`,
        `text_17978894606155cb2ht7zabb(${FONOA})`,
      ],
      [
        MappableTypeEnum.Product,
        `text_1791824479972csd47bqgz26(API calls,${FONOA})`,
        `text_179182447997277lnl7262dw(${FONOA})`,
      ],
    ])('THEN %s should get its Fonoa title and description', (type, title, description) => {
      expect(getTitleAndDescription(drawerProps(type), type)).toEqual({ title, description })
    })

    it('THEN a type Fonoa does not map should get an empty title and description', () => {
      expect(
        getTitleAndDescription(drawerProps(MappingTypeEnum.Coupon), MappingTypeEnum.Coupon),
      ).toEqual({ title: '', description: '' })
    })
  })
})
