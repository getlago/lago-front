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
  isDownloadingInvoice: (invoiceId: string) => boolean
}

const withoutInvoice = (
  downloads: BillingInvoiceDownloads,
  invoiceId: string,
): BillingInvoiceDownloads =>
  Object.fromEntries(Object.entries(downloads).filter(([id]) => id !== invoiceId))

// A failed poll counts as one more attempt: the file is still being generated, and the cap ends it.
const requestPdfOrKeepWaiting = async (
  organizationId: string,
  invoiceId: string,
): Promise<BillingInvoiceDownload> => {
  try {
    return await requestBillingInvoiceDownload(organizationId, invoiceId)
  } catch {
    return { status: 'generating' }
  }
}

const waitForPdf = (
  organizationId: string,
  invoiceId: string,
  signal: AbortSignal,
): Promise<{ data: BillingInvoiceDownload | null; aborted: boolean }> =>
  pollUntilCondition(
    () => requestPdfOrKeepWaiting(organizationId, invoiceId),
    (download) => download.status === 'ready',
    {
      maxAttempts: INVOICE_DOWNLOAD_POLL_ATTEMPTS,
      pollInterval: INVOICE_DOWNLOAD_POLL_INTERVAL_MS,
      signal,
    },
  )

// A tab opened when the poll ends would be blocked as a pop-up: the PDF URL waits on the row for
// the next click on Download invoice.
export const useBillingInvoiceDownload = (): UseBillingInvoiceDownload => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const { handleDownloadFile } = useDownloadFile()
  const [downloads, setDownloads] = useState<BillingInvoiceDownloads>({})
  const pollAbortController = useRef(new AbortController())

  useEffect(() => {
    const controller = new AbortController()

    pollAbortController.current = controller

    return () => controller.abort()
  }, [])

  const showDownloadError = (invoiceId: string): void => {
    setDownloads((current) => withoutInvoice(current, invoiceId))
    handleDownloadFile(null)
  }

  const pollForPdf = async (currentOrganizationId: string, invoiceId: string): Promise<void> => {
    const { data: download, aborted } = await waitForPdf(
      currentOrganizationId,
      invoiceId,
      pollAbortController.current.signal,
    )

    if (aborted) return

    if (download?.status !== 'ready') {
      showDownloadError(invoiceId)

      return
    }

    setDownloads((current) => ({ ...current, [invoiceId]: download }))
    addToast({ severity: 'info', translateKey: INVOICE_READY_TOAST_KEY })
  }

  const downloadInvoice = async ({ lago_id: lagoId }: BillingInvoice): Promise<void> => {
    const known = downloads[lagoId]

    if (known?.status === 'ready') {
      handleDownloadFile(known.pdfUrl)

      return
    }

    if (!organizationId) return

    setDownloads((current) => ({ ...current, [lagoId]: { status: 'generating' } }))

    let download: BillingInvoiceDownload

    try {
      download = await requestBillingInvoiceDownload(organizationId, lagoId)
    } catch {
      showDownloadError(lagoId)

      return
    }

    if (download.status === 'generating') {
      void pollForPdf(organizationId, lagoId)

      return
    }

    setDownloads((current) => withoutInvoice(current, lagoId))
    handleDownloadFile(download.pdfUrl)
  }

  const isDownloadingInvoice = (invoiceId: string): boolean =>
    downloads[invoiceId]?.status === 'generating'

  return { downloadInvoice, isDownloadingInvoice }
}
