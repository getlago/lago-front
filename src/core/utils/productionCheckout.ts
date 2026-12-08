import { startBillingAccount } from '~/core/utils/billingAccounts'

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
  // A page restored from the back-forward cache would keep its pending state forever.
  window.addEventListener(
    'pageshow',
    (event) => {
      if (event.persisted) window.location.reload()
    },
    { once: true },
  )
  window.location.assign(checkoutUrl)

  return { isRedirecting: true }
}
