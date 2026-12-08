import debounce from 'lodash/debounce'
import { ReactNode, useEffect, useMemo, useState } from 'react'

import { Alert } from '~/components/designSystem/Alert'
import { Button } from '~/components/designSystem/Button'
import { ComposableTableLoadMore } from '~/components/designSystem/ComposableTable/ComposableTableBlocks'
import { Status, StatusProps, StatusType } from '~/components/designSystem/Status'
import { Table } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { SearchInput } from '~/components/SearchInput'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { intlFormatDateTime } from '~/core/timezone/utils'
import { BillingReturnIntent } from '~/core/utils/billingReturnIntent'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { DEBOUNCE_SEARCH_MS } from '~/hooks/useDebouncedSearch'

import { useBillingInvoiceDownload } from './useBillingInvoiceDownload'
import { isBillingInvoicePayable, useBillingInvoicePayment } from './useBillingInvoicePayment'

import { getBillingInvoices } from '../common/billingApi'
import { BillingBlock } from '../common/BillingBlock'
import { BillingEmptyState } from '../common/BillingEmptyState'
import { BillingInvoice, BillingInvoicePaymentStatus } from '../common/types'
import { useBillingInvoices } from '../common/useBillingInvoices'
import { useBillingReturn } from '../common/useBillingReturn'
import { useBillingReturnPoll } from '../common/useBillingReturnPoll'

export const BILLING_INVOICES_BLOCK_TEST_ID = 'billing-invoices-block'
export const BILLING_INVOICES_SEARCH_TEST_ID = 'billing-invoices-search'
export const BILLING_INVOICES_EMPTY_STATE_TEST_ID = 'billing-invoices-empty-state'
export const BILLING_INVOICES_NO_MATCH_STATE_TEST_ID = 'billing-invoices-no-match-state'
export const BILLING_INVOICES_LOAD_MORE_TEST_ID = 'billing-invoices-load-more'
export const BILLING_INVOICE_ROW_TEST_ID = 'billing-invoice-row'
export const BILLING_INVOICE_PAYMENT_STATUS_TEST_ID = 'billing-invoice-payment-status'
export const BILLING_INVOICE_DOWNLOAD_ACTION_TEST_ID = 'billing-invoice-download-action'
export const BILLING_INVOICE_PAY_ACTION_TEST_ID = 'billing-invoice-pay-action'
export const BILLING_INVOICE_PENDING_TEST_ID = 'billing-invoice-pending'
export const BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID = 'billing-payment-still-confirming'

const PAYMENT_STATUS: Record<BillingInvoicePaymentStatus, StatusProps> = {
  paid: { type: StatusType.success, label: 'pay' },
  unpaid: { type: StatusType.default, label: 'toPay' },
  overdue: { type: StatusType.danger, label: 'overdue' },
}

type InvoiceRow = BillingInvoice & { id: string }

type PaymentReturn = Extract<BillingReturnIntent, { kind: 'payInvoice' }>

// Searched by number, so an invoice beyond the first page of the list is found too.
const isInvoicePaid = async (
  organizationId: string,
  { invoiceId, invoiceNumber }: PaymentReturn,
): Promise<boolean> => {
  const { invoices } = await getBillingInvoices(organizationId, { searchTerm: invoiceNumber })

  return invoices.some(
    ({ lago_id: lagoId, payment_status: paymentStatus }) =>
      lagoId === invoiceId && paymentStatus === 'paid',
  )
}

type InvoicesTableProps = {
  invoices: BillingInvoice[]
  renderActions: (invoice: InvoiceRow) => Array<ActionItem<InvoiceRow> | null> | ReactNode
}

const InvoicesTable = ({ invoices, renderActions }: InvoicesTableProps): JSX.Element => {
  const { translate } = useInternationalization()
  const rows = invoices.map((invoice) => ({ ...invoice, id: invoice.lago_id }))

  return (
    <Table
      name="billing-invoices"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      data={rows}
      rowDataTestId={() => BILLING_INVOICE_ROW_TEST_ID}
      columns={[
        {
          key: 'issuing_date',
          title: translate('text_6419c64eace749372fc72b39'),
          minWidth: 136,
          content: ({ issuing_date: issuingDate }) => (
            <Typography variant="body" color="grey600" noWrap>
              {intlFormatDateTime(issuingDate).date}
            </Typography>
          ),
        },
        {
          key: 'number',
          title: translate('text_64188b3d9735d5007d71226c'),
          maxSpace: true,
          content: ({ number }) => (
            <Typography variant="body" color="grey600" noWrap>
              {number}
            </Typography>
          ),
        },
        {
          key: 'total_amount_cents',
          title: translate('text_6419c64eace749372fc72b3e'),
          textAlign: 'right',
          minWidth: 136,
          content: ({ total_amount_cents: totalAmountCents, currency }) => (
            <Typography variant="bodyHl" color="grey700" noWrap>
              {intlFormatNumber(deserializeAmount(totalAmountCents, currency), { currency })}
            </Typography>
          ),
        },
        {
          key: 'payment_status',
          title: translate('text_6419c64eace749372fc72b40'),
          minWidth: 104,
          content: ({ payment_status: paymentStatus }) => (
            <Status
              {...PAYMENT_STATUS[paymentStatus]}
              data-test={BILLING_INVOICE_PAYMENT_STATUS_TEST_ID}
            />
          ),
        },
      ]}
      actionColumn={renderActions}
    />
  )
}

