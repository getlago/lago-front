import { act, renderHook } from '@testing-library/react'

import { SelfServeApiError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice } from '../../common/types'
import {
  INVOICE_DOWNLOAD_POLL_ATTEMPTS,
  INVOICE_DOWNLOAD_POLL_INTERVAL_MS,
  useBillingInvoiceDownload,
} from '../useBillingInvoiceDownload'

const mockRequestBillingInvoiceDownload = jest.fn()
const mockHandleDownloadFile = jest.fn()
const mockAddToast = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }
const mockDownloadFile = { handleDownloadFile: mockHandleDownloadFile }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/hooks/useDownloadFile', () => ({
  useDownloadFile: () => mockDownloadFile,
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  requestBillingInvoiceDownload: (...args: unknown[]) => mockRequestBillingInvoiceDownload(...args),
}))

const PDF_URL = 'https://api.example.com/invoice.pdf'

const INVOICE: BillingInvoice = {
  lago_id: 'invoice-id',
  number: 'LAG-006',
  issuing_date: '2026-11-11',
  total_amount_cents: 14392,
  currency: CurrencyEnum.Usd,
  payment_status: 'unpaid',
}

const forbiddenError = (): SelfServeApiError =>
  new SelfServeApiError({
    serviceName: 'billing-accounts',
    status: 403,
    code: 'not_organization_admin',
    errorDetails: null,
  })

const deferred = <T>(): {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (error: unknown) => void
} => {
  let resolve: (value: T) => void = () => undefined
  let reject: (error: unknown) => void = () => undefined
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })

  return { promise, resolve, reject }
}

const advancePoll = async (attempts = 1): Promise<void> => {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(INVOICE_DOWNLOAD_POLL_INTERVAL_MS * attempts)
  })
}

describe('useBillingInvoiceDownload', () => {
  beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('GIVEN the PDF is ready', () => {
    it('THEN should open it', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledWith('production-id', 'invoice-id')
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
    })
  })

  describe('GIVEN the PDF is still being generated', () => {
    it('THEN should poll until it is ready, say so, then open it on the next click', async () => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockResolvedValueOnce({ status: 'generating' })
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(result.current.isDownloadingInvoice(INVOICE.lago_id)).toBe(true)

      await advancePoll(2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(result.current.isDownloadingInvoice(INVOICE.lago_id)).toBe(false)
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'info',
        translateKey: 'text_1796403912388putokjcp85g',
      })
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
    })

    it('THEN should use the polled URL once and ask for a fresh one on a later click', async () => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: `${PDF_URL}?fresh` })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll()
      await act(() => result.current.downloadInvoice(INVOICE))
      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(mockHandleDownloadFile).toHaveBeenNthCalledWith(1, PDF_URL)
      expect(mockHandleDownloadFile).toHaveBeenNthCalledWith(2, `${PDF_URL}?fresh`)
    })
  })

  describe('GIVEN a poll fails while the PDF is generated', () => {
    it('THEN should keep polling until it is ready', async () => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll(2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(mockHandleDownloadFile).not.toHaveBeenCalledWith(null)
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'info',
        translateKey: 'text_1796403912388putokjcp85g',
      })
    })
  })

  describe('GIVEN billing-accounts refuses a poll', () => {
    it('THEN should stop polling and show the download error', async () => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockRejectedValueOnce(forbiddenError())

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(2)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
      expect(result.current.isDownloadingInvoice(INVOICE.lago_id)).toBe(false)
    })
  })

  describe('GIVEN the block unmounts before the first answer', () => {
    it('WHEN the PDF is ready THEN should not open it', async () => {
      const request = deferred<{ status: 'ready'; pdfUrl: string }>()

      mockRequestBillingInvoiceDownload.mockReturnValueOnce(request.promise)

      const { result, unmount } = renderHook(() => useBillingInvoiceDownload())
      const download = result.current.downloadInvoice(INVOICE)

      unmount()
      request.resolve({ status: 'ready', pdfUrl: PDF_URL })
      await download

      expect(mockHandleDownloadFile).not.toHaveBeenCalled()
    })

    it('WHEN the request fails THEN should not show the download error', async () => {
      const request = deferred<never>()

      mockRequestBillingInvoiceDownload.mockReturnValueOnce(request.promise)

      const { result, unmount } = renderHook(() => useBillingInvoiceDownload())
      const download = result.current.downloadInvoice(INVOICE)

      unmount()
      request.reject(forbiddenError())
      await download

      expect(mockHandleDownloadFile).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the block unmounts while the PDF is generated', () => {
    it('THEN should stop polling without a toast or an error', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'generating' })

      const { result, unmount } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      unmount()
      await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(1)
      expect(mockAddToast).not.toHaveBeenCalled()
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the PDF cannot be downloaded', () => {
    it('WHEN it never arrives THEN should stop at the cap with the download error', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'generating' })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(
        1 + INVOICE_DOWNLOAD_POLL_ATTEMPTS,
      )
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
    })

    it('WHEN billing-accounts refuses it THEN should show the download error', async () => {
      mockRequestBillingInvoiceDownload.mockRejectedValue(
        new SelfServeApiError({
          serviceName: 'billing-accounts',
          status: 404,
          code: 'invoice_not_found',
          errorDetails: null,
        }),
      )

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
      expect(result.current.isDownloadingInvoice(INVOICE.lago_id)).toBe(false)
    })
  })
})
