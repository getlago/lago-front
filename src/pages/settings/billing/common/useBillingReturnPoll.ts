import { useEffect, useState } from 'react'

import { pollUntilCondition } from '~/core/utils/pollUntilCondition'

export const BILLING_RETURN_POLL_INTERVAL_MS = 2_000
export const BILLING_RETURN_POLL_ATTEMPTS = 15

export type BillingReturnPollStatus = 'idle' | 'polling' | 'arrived' | 'timedOut'

// `hasArrived` and `onEnd` must be stable references: a new one restarts the poll.
export const useBillingReturnPoll = <Intent extends { organizationId: string }>(
  intent: Intent | null,
  hasArrived: (organizationId: string, intent: Intent) => Promise<boolean>,
  onEnd: () => void,
): BillingReturnPollStatus => {
  const [status, setStatus] = useState<BillingReturnPollStatus>(intent ? 'polling' : 'idle')

  useEffect(() => {
    if (!intent) return

    const controller = new AbortController()

    void pollUntilCondition(
      () => hasArrived(intent.organizationId, intent).catch(() => false),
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
  }, [intent, hasArrived, onEnd])

  return intent ? status : 'idle'
}