export const PlanInvoicesBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const [searchTerm, setSearchTerm] = useState('')
  const invoices = useBillingInvoices(searchTerm)
  const { downloadInvoice, isDownloadingInvoice } = useBillingInvoiceDownload()
  const { payInvoice, isPayingInvoice } = useBillingInvoicePayment({
    onNotPayable: invoices.refetch,
  })
  const paymentReturn = useBillingReturn('payInvoice')
  const paymentPoll = useBillingReturnPoll(paymentReturn, isInvoicePaid, invoices.refetch)

  const debouncedSetSearchTerm = useMemo(() => debounce(setSearchTerm, DEBOUNCE_SEARCH_MS), [])

  useEffect(() => {
    return () => debouncedSetSearchTerm.cancel()
  }, [debouncedSetSearchTerm])

  const hasSearchTerm = !!searchTerm.trim()

  const renderActions = (invoice: InvoiceRow): Array<ActionItem<InvoiceRow> | null> | ReactNode => {
    // While its payment is being confirmed, a second Pay would charge the invoice again. Past the
    // poll, it stays held until a read shows it Paid.
    const isConfirmingPayment =
      paymentReturn?.invoiceId === invoice.lago_id &&
      (paymentPoll === 'polling' ||
        (paymentPoll === 'timedOut' && invoice.payment_status !== 'paid'))

    if (
      isDownloadingInvoice(invoice.lago_id) ||
      isPayingInvoice(invoice.lago_id) ||
      isConfirmingPayment
    ) {
      return (
        <Button
          variant="quaternary"
          icon="dots-horizontal"
          loading
          data-test={BILLING_INVOICE_PENDING_TEST_ID}
        />
      )
    }

    return [
      {
        title: translate('text_62b31e1f6a5b8b1b745ece42'),
        startIcon: 'download',
        onAction: downloadInvoice,
        dataTest: BILLING_INVOICE_DOWNLOAD_ACTION_TEST_ID,
      },
      isBillingInvoicePayable(invoice)
        ? {
            title: translate('text_1796403912388er59jo2q11r'),
            startIcon: 'coin-dollar',
            onAction: payInvoice,
            dataTest: BILLING_INVOICE_PAY_ACTION_TEST_ID,
          }
        : null,
    ]
  }

  const renderEmptyState = (): JSX.Element => {
    if (hasSearchTerm) {
      return (
        <BillingEmptyState
          title={translate('text_17964039123880ug6cdht3mc')}
          subtitle={translate('text_1796403912388nvwe46vnud3')}
          data-test={BILLING_INVOICES_NO_MATCH_STATE_TEST_ID}
        />
      )
    }

    return (
      <BillingEmptyState
        title={translate('text_17964039123886iwv9g9jx0k')}
        subtitle={translate('text_17964039123887fjivn8d2g1')}
        data-test={BILLING_INVOICES_EMPTY_STATE_TEST_ID}
      />
    )
  }

  const renderPagination = (): ReactNode => {
    if (invoices.status !== 'success' || !invoices.hasMore) return null

    return (
      <div>
        <ComposableTableLoadMore
          label={translate('text_17964039123886v617id6t50')}
          isLoading={invoices.isLoadingMore}
          onLoadMore={invoices.loadMore}
          data-test={BILLING_INVOICES_LOAD_MORE_TEST_ID}
        />
      </div>
    )
  }

  return (
    <BillingBlock
      title={translate('text_63ac86d797f728a87b2f9f85')}
      toolbar={
        <>
          {paymentPoll === 'timedOut' && (
            <Alert type="info" data-test={BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID}>
              {translate('text_1796665223702xcaz1bolveb')}
            </Alert>
          )}

          <SearchInput
            className="w-full max-w-full"
            placeholder={translate('text_1728382674210n9qpjbnooi4')}
            onChange={debouncedSetSearchTerm}
            data-test={BILLING_INVOICES_SEARCH_TEST_ID}
          />
        </>
      }
      query={invoices}
      empty={{
        isEmpty: (data) => data.length === 0,
        state: renderEmptyState(),
      }}
      data-test={BILLING_INVOICES_BLOCK_TEST_ID}
    >
      {(data) => (
        <div className="flex flex-col gap-4">
          <InvoicesTable invoices={data} renderActions={renderActions} />

          {renderPagination()}
        </div>
      )}
    </BillingBlock>
  )
}
