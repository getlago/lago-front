import { useRef, useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import {
  createBillingInvoicePaymentUrl,
  hasBillingAccountsValidationError,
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
  isPayingInvoice: (invoiceId: string) => boolean
} => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null)
  // The state updates on the next render: a second click before it must not ask for a second link.
  const isPaying = useRef(false)

  const payInvoice = async ({ lago_id: lagoId, number }: BillingInvoice): Promise<void> => {
    if (!organizationId || isPaying.current) return

    isPaying.current = true
    setPayingInvoiceId(lagoId)

    let paymentUrl: string

    try {
      paymentUrl = await createBillingInvoicePaymentUrl(organizationId, lagoId)
    } catch (error) {
      isPaying.current = false
      setPayingInvoiceId(null)
      addToast({ severity: 'danger', translateKey: PAYMENT_FAILED_TOAST_KEY })

      if (hasBillingAccountsValidationError(error, 'base', 'invoice_not_payable')) {
        onNotPayable()
      }

      return
    }

    // The row stays loading while the browser leaves for Stripe Checkout.
    openStripeCheckout(paymentUrl, {
      kind: 'payInvoice',
      organizationId,
      invoiceId: lagoId,
      invoiceNumber: number,
    })
  }

  const isPayingInvoice = (invoiceId: string): boolean => payingInvoiceId === invoiceId

  return { payInvoice, isPayingInvoice }
}
