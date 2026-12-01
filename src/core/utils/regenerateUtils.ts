import { generatePath } from 'react-router'

import {
  CUSTOMER_INVOICE_REGENERATE_ROUTE,
  VOID_CREATE_INVOICE_ROUTE,
  VOID_CREATE_WALLET_TOP_UP_ROUTE,
} from '~/core/router'
import { isOneOff, isPrepaidCredit } from '~/core/utils/invoiceUtils'
import { Invoice, InvoiceTypeEnum } from '~/generated/graphql'
import { CREATE_ACTIVE_WALLET_TOP_UP_ID } from '~/pages/wallet/topUp/constants'

export const regeneratePath = (invoice: Pick<Invoice, 'id' | 'invoiceType' | 'customer'>) => {
  if (isPrepaidCredit(invoice)) {
    return generatePath(VOID_CREATE_WALLET_TOP_UP_ROUTE, {
      walletId: CREATE_ACTIVE_WALLET_TOP_UP_ID,
      customerId: invoice?.customer?.id as string,
      voidedInvoiceId: invoice?.id,
    })
  }

  // Advance charges hold charge fees, which the add-on based one-off form cannot submit.
  if (isOneOff(invoice) && invoice.invoiceType !== InvoiceTypeEnum.AdvanceCharges) {
    return generatePath(VOID_CREATE_INVOICE_ROUTE, {
      customerId: invoice?.customer?.id as string,
      voidedInvoiceId: invoice?.id,
    })
  }

  return generatePath(CUSTOMER_INVOICE_REGENERATE_ROUTE, {
    customerId: invoice?.customer?.id,
    invoiceId: invoice.id,
  })
}
