import { useEffect, useRef, useState } from 'react'

import { addToast } from '~/core/apolloClient'
import {
  SelfServeApiError,
  SelfServeNetworkError,
  SelfServeTimeoutError,
} from '~/core/selfServe/client'
import { pollUntilCondition } from '~/core/utils/pollUntilCondition'
import { useDownloadFile } from '~/hooks/useDownloadFile'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { BillingAccountsErrorCode, requestBillingInvoiceDownload } from '../common/billingApi'
import { BillingInvoice, BillingInvoiceDownload } from '../common/types'

export const INVOICE_DOWNLOAD_POLL_INTERVAL_MS = 2_000
export const INVOICE_DOWNLOAD_POLL_ATTEMPTS = 15

const INVOICE_READY_TOAST_KEY = 'text_1796403912388putokjcp85g'

type BillingInvoiceDownloads = Record<string, BillingInvoiceDownload | { status: 'requesting' }>

export type UseBillingInvoiceDownload = {
  downloadInvoice: (invoice: BillingInvoice) => Promise<void>
  isRequestingInvoice: (invoiceId: string) => boolean
  isGeneratingInvoice: (invoiceId: string) => boolean
}

const withoutInvoice = (
  downloads: BillingInvoiceDownloads,
  invoiceId: string,
): BillingInvoiceDownloads =>
  Object.fromEntries(Object.entries(downloads).filter(([id]) => id !== invoiceId))

const isTransientDownloadError = (error: unknown): boolean => {
  if (error instanceof SelfServeTimeoutError || error instanceof SelfServeNetworkError) return true

  return (
    error instanceof SelfServeApiError &&
    (error.status >= 500 || error.code === BillingAccountsErrorCode.thirdPartyError)
  )
}

const retryTransientDownloadError = (error: unknown): null => {
  if (isTransientDownloadError(error)) return null

  throw error
}

const waitForPdf = async (
  organizationId: string,
  invoiceId: string,
  signal: AbortSignal,
): Promise<BillingInvoiceDownload | null> => {
  try {
    const { data } = await pollUntilCondition(
      () =>
        requestBillingInvoiceDownload(organizationId, invoiceId).catch(retryTransientDownloadError),
      (download) => download?.status === 'ready',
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
  const requestsRef = useRef(new Set<AbortController>())

  useEffect(() => {
    const requests = requestsRef.current

    return () => requests.forEach((request) => request.abort())
  }, [])

  const showDownloadError = (): void => handleDownloadFile(null)

  const settle = (request: AbortController): boolean => {
    requestsRef.current.delete(request)

    return !request.signal.aborted
  }

  const pollForPdf = async (
    currentOrganizationId: string,
    invoiceId: string,
    request: AbortController,
  ): Promise<void> => {
    const download = await waitForPdf(currentOrganizationId, invoiceId, request.signal)

    if (!settle(request)) return

    if (download?.status === 'ready') {
      setDownloads((current) => ({ ...current, [invoiceId]: download }))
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

    if (known || !organizationId) return

    const request = new AbortController()

    requestsRef.current.add(request)
    setDownloads((current) => ({ ...current, [lagoId]: { status: 'requesting' } }))

    let download: BillingInvoiceDownload

    try {
      download = await requestBillingInvoiceDownload(organizationId, lagoId)
    } catch {
      if (!settle(request)) return

      setDownloads((current) => withoutInvoice(current, lagoId))
      showDownloadError()

      return
    }

    if (request.signal.aborted) return

    setDownloads((current) => ({ ...current, [lagoId]: download }))

    if (download.status === 'ready') {
      settle(request)
      handleDownloadFile(download.pdfUrl)

      return
    }

    void pollForPdf(organizationId, lagoId, request)
  }

  const isRequestingInvoice = (invoiceId: string): boolean =>
    downloads[invoiceId]?.status === 'requesting'

  const isGeneratingInvoice = (invoiceId: string): boolean =>
    downloads[invoiceId]?.status === 'generating'

  return { downloadInvoice, isRequestingInvoice, isGeneratingInvoice }
}
