import { startBillingAccount } from '~/core/utils/billingAccounts'
import { openStripeCheckout } from '~/core/utils/openStripeCheckout'

type StartProductionCheckout = (args: {
  organizationId: string
  sandboxOrganizationId: string
  returnPath?: string
}) => Promise<{ isRedirecting: boolean }>

export const startProductionCheckout: StartProductionCheckout = async ({
  organizationId,
  sandboxOrganizationId,
  returnPath,
}) => {
  const { checkoutUrl } = await startBillingAccount({ organizationId, sandboxOrganizationId })

  if (!checkoutUrl) return { isRedirecting: false }

  if (returnPath) window.history.replaceState(null, '', returnPath)
  openStripeCheckout(checkoutUrl)

  return { isRedirecting: true }
}
