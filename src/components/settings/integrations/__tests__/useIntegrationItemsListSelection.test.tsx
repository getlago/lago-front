import { renderHook } from '@testing-library/react'
import { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'

import { FeatureFlagEnum } from '~/generated/graphql'

import { useIntegrationItemsListSelection } from '../useIntegrationItemsListSelection'

let mockFeatureFlags: FeatureFlagEnum[] = []

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    loading: false,
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockFeatureFlags.includes(flag),
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ loading: false }),
}))

const wrapper = ({ children }: { children: ReactNode }): JSX.Element => (
  <MemoryRouter>{children}</MemoryRouter>
)

describe('useIntegrationItemsListSelection', () => {
  describe('GIVEN the organization feature flags', () => {
    it.each([
      {
        flags: [FeatureFlagEnum.ProductCatalog, FeatureFlagEnum.CatalogWallets],
        expected: true,
      },
      { flags: [FeatureFlagEnum.ProductCatalog], expected: false },
      { flags: [FeatureFlagEnum.CatalogWallets], expected: false },
      { flags: [], expected: false },
    ])(
      'THEN canViewPrepaidCreditMapping should be $expected WHEN flags are $flags',
      ({ flags, expected }) => {
        mockFeatureFlags = flags

        const { result } = renderHook(() => useIntegrationItemsListSelection(), { wrapper })

        expect(result.current.canViewPrepaidCreditMapping).toBe(expected)
      },
    )
  })
})
