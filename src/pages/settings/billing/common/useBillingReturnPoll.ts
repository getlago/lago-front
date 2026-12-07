import { useEffect, useState } from 'react'

import { pollUntilCondition } from '~/core/utils/pollUntilCondition'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

// The billing org learns about a new card or a payment from Stripe's webhook, in a background job.
export const BILLING_RETURN_POLL_INTERVAL_MS = 2_000
export const BILLING_RETURN_POLL_ATTEMPTS = 15

export type BillingReturnPollStatus = 'idle' | 'polling' | 'arrived' | 'timedOut'

// `hasArrived` and `onEnd` must be stable references: a new one restarts the poll.
export const useBillingReturnPoll = <Intent>(
  intent: Intent | null,
  hasArrived: (organizationId: string, intent: Intent) => Promise<boolean>,
  onEnd: () => void,
): BillingReturnPollStatus => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [status, setStatus] = useState<BillingReturnPollStatus>(intent ? 'polling' : 'idle')

  useEffect(() => {
    if (!intent || !organizationId) return

    const controller = new AbortController()

    pollUntilCondition(
      () => hasArrived(organizationId, intent).catch(() => false),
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
  }, [intent, organizationId, hasArrived, onEnd])

  return status
}
