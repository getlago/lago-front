import { useEffect, useState } from 'react'

import { useLocation, useNavigate } from '~/core/router'
import { BillingReturnIntent, BillingReturnState } from '~/core/utils/billingReturnIntent'

type Kind = BillingReturnIntent['kind']

// Reads the Stripe return once, then drops it from the history entry so Back or Forward to this
// page does not start the poll again.
export const useBillingReturn = <K extends Kind>(
  kind: K,
): Extract<BillingReturnIntent, { kind: K }> | null => {
  const { pathname, search, hash, state } = useLocation<BillingReturnState>()
  const navigate = useNavigate()
  const [intent] = useState(() =>
    state?.billingReturn?.kind === kind
      ? (state.billingReturn as Extract<BillingReturnIntent, { kind: K }>)
      : null,
  )

  useEffect(() => {
    if (state?.billingReturn?.kind !== kind) return

    navigate({ pathname, search, hash }, { replace: true, state: null })
  }, [kind, state, pathname, search, hash, navigate])

  return intent
}
