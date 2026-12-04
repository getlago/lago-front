import { useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { createBillingPaymentMethodCheckoutUrl } from '../common/billingApi'

const CHECKOUT_FAILED_TOAST_KEY = 'text_1796405859947dbe2udb8rkg'

// Add a payment method leaves for Stripe Checkout in the same tab; the button keeps loading until
// the browser leaves the page.
export const useAddBillingPaymentMethod = (): {
  isOpeningCheckout: boolean
  addPaymentMethod: () => Promise<void>
} => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [isOpeningCheckout, setIsOpeningCheckout] = useState(false)

  const addPaymentMethod = async (): Promise<void> => {
    if (!organizationId) return

    setIsOpeningCheckout(true)

    let checkoutUrl: string

    try {
      checkoutUrl = await createBillingPaymentMethodCheckoutUrl(organizationId)
    } catch {
      setIsOpeningCheckout(false)
      addToast({ severity: 'danger', translateKey: CHECKOUT_FAILED_TOAST_KEY })

      return
    }

    // A page restored from the back-forward cache would keep the button loading forever.
    window.addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) window.location.reload()
      },
      { once: true },
    )
    window.location.assign(checkoutUrl)
  }

  return { isOpeningCheckout, addPaymentMethod }
}
