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

const waitForPdf = async (
  organizationId: string,
  invoiceId: string,
  signal: AbortSignal | undefined,
): Promise<BillingInvoiceDownload | null> => {
  try {
    const { data } = await pollUntilCondition(
      () => requestBillingInvoiceDownload(organizationId, invoiceId),
      (download) => download.status === 'ready',
      {
        maxAttempts: INVOICE_DOWNLOAD_POLL_ATTEMPTS,
        pollInterval: INVOICE_DOWNLOAD_POLL_INTERVAL_MS,
        signal,
      },
    )

    return data
  } catch {
    return null
  }
}

// A tab opened when the poll ends would be blocked as a pop-up: the PDF URL waits on the row for
// the next click on Download invoice.
export const useBillingInvoiceDownload = (): UseBillingInvoiceDownload => {
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const { handleDownloadFile } = useDownloadFile()
  const [downloads, setDownloads] = useState<BillingInvoiceDownloads>({})
  const pageRef = useRef<AbortController | null>(null)

  useEffect(() => {
    const page = new AbortController()

    pageRef.current = page

    return () => page.abort()
  }, [])

  const showDownloadError = (invoiceId: string): void => {
    setDownloads((current) => withoutInvoice(current, invoiceId))
    handleDownloadFile(null)
  }

  const pollForPdf = async (currentOrganizationId: string, invoiceId: string): Promise<void> => {
    const download = await waitForPdf(currentOrganizationId, invoiceId, pageRef.current?.signal)

    if (pageRef.current?.signal.aborted) return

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

    if (known || !organizationId) return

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
