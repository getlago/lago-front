import { isFeatureFlagActive } from '~/core/utils/featureFlags'
import { isUsageGovernanceEnabled } from '~/core/utils/usageGovernance'
import { FeatureFlagEnum, MainOrganizationInfosFragment } from '~/generated/graphql'

import { CustomRouteObject, OrganizationCapability } from '../types'

type FeatureFlagGate = Pick<
  CustomRouteObject,
  'featureFlag' | 'hiddenWithFeatureFlag' | 'revealedByLocalFeatureFlag'
>

const isRevealedLocally = (route: FeatureFlagGate): boolean =>
  !!route.revealedByLocalFeatureFlag && isFeatureFlagActive(route.revealedByLocalFeatureFlag)

const isRouteAvailable = (
  route: FeatureFlagGate,
  hasFeatureFlag: (flag: FeatureFlagEnum) => boolean,
): boolean => {
  if (route.featureFlag && !hasFeatureFlag(route.featureFlag)) return false
  if (
    route.hiddenWithFeatureFlag &&
    hasFeatureFlag(route.hiddenWithFeatureFlag) &&
    !isRevealedLocally(route)
  ) {
    return false
  }

  return true
}

const isRouteGatedByFeatureFlag = (route: FeatureFlagGate): boolean =>
  !!route.featureFlag || !!route.hiddenWithFeatureFlag

export const isRouteGated = (
  route: FeatureFlagGate &
    Pick<CustomRouteObject, 'requiresUsageGovernance' | 'organizationCapability'>,
): boolean =>
  isRouteGatedByFeatureFlag(route) ||
  !!route.requiresUsageGovernance ||
  !!route.organizationCapability

export type RouteGateOrganization = Pick<MainOrganizationInfosFragment, 'eventsStore'> &
  Partial<Pick<MainOrganizationInfosFragment, OrganizationCapability>>

export const isRouteUnlocked = ({
  route,
  hasFeatureFlag,
  organization,
}: {
  route: FeatureFlagGate &
    Pick<CustomRouteObject, 'requiresUsageGovernance' | 'organizationCapability'>
  hasFeatureFlag: (flag: FeatureFlagEnum) => boolean
  organization?: RouteGateOrganization
}): boolean => {
  if (!isRouteAvailable(route, hasFeatureFlag)) return false
  if (route.organizationCapability && !organization?.[route.organizationCapability]) return false
  if (!route.requiresUsageGovernance) return true

  return isUsageGovernanceEnabled({ organization, hasFeatureFlag })
}
