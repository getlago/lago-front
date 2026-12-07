import { addToast } from '~/core/apolloClient'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import {
  BillingAccountsErrorCode,
  createBillingInvoicePaymentUrl,
  getBillingAccountsErrorCode,
} from '../common/billingApi'
import { openStripeCheckout } from '../common/openStripeCheckout'
import { BillingInvoice } from '../common/types'

const PAYMENT_FAILED_TOAST_KEY = 'text_17964039123881fdbd3qfuiw'

export const isBillingInvoicePayable = ({
  payment_status: paymentStatus,
}: BillingInvoice): boolean => paymentStatus === 'unpaid' || paymentStatus === 'overdue'

export const useBillingInvoicePayment = ({
  onNotPayable,
}: {
  onNotPayable: () => void
}): {
  payInvoice: (invoice: BillingInvoice) => Promise<void>
} => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id

  const payInvoice = async ({ lago_id: lagoId }: BillingInvoice): Promise<void> => {
    if (!organizationId) return

    let paymentUrl: string

    try {
      paymentUrl = await createBillingInvoicePaymentUrl(organizationId, lagoId)
    } catch (error) {
      addToast({ severity: 'danger', translateKey: PAYMENT_FAILED_TOAST_KEY })

      if (getBillingAccountsErrorCode(error) === BillingAccountsErrorCode.invoiceNotPayable) {
        onNotPayable()
      }

      return
    }

    openStripeCheckout(paymentUrl)
  }

  return { payInvoice }
}
