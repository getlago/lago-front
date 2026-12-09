import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

import { envGlobalVar } from '~/core/apolloClient'
import { checkBillingAccount } from '~/core/utils/billingAccounts'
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

// Module scope, shared by the nav item and the page: a found account is checked once per
// organization per app load, a refusal again on the next mount, as the account may come later.
const accountChecks = new Map<string, AccountCheckState>()
const listeners = new Set<() => void>()

const isRecheckable = (check: AccountCheckState | undefined): boolean =>
  check === undefined || check === 'missing' || check === 'not_admin'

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
  organization,
  roles,
}: {
  organization: Pick<MainOrganizationInfosFragment, 'selfServe' | 'environment'> | undefined
  roles: string[] | undefined
}): Exclude<BillingPageGate, { status: 'allowed' | 'unavailable' }> | 'eligible' => {
  const { billingAccountsUrl } = envGlobalVar()

  if (!billingAccountsUrl) return { status: 'refused', reason: 'organization' }
  if (!organization) return { status: 'loading' }
  if (
    !organization.selfServe ||
    organization.environment !== OrganizationEnvironmentEnum.Production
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
    organization,
    roles: currentMembership?.roles,
  })
  const accountCheck = useSyncExternalStore(subscribe, () =>
    organizationId ? accountChecks.get(organizationId) : undefined,
  )
  const [recheckedOrganizationId, setRecheckedOrganizationId] = useState<string>()

  useEffect(() => {
    if (eligibility !== 'eligible' || !organizationId) return
    if (!isRecheckable(accountChecks.get(organizationId))) return

    startAccountCheck(organizationId)
    setRecheckedOrganizationId(organizationId)
  }, [eligibility, organizationId])

  const retry = useCallback(() => {
    if (organizationId) startAccountCheck(organizationId)
  }, [organizationId])

  if (eligibility !== 'eligible') return eligibility
  // A refusal cached by an earlier mount would redirect before this mount's recheck answers.
  if (isRecheckable(accountCheck) && recheckedOrganizationId !== organizationId) {
    return { status: 'loading' }
  }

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
