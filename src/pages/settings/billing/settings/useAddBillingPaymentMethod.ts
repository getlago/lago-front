import { useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { openStripeCheckout } from '~/core/utils/openStripeCheckout'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { createBillingPaymentMethodCheckoutUrl } from '../common/billingApi'

const CHECKOUT_FAILED_TOAST_KEY = 'text_1796405859947dbe2udb8rkg'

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

    openStripeCheckout(checkoutUrl)
  }

  return { isOpeningCheckout, addPaymentMethod }
}
