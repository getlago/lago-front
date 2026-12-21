import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { useFinalizeInvoiceDialog } from '~/components/invoices/FinalizeInvoiceDialog'
import { envGlobalVar } from '~/core/apolloClient'
import {
  AllInvoiceDetailsForCustomerInvoiceDetailsFragment,
  DownloadInvoiceItemMutationFn,
  InvoiceStatusTypeEnum,
  InvoiceTaxStatusTypeEnum,
  RefreshInvoiceMutationFn,
  RetryInvoiceMutationFn,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCanDownloadEinvoiceXml } from '~/hooks/useCanDownloadEinvoiceXml'
import { MenuPopper } from '~/styles'

const { disablePdfGeneration } = envGlobalVar()

export const INVOICE_OVERVIEW_REFRESH_BUTTON_TEST_ID = 'invoice-overview-refresh-button'
export const INVOICE_OVERVIEW_FINALIZE_BUTTON_TEST_ID = 'invoice-overview-finalize-button'
export const INVOICE_OVERVIEW_RETRY_BUTTON_TEST_ID = 'invoice-overview-retry-button'
export const INVOICE_OVERVIEW_DOWNLOAD_BUTTON_TEST_ID = 'invoice-overview-download-button'
export const INVOICE_OVERVIEW_DOWNLOAD_MENU_BUTTON_TEST_ID = 'invoice-overview-download-menu-button'
export const INVOICE_OVERVIEW_DOWNLOAD_XML_BUTTON_TEST_ID = 'invoice-overview-download-xml-button'

interface InvoiceOverviewHeaderButtonsProps {
  invoice: AllInvoiceDetailsForCustomerInvoiceDetailsFragment | null | undefined
  loading: boolean
  loadingRefreshInvoice: boolean
  loadingRetryInvoice: boolean
  loadingInvoiceDownload: boolean
  loadingInvoiceXmlDownload: boolean
  hasError: boolean
  canRetryInvoice: boolean
  refreshInvoice: RefreshInvoiceMutationFn
  retryInvoice: RetryInvoiceMutationFn
  downloadInvoice: DownloadInvoiceItemMutationFn
  downloadInvoiceXml: DownloadInvoiceItemMutationFn
  goToPreviousRoute?: () => void
  invoiceId?: string
}

export const InvoiceOverviewHeaderButtons = ({
  invoice,
  loading,
  loadingRefreshInvoice,
  loadingRetryInvoice,
  loadingInvoiceDownload,
  loadingInvoiceXmlDownload,
  hasError,
  canRetryInvoice,
  refreshInvoice,
  retryInvoice,
  downloadInvoice,
  downloadInvoiceXml,
  goToPreviousRoute,
  invoiceId,
}: InvoiceOverviewHeaderButtonsProps) => {
  const { translate } = useInternationalization()
  const { openFinalizeInvoiceDialog } = useFinalizeInvoiceDialog()
  const canDownloadEinvoiceXml = useCanDownloadEinvoiceXml()

  const isTaxStatusPending = invoice?.taxStatus === InvoiceTaxStatusTypeEnum.Pending
  const canDownloadInvoice = !hasError && !loading && !disablePdfGeneration
  const canDownloadXml = canDownloadEinvoiceXml({
    einvoicing: invoice?.billingEntity?.einvoicing,
    xmlUrl: invoice?.xmlUrl,
  })

  if (invoice?.status === InvoiceStatusTypeEnum.Draft) {
    return (
      <>
        <Button
          variant="quaternary"
          startIcon="reload"
          data-test={INVOICE_OVERVIEW_REFRESH_BUTTON_TEST_ID}
          disabled={loading || loadingRefreshInvoice || isTaxStatusPending}
          onClick={async () => {
            await refreshInvoice()
          }}
        >
          {translate('text_63a41a8eabb9ae67047c1c06')}
        </Button>
        <Button
          variant="quaternary"
          data-test={INVOICE_OVERVIEW_FINALIZE_BUTTON_TEST_ID}
          disabled={loading || isTaxStatusPending}
          onClick={() => {
            openFinalizeInvoiceDialog(invoice, goToPreviousRoute)
          }}
        >
          {translate('text_638f4d756d899445f18a4a10')}
        </Button>
      </>
    )
  }

  if (canRetryInvoice) {
    return (
      <Button
        variant="quaternary"
        data-test={INVOICE_OVERVIEW_RETRY_BUTTON_TEST_ID}
        disabled={loading || loadingRetryInvoice || isTaxStatusPending}
        onClick={async () => {
          await retryInvoice()
        }}
      >
        {translate('text_1724164767403kyknbaw13mg')}
      </Button>
    )
  }

  if (canDownloadInvoice && !canDownloadXml) {
    return (
      <Button
        variant="quaternary"
        data-test={INVOICE_OVERVIEW_DOWNLOAD_BUTTON_TEST_ID}
        disabled={loadingInvoiceDownload || isTaxStatusPending}
        onClick={async () => {
          await downloadInvoice({
            variables: { input: { id: invoiceId || '' } },
          })
        }}
      >
        {translate('text_634687079be251fdb43833b9')}
      </Button>
    )
  }

  if (canDownloadInvoice && canDownloadXml) {
    return (
      <Popper
        PopperProps={{ placement: 'bottom-end' }}
        opener={
          <Button
            variant="inline"
            endIcon="chevron-down"
            data-test={INVOICE_OVERVIEW_DOWNLOAD_MENU_BUTTON_TEST_ID}
          >
            {translate('text_634687079be251fdb43833b9')}
          </Button>
        }
      >
        {({ closePopper }) => (
          <MenuPopper>
            <Button
              variant="quaternary"
              align="left"
              disabled={loadingInvoiceDownload || isTaxStatusPending}
              onClick={async () => {
                await downloadInvoice({
                  variables: { input: { id: invoiceId || '' } },
                })
                closePopper()
              }}
            >
              {translate('text_1760358170490a3z3ocq0hyj')}
            </Button>
            <Button
              variant="quaternary"
              align="left"
              data-test={INVOICE_OVERVIEW_DOWNLOAD_XML_BUTTON_TEST_ID}
              disabled={loadingInvoiceXmlDownload || isTaxStatusPending}
              onClick={async () => {
                await downloadInvoiceXml({
                  variables: { input: { id: invoiceId || '' } },
                })
                closePopper()
              }}
            >
              {translate('text_17603581704907ndpljkjzhg')}
            </Button>
          </MenuPopper>
        )}
      </Popper>
    )
  }

  return null
}
