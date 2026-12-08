import { useEffect } from 'react'

import { addToast, envGlobalVar } from '~/core/apolloClient'
import { activateBillingAccount } from '~/core/utils/billingAccounts'
import { OrganizationActivationStatusEnum, OrganizationEnvironmentEnum } from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'

// Module scope, not a ref: OrganizationLayout remounts on routes outside it, and Activate runs once per app load.
const attemptedOrganizationIds = new Set<string>()

export const markProductionActivationAttempted = (organizationId: string): void => {
  attemptedOrganizationIds.add(organizationId)
}

export const useActivatePendingProductionOrganizations = (): void => {
  const { currentUser, refetchCurrentUserInfos } = useCurrentUser()

  useEffect(() => {
    if (!currentUser || !envGlobalVar().billingAccountsUrl) return

    currentUser.memberships.forEach(({ organization }) => {
      const isPendingProduction =
        organization.accessibleByCurrentSession &&
        organization.environment === OrganizationEnvironmentEnum.Production &&
        organization.activationStatus === OrganizationActivationStatusEnum.PendingPaymentMethod

      if (!isPendingProduction || attemptedOrganizationIds.has(organization.id)) return

      markProductionActivationAttempted(organization.id)

      activateBillingAccount(organization.id).then(
        async ({ isActive }) => {
          if (!isActive) return

          await refetchCurrentUserInfos().catch(() => undefined)
          addToast({ severity: 'success', translateKey: 'text_1795423996044mbp29b5w9nn' })
        },
        () => undefined,
      )
    })
  }, [currentUser, refetchCurrentUserInfos])
}
