import { useRef, useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { createBillingPaymentMethodCheckoutUrl } from '../common/billingApi'
import { openStripeCheckout } from '../common/openStripeCheckout'

const CHECKOUT_FAILED_TOAST_KEY = 'text_1796405859947dbe2udb8rkg'

export const useAddBillingPaymentMethod = (): {
  isOpeningCheckout: boolean
  addPaymentMethod: (paymentMethodIds: string[]) => Promise<void>
} => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [isOpeningCheckout, setIsOpeningCheckout] = useState(false)
  // State updates too late to stop a fast double click from asking for two checkouts.
  const isOpening = useRef(false)

  const addPaymentMethod = async (paymentMethodIds: string[]): Promise<void> => {
    if (!organizationId || isOpening.current) return

    isOpening.current = true
    setIsOpeningCheckout(true)

    let checkoutUrl: string

    try {
      checkoutUrl = await createBillingPaymentMethodCheckoutUrl(organizationId)
    } catch {
      isOpening.current = false
      setIsOpeningCheckout(false)
      addToast({ severity: 'danger', translateKey: CHECKOUT_FAILED_TOAST_KEY })

      return
    }

    openStripeCheckout(checkoutUrl, { kind: 'addCard', organizationId, paymentMethodIds })
  }

  return { isOpeningCheckout, addPaymentMethod }
}
