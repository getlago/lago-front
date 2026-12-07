import { useEffect, useState } from 'react'

import { pollUntilCondition } from '~/core/utils/pollUntilCondition'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

// The billing org learns about a new card or a payment from Stripe's webhook, in a background job.
export const BILLING_RETURN_POLL_INTERVAL_MS = 2_000
export const BILLING_RETURN_POLL_ATTEMPTS = 15

export type BillingReturnPollStatus = 'idle' | 'polling' | 'arrived' | 'timedOut'

// `hasArrived` and `onEnd` must be stable references: a new one restarts the poll.
export const useBillingReturnPoll = <Intent extends { organizationId: string }>(
  intent: Intent | null,
  hasArrived: (organizationId: string, intent: Intent) => Promise<boolean>,
  onEnd: () => void,
): BillingReturnPollStatus => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [status, setStatus] = useState<BillingReturnPollStatus>(intent ? 'polling' : 'idle')
  // The intent belongs to the organization it was left from, not to one switched to since.
  const currentIntent =
    intent && (!organizationId || intent.organizationId === organizationId) ? intent : null

  useEffect(() => {
    if (!currentIntent) return

    const controller = new AbortController()

    pollUntilCondition(
      () => hasArrived(currentIntent.organizationId, currentIntent).catch(() => false),
      (arrived) => arrived,
      {
        maxAttempts: BILLING_RETURN_POLL_ATTEMPTS,
        pollInterval: BILLING_RETURN_POLL_INTERVAL_MS,
        signal: controller.signal,
      },
    ).then(({ conditionMet }) => {
      if (controller.signal.aborted) return

      setStatus(conditionMet ? 'arrived' : 'timedOut')
      onEnd()
    })

    return () => controller.abort()
  }, [currentIntent, hasArrived, onEnd])

  return currentIntent ? status : 'idle'
}
