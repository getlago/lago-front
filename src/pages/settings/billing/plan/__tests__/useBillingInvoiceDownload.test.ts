import { act, renderHook } from '@testing-library/react'

import {
  SelfServeApiError,
  SelfServeNetworkError,
  SelfServeTimeoutError,
} from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'

import { BillingInvoice, BillingInvoiceDownload } from '../../common/types'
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

const apiError = (status: number, code: string | null): SelfServeApiError =>
  new SelfServeApiError({ serviceName: 'billing-accounts', status, code, errorDetails: null })

type DeferredDownload = {
  promise: Promise<BillingInvoiceDownload>
  answer: (download: BillingInvoiceDownload) => void
  fail: (error: unknown) => void
}

const deferDownload = (): DeferredDownload => {
  let answer: DeferredDownload['answer'] = () => undefined
  let fail: DeferredDownload['fail'] = () => undefined
  const promise = new Promise<BillingInvoiceDownload>((resolve, reject) => {
    answer = resolve
    fail = reject
  })

  return { promise, answer, fail }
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
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(true)

      await advancePoll(2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'info',
        translateKey: 'text_1796403912388putokjcp85g',
      })
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
    })

    it.each([
      ['a timeout', new SelfServeTimeoutError('billing-accounts', null)],
      ['a network failure', new SelfServeNetworkError('billing-accounts', null)],
      ['a 503', apiError(503, null)],
      ['a provider failure', apiError(422, 'third_party_error')],
    ])('WHEN a poll attempt fails with %s THEN should keep polling', async (_, error) => {
      mockRequestBillingInvoiceDownload
        .mockResolvedValueOnce({ status: 'generating' })
        .mockRejectedValueOnce(error)
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))
      await advancePoll(2)

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(3)
      expect(mockAddToast).toHaveBeenCalledWith({
        severity: 'info',
        translateKey: 'text_1796403912388putokjcp85g',
      })
      expect(mockHandleDownloadFile).not.toHaveBeenCalled()
    })

    it.each([
      ['an unknown invoice', apiError(404, 'invoice_not_found')],
      ['an expired session', apiError(401, null)],
      ['an unexpected error', new Error('unexpected')],
    ])(
      'WHEN a poll attempt fails with %s THEN should stop with the download error',
      async (_, error) => {
        mockRequestBillingInvoiceDownload
          .mockResolvedValueOnce({ status: 'generating' })
          .mockRejectedValueOnce(error)
          .mockResolvedValue({ status: 'ready', pdfUrl: PDF_URL })

        const { result } = renderHook(() => useBillingInvoiceDownload())

        await act(() => result.current.downloadInvoice(INVOICE))
        await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS)

        expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(2)
        expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)
        expect(mockHandleDownloadFile).toHaveBeenCalledTimes(1)
        expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
        expect(mockAddToast).not.toHaveBeenCalled()
      },
    )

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

  describe('GIVEN the first request is still running', () => {
    it('THEN should show the row pending and ignore another click', async () => {
      const firstRequest = deferDownload()

      mockRequestBillingInvoiceDownload.mockReturnValueOnce(firstRequest.promise)

      const { result } = renderHook(() => useBillingInvoiceDownload())
      let firstClick: Promise<void> = Promise.resolve()

      act(() => {
        firstClick = result.current.downloadInvoice(INVOICE)
      })

      expect(result.current.isRequestingInvoice(INVOICE.lagoId)).toBe(true)

      await act(() => result.current.downloadInvoice(INVOICE))
      await act(async () => {
        firstRequest.answer({ status: 'ready', pdfUrl: PDF_URL })
        await firstClick
      })

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(1)
      expect(mockHandleDownloadFile).toHaveBeenCalledTimes(1)
      expect(mockHandleDownloadFile).toHaveBeenCalledWith(PDF_URL)
      expect(result.current.isRequestingInvoice(INVOICE.lagoId)).toBe(false)
    })

    it.each<[string, (request: DeferredDownload) => void]>([
      ['the PDF is being generated', (request) => request.answer({ status: 'generating' })],
      ['the PDF is ready', (request) => request.answer({ status: 'ready', pdfUrl: PDF_URL })],
      ['it failed', (request) => request.fail(apiError(404, 'invoice_not_found'))],
    ])(
      'WHEN the page unmounts before it answers that %s THEN should neither poll, open nor toast',
      async (_, settle) => {
        const firstRequest = deferDownload()

        mockRequestBillingInvoiceDownload
          .mockReturnValueOnce(firstRequest.promise)
          .mockResolvedValue({ status: 'ready', pdfUrl: PDF_URL })

        const { result, unmount } = renderHook(() => useBillingInvoiceDownload())
        let firstClick: Promise<void> = Promise.resolve()

        act(() => {
          firstClick = result.current.downloadInvoice(INVOICE)
        })

        unmount()

        await act(async () => {
          settle(firstRequest)
          await firstClick
        })
        await advancePoll(INVOICE_DOWNLOAD_POLL_ATTEMPTS + 2)

        expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(1)
        expect(mockHandleDownloadFile).not.toHaveBeenCalled()
        expect(mockAddToast).not.toHaveBeenCalled()
      },
    )
  })

  describe('GIVEN billing-accounts refuses the download', () => {
    it('THEN should show the download error and let the row be clicked again', async () => {
      mockRequestBillingInvoiceDownload
        .mockRejectedValueOnce(apiError(404, 'invoice_not_found'))
        .mockResolvedValueOnce({ status: 'ready', pdfUrl: PDF_URL })

      const { result } = renderHook(() => useBillingInvoiceDownload())

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockHandleDownloadFile).toHaveBeenCalledWith(null)
      expect(result.current.isRequestingInvoice(INVOICE.lagoId)).toBe(false)
      expect(result.current.isGeneratingInvoice(INVOICE.lagoId)).toBe(false)

      await act(() => result.current.downloadInvoice(INVOICE))

      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledTimes(2)
      expect(mockHandleDownloadFile).toHaveBeenLastCalledWith(PDF_URL)
    })
  })
})
