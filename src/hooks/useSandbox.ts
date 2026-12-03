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
  const { organization, loading } = useOrganizationInfos()
  const { strippedPathname, search } = useLocation()
  const { currentUser } = useCurrentUser()

  const isSandbox = organization?.environment === OrganizationEnvironmentEnum.Sandbox
  const isLoading = !!loading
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
