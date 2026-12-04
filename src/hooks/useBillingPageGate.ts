import { useCallback, useEffect, useSyncExternalStore } from 'react'

import { envGlobalVar } from '~/core/apolloClient'
import { checkBillingAccount, isBillingAccountsFixturesModeOn } from '~/core/utils/billingAccounts'
import { MainOrganizationInfosFragment, OrganizationEnvironmentEnum } from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

export type BillingPageRefusal = 'organization' | 'role'

export type BillingPageGate =
  | { status: 'loading' }
  | { status: 'allowed' }
  | { status: 'refused'; reason: BillingPageRefusal }
  | { status: 'unavailable'; retry: () => void }

type AccountCheckState = 'pending' | 'found' | 'missing' | 'not_admin' | 'failed'

// Module scope, shared by the nav item and the page: one show call per organization per app load.
const accountChecks = new Map<string, AccountCheckState>()
const listeners = new Set<() => void>()

const setAccountCheck = (organizationId: string, check: AccountCheckState): void => {
  accountChecks.set(organizationId, check)
  listeners.forEach((listener) => listener())
}

const startAccountCheck = (organizationId: string): void => {
  setAccountCheck(organizationId, 'pending')
  checkBillingAccount(organizationId).then(
    (check) => setAccountCheck(organizationId, check),
    () => setAccountCheck(organizationId, 'failed'),
  )
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

export const __resetBillingAccountChecksForTests = (): void => {
  accountChecks.clear()
}

// billing-accounts compares role names case-insensitively.
const isAdmin = (roles: string[]): boolean => roles.some((role) => role.toLowerCase() === 'admin')

const getEligibility = ({
  isFixturesMode,
  organization,
  roles,
}: {
  isFixturesMode: boolean
  organization: Pick<MainOrganizationInfosFragment, 'selfServe' | 'environment'> | undefined
  roles: string[] | undefined
}): Exclude<BillingPageGate, { status: 'allowed' | 'unavailable' }> | 'eligible' => {
  const { selfServeEnabled, billingAccountsUrl } = envGlobalVar()

  if (!isFixturesMode && (!selfServeEnabled || !billingAccountsUrl)) {
    return { status: 'refused', reason: 'organization' }
  }
  if (!organization) return { status: 'loading' }
  if (
    !isFixturesMode &&
    (!organization.selfServe || organization.environment !== OrganizationEnvironmentEnum.Production)
  ) {
    return { status: 'refused', reason: 'organization' }
  }
  if (!roles) return { status: 'loading' }
  if (!isAdmin(roles)) return { status: 'refused', reason: 'role' }

  return 'eligible'
}

export const useBillingPageGate = (): BillingPageGate => {
  const { organization } = useOrganizationInfos()
  const { currentMembership } = useCurrentUser()
  const organizationId = organization?.id
  const eligibility = getEligibility({
    isFixturesMode: isBillingAccountsFixturesModeOn(),
    organization,
    roles: currentMembership?.roles,
  })
  const accountCheck = useSyncExternalStore(subscribe, () =>
    organizationId ? accountChecks.get(organizationId) : undefined,
  )

  useEffect(() => {
    if (eligibility !== 'eligible' || !organizationId || accountChecks.has(organizationId)) return

    startAccountCheck(organizationId)
  }, [eligibility, organizationId])

  const retry = useCallback(() => {
    if (organizationId) startAccountCheck(organizationId)
  }, [organizationId])

  if (eligibility !== 'eligible') return eligibility

  switch (accountCheck) {
    case 'found':
      return { status: 'allowed' }
    case 'missing':
      return { status: 'refused', reason: 'organization' }
    case 'not_admin':
      return { status: 'refused', reason: 'role' }
    case 'failed':
      return { status: 'unavailable', retry }
    default:
      return { status: 'loading' }
  }
}
