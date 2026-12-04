import { useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { openStripeCheckout } from '~/core/utils/openStripeCheckout'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import {
  BillingAccountsErrorCode,
  createBillingInvoicePaymentUrl,
  getBillingAccountsErrorCode,
} from '../common/billingApi'
import { BillingInvoice } from '../common/types'

const INVOICE_NOT_PAYABLE_TOAST_KEY = 'text_17964039123882dyaof2svhl'
const PAYMENT_BUSY_TOAST_KEY = 'text_1796403912388e8cx47nxmw8'
const PAYMENT_FAILED_TOAST_KEY = 'text_17964039123881fdbd3qfuiw'

const RETRYABLE_PAYMENT_CODES: ReadonlyArray<string | null> = [
  BillingAccountsErrorCode.tooManyProviderRequests,
  BillingAccountsErrorCode.concurrencyConflict,
]

export const isBillingInvoicePayable = ({ paymentStatus }: BillingInvoice): boolean =>
  paymentStatus === 'unpaid' || paymentStatus === 'overdue'

export const useBillingInvoicePayment = ({
  onNotPayable,
}: {
  onNotPayable: () => void
}): {
  payInvoice: (invoice: BillingInvoice) => Promise<void>
  isPayingInvoice: (invoiceId: string) => boolean
} => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null)

  const payInvoice = async ({ lagoId }: BillingInvoice): Promise<void> => {
    if (payingInvoiceId || !organizationId) return

    setPayingInvoiceId(lagoId)

    let paymentUrl: string

    try {
      paymentUrl = await createBillingInvoicePaymentUrl(organizationId, lagoId)
    } catch (error) {
      setPayingInvoiceId(null)

      const code = getBillingAccountsErrorCode(error)

      if (code === BillingAccountsErrorCode.invoiceNotPayable) {
        addToast({ severity: 'danger', translateKey: INVOICE_NOT_PAYABLE_TOAST_KEY })
        onNotPayable()

        return
      }

      addToast({
        severity: 'danger',
        translateKey: RETRYABLE_PAYMENT_CODES.includes(code)
          ? PAYMENT_BUSY_TOAST_KEY
          : PAYMENT_FAILED_TOAST_KEY,
      })

      return
    }

    openStripeCheckout(paymentUrl)
  }

  const isPayingInvoice = (invoiceId: string): boolean => payingInvoiceId === invoiceId

  return { payInvoice, isPayingInvoice }
}
