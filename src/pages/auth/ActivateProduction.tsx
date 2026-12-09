import { useEffect, useRef, useState } from 'react'
import { generatePath } from 'react-router'

import { Spinner } from '~/components/designSystem/Spinner'
import { addToast } from '~/core/apolloClient'
import { BillingSettingsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { BILLING_SETTINGS_TAB_ROUTE, HOME_ROUTE, useNavigate } from '~/core/router'
import { activateBillingAccount } from '~/core/utils/billingAccounts'
import { BillingReturnIntent, takeBillingReturnIntent } from '~/core/utils/billingReturnIntent'
import {
  CurrentUserInfosFragment,
  OrganizationActivationStatusEnum,
  OrganizationEnvironmentEnum,
} from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { ProductionActivationLoader } from '~/layouts/PendingOrganizationShell'
import { markProductionActivationAttempted } from '~/layouts/useActivatePendingProductionOrganizations'

type MembershipOrganization = CurrentUserInfosFragment['memberships'][number]['organization']

const BILLING_RETURN_TABS: Record<BillingReturnIntent['kind'], BillingSettingsTabsOptionsEnum> = {
  addCard: BillingSettingsTabsOptionsEnum.settings,
  payInvoice: BillingSettingsTabsOptionsEnum.plan,
}

const findBillingReturnSlug = (
  memberships: MembershipOrganization[],
  billingReturn: BillingReturnIntent | null,
): string | undefined => {
  if (!billingReturn) return undefined

  return memberships.find(
    (organization) =>
      organization.id === billingReturn.organizationId && organization.accessibleByCurrentSession,
  )?.slug
}

const ActivateProduction = (): JSX.Element => {
  const navigate = useNavigate()
  const { currentUser, refetchCurrentUserInfos } = useCurrentUser()
  const [activatingOrganization, setActivatingOrganization] = useState<MembershipOrganization>()
  const hasStartedRef = useRef(false)

  useEffect(() => {
    if (hasStartedRef.current) return

    hasStartedRef.current = true

    const openBilling = (intent: BillingReturnIntent, slug: string): void => {
      const billingPath = generatePath(BILLING_SETTINGS_TAB_ROUTE, {
        tab: BILLING_RETURN_TABS[intent.kind],
      })

      navigate(`/${slug}${billingPath}`, {
        replace: true,
        skipSlugPrepend: true,
        state: { billingReturn: intent },
      })
    }

    const activate = async (billingReturn: BillingReturnIntent | null): Promise<void> => {
      let memberships: MembershipOrganization[]

      try {
        // The cached `currentUser` is persisted with a delay, so it can predate the signup.
        const { data } = await refetchCurrentUserInfos()

        memberships = data.currentUser.memberships.map(({ organization }) => organization)
      } catch {
        // The organization a Billing checkout was left from predates it, so the cached user knows it.
        const cachedBillingSlug = findBillingReturnSlug(
          (currentUser?.memberships ?? [])
            .map(({ organization }) => organization)
            .filter(
              ({ activationStatus }) =>
                activationStatus !== OrganizationActivationStatusEnum.PendingPaymentMethod,
            ),
          billingReturn,
        )

        if (billingReturn && cachedBillingSlug) {
          openBilling(billingReturn, cachedBillingSlug)

          return
        }

        navigate(HOME_ROUTE, { replace: true })

        return
      }

      const productionOrganization = memberships.find(
        (organization) =>
          organization.accessibleByCurrentSession &&
          organization.environment === OrganizationEnvironmentEnum.Production &&
          organization.activationStatus === OrganizationActivationStatusEnum.PendingPaymentMethod,
      )

      const billingSlug = findBillingReturnSlug(memberships, billingReturn)
      // An intent left over from a checkout the user backed out of, in the organization waiting for
      // a card or its sandbox, means this return is that organization's card checkout.
      const isActivationReturn =
        !!productionOrganization &&
        !!billingReturn &&
        [productionOrganization.id, productionOrganization.sandboxOrganization?.id].includes(
          billingReturn.organizationId,
        )

      if (billingReturn && billingSlug && !isActivationReturn) {
        openBilling(billingReturn, billingSlug)

        return
      }

      if (!productionOrganization) {
        navigate(HOME_ROUTE, { replace: true })

        return
      }

      const sandboxSlug = memberships.find(
        (organization) =>
          organization.id === productionOrganization.sandboxOrganization?.id &&
          organization.accessibleByCurrentSession,
      )?.slug
      const openSandbox = (): void => {
        navigate(sandboxSlug ? `/${sandboxSlug}` : HOME_ROUTE, {
          replace: true,
          skipSlugPrepend: true,
        })
      }

      markProductionActivationAttempted(productionOrganization.id)
      setActivatingOrganization(productionOrganization)

      const isActive = await activateBillingAccount(productionOrganization.id).then(
        (result) => result.isActive,
        () => false,
      )

      if (!isActive) {
        openSandbox()

        return
      }

      // Already active: if this read fails, the pending shell refetches `currentUser` on mount.
      await refetchCurrentUserInfos().catch(() => undefined)
      addToast({ severity: 'success', translateKey: 'text_1795423996044mbp29b5w9nn' })
      navigate(`/${productionOrganization.slug}`, { replace: true, skipSlugPrepend: true })
    }

    void activate(takeBillingReturnIntent())
  }, [currentUser, navigate, refetchCurrentUserInfos])

  if (activatingOrganization) {
    return <ProductionActivationLoader organization={activatingOrganization} />
  }

  return <Spinner />
}

export default ActivateProduction
