import { useEffect, useState } from 'react'

import { useLocation, useNavigate } from '~/core/router'
import { BillingReturnIntent, BillingReturnState } from '~/core/utils/billingReturnIntent'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

type Kind = BillingReturnIntent['kind']

type IntentOf<K extends Kind> = Extract<BillingReturnIntent, { kind: K }>

const isReturnOf = <K extends Kind>(
  intent: BillingReturnIntent | undefined,
  kind: K,
): intent is IntentOf<K> => intent?.kind === kind

// Reads the Stripe return once, then drops it from the history entry so Back or Forward to this
// page does not start the poll again.
export const useBillingReturn = <K extends Kind>(kind: K): IntentOf<K> | null => {
  const { pathname, search, hash, state } = useLocation<BillingReturnState>()
  const navigate = useNavigate()
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [intent] = useState(() => {
    const billingReturn = state?.billingReturn

    return isReturnOf(billingReturn, kind) ? billingReturn : null
  })

  useEffect(() => {
    if (!isReturnOf(state?.billingReturn, kind)) return

    navigate({ pathname, search, hash }, { replace: true, state: null })
  }, [kind, state, pathname, search, hash, navigate])

  // The return belongs to the organization it was left from, not to one switched to since.
  if (intent && organizationId && intent.organizationId !== organizationId) return null

  return intent
}
