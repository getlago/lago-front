import { renderHook } from '@testing-library/react'

import { FeatureFlagEnum, MappingTypeEnum } from '~/generated/graphql'

import { useTaxIntegrationDefaultItems } from '../useTaxIntegrationDefaultItems'

let mockFeatureFlags: FeatureFlagEnum[] = []

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockFeatureFlags.includes(flag),
  }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const getMappingTypes = (canViewLegacyMappings: boolean): Array<string> => {
  const { result } = renderHook(() =>
    useTaxIntegrationDefaultItems({ defaultItems: [], canViewLegacyMappings }),
  )

  return result.current.map(({ mappingType }) => mappingType)
}

describe('useTaxIntegrationDefaultItems', () => {
  describe('GIVEN the organization feature flags', () => {
    it.each([
      {
        flags: [FeatureFlagEnum.ProductCatalog, FeatureFlagEnum.CatalogWallets],
        canViewLegacyMappings: false,
        expected: [MappingTypeEnum.FallbackItem, MappingTypeEnum.PrepaidCredit],
      },
      {
        flags: [FeatureFlagEnum.ProductCatalog],
        canViewLegacyMappings: false,
        expected: [MappingTypeEnum.FallbackItem],
      },
      {
        flags: [FeatureFlagEnum.CatalogWallets],
        canViewLegacyMappings: true,
        expected: [
          MappingTypeEnum.FallbackItem,
          MappingTypeEnum.SubscriptionFee,
          MappingTypeEnum.MinimumCommitment,
        ],
      },
      {
        flags: [],
        canViewLegacyMappings: true,
        expected: [
          MappingTypeEnum.FallbackItem,
          MappingTypeEnum.SubscriptionFee,
          MappingTypeEnum.MinimumCommitment,
        ],
      },
    ])(
      'THEN should return $expected WHEN flags are $flags and canViewLegacyMappings is $canViewLegacyMappings',
      ({ flags, canViewLegacyMappings, expected }) => {
        mockFeatureFlags = flags

        expect(getMappingTypes(canViewLegacyMappings)).toEqual(expected)
      },
    )
  })
})
