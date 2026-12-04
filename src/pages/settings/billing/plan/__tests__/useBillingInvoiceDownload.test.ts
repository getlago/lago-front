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
  lagoId: 'invoice-id',
  number: 'LAG-006',
  issuingDate: '2026-11-11',
  totalAmountCents: 14392,
  currency: CurrencyEnum.Usd,
  paymentStatus: 'unpaid',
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
    it('THEN should open it, and open it again on the next click without a new request', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(1)
      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledWith('production-id', 'invoice-id')
      expect(mockHandleDownloadFile).toHaveBeenCalledTimes(2)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
    })
  })

  describe('GIVEN the PDF is still being generated', () => {
    it('THEN should poll until it is ready, keep it on the row and say so, then open it on the next click', async () => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockResolvedValueOnce({ status: 'generating' })
        .mockRejectedValueOnce(new Error('network'))
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(true)

      await advancePoll(3)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(4)
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'info',
        translateKey: 'text_1796403912388putokjcp85g',
      })
      // A tab opened by the poll, without a click, would be blocked.
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(4)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
    })

    it('WHEN the PDF never arrives THEN should stop at the cap with the download error', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'generating' })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(
        1 + INVOICE_DOWNLOAD_POLL_ATTEMPTS,
      )
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
      expect(mockHandleDownloadFile).toHaveBeenCalledTimes(1)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
      expect(mockAddToast).not.toHaveBeenCalled()
    })

    it('WHEN the page unmounts THEN should stop polling', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'generating' })

      const { result, unmount } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      unmount()
      await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(1)
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN billing-accounts refuses the download', () => {
    it('THEN should show the download error', async () => {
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
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
    })
  })
})
