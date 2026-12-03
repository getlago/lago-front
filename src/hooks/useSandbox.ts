import { useLocation } from '~/core/router'
import { getCounterpartPath } from '~/core/router/utils/counterpartPath'
import { OrganizationEnvironmentEnum } from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

type UseSandbox = () => {
  isSandbox: boolean
  isLoading: boolean
  productionPath: string | null
}

export const useSandbox: UseSandbox = () => {
  const { organization } = useOrganizationInfos()
  const { strippedPathname, search } = useLocation()
  const { currentUser } = useCurrentUser()

  const isSandbox = organization?.environment === OrganizationEnvironmentEnum.Sandbox
  // Not Apollo's `loading`: it is false while the query is skipped and true during a refetch
  // that still holds the organization. Only an unknown organization leaves the environment open.
  const isLoading = !organization
  const production = organization?.productionOrganization
  const isProductionAccessible = !!currentUser?.memberships.find(
    (membership) => membership.organization.id === production?.id,
  )?.organization.accessibleByCurrentSession

  if (!isSandbox || !production || !isProductionAccessible) {
    return { isSandbox, isLoading, productionPath: null }
  }

  return {
    isSandbox,
    isLoading,
    productionPath: getCounterpartPath({ targetSlug: production.slug, strippedPathname, search }),
  }
}
