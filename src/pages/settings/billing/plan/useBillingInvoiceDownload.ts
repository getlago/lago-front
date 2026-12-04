import { useEffect, useRef, useState } from 'react'

import { addToast } from '~/core/apolloClient'
import { pollUntilCondition } from '~/core/utils/pollUntilCondition'
import { useDownloadFile } from '~/hooks/useDownloadFile'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { requestBillingInvoiceDownload } from '../common/billingApi'
import { BillingInvoice, BillingInvoiceDownload } from '../common/types'

export const INVOICE_DOWNLOAD_POLL_INTERVAL_MS = 2_000
export const INVOICE_DOWNLOAD_POLL_ATTEMPTS = 15

const INVOICE_READY_TOAST_KEY = 'text_1796403912388putokjcp85g'

type BillingInvoiceDownloads = Record<string, BillingInvoiceDownload>

export type UseBillingInvoiceDownload = {
  downloadInvoice: (invoice: BillingInvoice) => Promise<void>
  isGeneratingInvoice: (invoiceId: string) => boolean
}

const withoutInvoice = (
  downloads: BillingInvoiceDownloads,
  invoiceId: string,
): BillingInvoiceDownloads =>
  Object.fromEntries(Object.entries(downloads).filter(([id]) => id !== invoiceId))

// A 202 means the billing org is still generating the PDF, so the row polls until it is ready.
// A tab opened when the poll ends would be blocked as a pop-up: the URL waits on the row for the
// next click on Download invoice.
export const useBillingInvoiceDownload = (): UseBillingInvoiceDownload => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const { handleDownloadFile } = useDownloadFile()
  const [downloads, setDownloads] = useState<BillingInvoiceDownloads>({})
  const pollsRef = useRef(new Set<AbortController>())

  useEffect(() => {
    const polls = pollsRef.current

    return () => polls.forEach((poll) => poll.abort())
  }, [])

  // Without a URL, `handleDownloadFile` shows the app's download error toast.
  const showDownloadError = (): void => handleDownloadFile(null)

  const pollForPdf = async (currentOrganizationId: string, invoiceId: string): Promise<void> => {
    const poll = new AbortController()

    pollsRef.current.add(poll)

    const { data } = await pollUntilCondition(
      // A failed read does not stop the poll: the next attempt may succeed.
      () => requestBillingInvoiceDownload(currentOrganizationId, invoiceId).catch(() => null),
      (download) => download?.status === 'ready',
      {
        maxAttempts: INVOICE_DOWNLOAD_POLL_ATTEMPTS,
        pollInterval: INVOICE_DOWNLOAD_POLL_INTERVAL_MS,
        signal: poll.signal,
      },
    )

    pollsRef.current.delete(poll)

    if (poll.signal.aborted) return

    if (data?.status === 'ready') {
      setDownloads((current) => ({ ...current, [invoiceId]: data }))
      addToast({ severity: 'info', translateKey: INVOICE_READY_TOAST_KEY })

      return
    }

    setDownloads((current) => withoutInvoice(current, invoiceId))
    showDownloadError()
  }

  const downloadInvoice = async ({ lagoId }: BillingInvoice): Promise<void> => {
    const known = downloads[lagoId]

    if (known?.status === 'ready') {
      handleDownloadFile(known.pdfUrl)

      return
    }

    if (known?.status === 'generating' || !organizationId) return

    let download: BillingInvoiceDownload

    try {
      download = await requestBillingInvoiceDownload(organizationId, lagoId)
    } catch {
      showDownloadError()

      return
    }

    // A ready URL stays on the row too: a second click opens it without a new request.
    setDownloads((current) => ({ ...current, [lagoId]: download }))

    if (download.status === 'ready') {
      handleDownloadFile(download.pdfUrl)

      return
    }

    // Not awaited: the row menu closes while the poll runs.
    void pollForPdf(organizationId, lagoId)
  }

  const isGeneratingInvoice = (invoiceId: string): boolean =>
    downloads[invoiceId]?.status === 'generating'

  return { downloadInvoice, isGeneratingInvoice }
}
