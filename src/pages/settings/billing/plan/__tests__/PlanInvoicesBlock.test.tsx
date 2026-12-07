import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { SelfServeApiError } from '~/core/selfServe/client'
import { CurrencyEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingInvoice, BillingInvoicesPage } from '../../common/types'
import {
  BILLING_INVOICE_DOWNLOAD_ACTION_TEST_ID,
  BILLING_INVOICE_PAY_ACTION_TEST_ID,
  BILLING_INVOICE_PAYMENT_STATUS_TEST_ID,
  BILLING_INVOICE_PENDING_TEST_ID,
  BILLING_INVOICE_ROW_TEST_ID,
  BILLING_INVOICES_EMPTY_STATE_TEST_ID,
  BILLING_INVOICES_LOAD_MORE_TEST_ID,
  BILLING_INVOICES_NO_MATCH_STATE_TEST_ID,
  BILLING_INVOICES_SEARCH_TEST_ID,
  PlanInvoicesBlock,
} from '../PlanInvoicesBlock'

const mockGetBillingInvoices = jest.fn()
const mockRequestBillingInvoiceDownload = jest.fn()
const mockCreateBillingInvoicePaymentUrl = jest.fn()
const mockHandleDownloadFile = jest.fn()
const mockOpenStripeCheckout = jest.fn()
const mockAddToast = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }
const mockDownloadFile = { handleDownloadFile: mockHandleDownloadFile }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/hooks/useDownloadFile', () => ({
  useDownloadFile: () => mockDownloadFile,
}))

jest.mock('~/hooks/useDebouncedSearch', () => ({ DEBOUNCE_SEARCH_MS: 0 }))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingInvoices: (...args: unknown[]) => mockGetBillingInvoices(...args),
  requestBillingInvoiceDownload: (...args: unknown[]) => mockRequestBillingInvoiceDownload(...args),
  createBillingInvoicePaymentUrl: (...args: unknown[]) =>
    mockCreateBillingInvoicePaymentUrl(...args),
}))

jest.mock('../../common/openStripeCheckout', () => ({
  openStripeCheckout: (url: string) => mockOpenStripeCheckout(url),
}))

const invoice = (
  number: string,
  payment_status: BillingInvoice['payment_status'],
  issuing_date = '2026-11-11',
): BillingInvoice => ({
  lago_id: `id-${number}`,
  number,
  issuing_date,
  total_amount_cents: 14392,
  currency: CurrencyEnum.Usd,
  payment_status,
})

const FIRST_PAGE: BillingInvoicesPage = {
  invoices: [
    invoice('LAG-202611-006', 'unpaid', '2026-11-11'),
    invoice('LAG-202610-005', 'overdue', '2026-10-11'),
    invoice('LAG-202609-004', 'paid', '2026-09-11'),
  ],
  meta: { next_cursor: 'page-2' },
}

const SECOND_PAGE: BillingInvoicesPage = {
  invoices: [invoice('LAG-202608-003', 'paid', '2026-08-11')],
  meta: { next_cursor: null },
}

const EMPTY_PAGE: BillingInvoicesPage = { invoices: [], meta: { next_cursor: null } }

const PAYMENT_URL = 'https://checkout.stripe.com/c/pay/cs_test_123'

const rows = (): HTMLElement[] => screen.getAllByTestId(BILLING_INVOICE_ROW_TEST_ID)

const rowNumbers = (): string[] =>
  rows().map((row) => row.textContent?.match(/LAG-\d+-\d+/)?.[0] ?? '')

const openRowMenu = async (index: number): Promise<void> => {
  await userEvent.click(within(rows()[index]).getByTestId(OPEN_ACTION_BUTTON_TEST_ID))
}

// `userEvent.type` reads computed styles, which jsdom cannot match against the table's `:has()`
// rules: a change event is enough for a search box.
const typeSearch = (term: string): void => {
  const input = screen.getByTestId(BILLING_INVOICES_SEARCH_TEST_ID).querySelector('input')

  if (!input) throw new Error('The search input is missing')

  fireEvent.change(input, { target: { value: term } })
}

describe('PlanInvoicesBlock', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN invoices', () => {
    beforeEach(() => {
      mockGetBillingInvoices.mockResolvedValueOnce(FIRST_PAGE).mockResolvedValueOnce(SECOND_PAGE)
    })

    it('THEN should list them newest first with their date, amount and payment chip', async () => {
      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))

      expect(mockGetBillingInvoices).toHaveBeenCalledWith('production-id', {
        searchTerm: undefined,
      })
      expect(rowNumbers()).toEqual(['LAG-202611-006', 'LAG-202610-005', 'LAG-202609-004'])
      expect(rows()[0]).toHaveTextContent('Nov 11, 2026')
      expect(rows()[0]).toHaveTextContent('$143.92')
      await waitFor(() =>
        expect(
          screen
            .getAllByTestId(BILLING_INVOICE_PAYMENT_STATUS_TEST_ID)
            .map((status) => status.textContent),
        ).toEqual(['Unpaid', 'Overdue', 'Paid']),
      )
    })

    it.each([
      ['an unpaid', 0, true],
      ['an overdue', 1, true],
      ['a paid', 2, false],
    ])(
      'WHEN opening the menu of %s invoice THEN should offer Download invoice, and Pay invoice: %s',
      async (_, index, canPay) => {
        render(<PlanInvoicesBlock />)

        await waitFor(() => expect(rows()).toHaveLength(3))
        await openRowMenu(index)

        expect(screen.getByTestId(BILLING_INVOICE_DOWNLOAD_ACTION_TEST_ID)).toBeInTheDocument()
        expect(!!screen.queryByTestId(BILLING_INVOICE_PAY_ACTION_TEST_ID)).toBe(canPay)
      },
    )

    it('WHEN clicking Load more THEN should append the next page and hide Load more on the last one', async () => {
      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))
      await userEvent.click(screen.getByTestId(BILLING_INVOICES_LOAD_MORE_TEST_ID))
      await waitFor(() => expect(rows()).toHaveLength(4))

      expect(mockGetBillingInvoices).toHaveBeenLastCalledWith('production-id', {
        searchTerm: undefined,
        cursor: 'page-2',
      })
      expect(rowNumbers()[3]).toBe('LAG-202608-003')
      expect(screen.queryByTestId(BILLING_INVOICES_LOAD_MORE_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN searching after Load more THEN should list the first page of the search only', async () => {
      mockGetBillingInvoices.mockResolvedValueOnce({
        invoices: [invoice('LAG-202610-005', 'overdue', '2026-10-11')],
        meta: { next_cursor: null },
      })

      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))
      await userEvent.click(screen.getByTestId(BILLING_INVOICES_LOAD_MORE_TEST_ID))
      await waitFor(() => expect(rows()).toHaveLength(4))
      typeSearch('202610')
      await waitFor(() => expect(rowNumbers()).toEqual(['LAG-202610-005']))

      expect(mockGetBillingInvoices).toHaveBeenLastCalledWith('production-id', {
        searchTerm: '202610',
      })
    })

    it('WHEN the PDF of an invoice is being generated THEN should show the row pending', async () => {
      mockRequestBillingInvoiceDownload.mockResolvedValue({ status: 'generating' })

      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))
      await openRowMenu(0)
      await userEvent.click(screen.getByTestId(BILLING_INVOICE_DOWNLOAD_ACTION_TEST_ID))

      await waitFor(() =>
        expect(within(rows()[0]).getByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeVisible(),
      )
      expect(within(rows()[1]).queryByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeNull()
      expect(mockRequestBillingInvoiceDownload).toHaveBeenCalledWith(
        'production-id',
        'id-LAG-202611-006',
      )
    })

    it('WHEN Pay invoice is clicked THEN should show the row pending while the payment link loads', async () => {
      let answer: (url: string) => void = () => undefined

      mockCreateBillingInvoicePaymentUrl.mockReturnValue(
        new Promise<string>((resolve) => {
          answer = resolve
        }),
      )

      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))
      await openRowMenu(1)
      await userEvent.click(screen.getByTestId(BILLING_INVOICE_PAY_ACTION_TEST_ID))

      expect(within(rows()[1]).getByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeVisible()
      expect(within(rows()[0]).queryByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeNull()

      answer(PAYMENT_URL)

      await waitFor(() => expect(mockOpenStripeCheckout).toHaveBeenCalledWith(PAYMENT_URL))
      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledTimes(1)
    })

    it('WHEN Pay invoice is refused as no longer payable THEN should reload the list', async () => {
      mockCreateBillingInvoicePaymentUrl.mockRejectedValue(
        new SelfServeApiError({
          serviceName: 'billing-accounts',
          status: 422,
          code: 'invoice_not_payable',
          errorDetails: null,
        }),
      )
      mockGetBillingInvoices.mockReset().mockResolvedValue(FIRST_PAGE)

      render(<PlanInvoicesBlock />)

      await waitFor(() => expect(rows()).toHaveLength(3))
      await openRowMenu(1)
      await userEvent.click(screen.getByTestId(BILLING_INVOICE_PAY_ACTION_TEST_ID))

      await waitFor(() => expect(mockGetBillingInvoices).toHaveBeenCalledTimes(2))
      expect(mockCreateBillingInvoicePaymentUrl).toHaveBeenCalledWith(
        'production-id',
        'id-LAG-202610-005',
      )
    })
  })

  describe('GIVEN no invoice yet', () => {
    it('THEN should show the no-invoice empty state, and the no-match one once searching', async () => {
      mockGetBillingInvoices.mockResolvedValue(EMPTY_PAGE)

      render(<PlanInvoicesBlock />)

      expect(await screen.findByTestId(BILLING_INVOICES_EMPTY_STATE_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()

      typeSearch('999')

      expect(await screen.findByTestId(BILLING_INVOICES_NO_MATCH_STATE_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(BILLING_INVOICES_EMPTY_STATE_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the list fails', () => {
    it('THEN should show the block error, and the list after a retry', async () => {
      mockGetBillingInvoices
        .mockRejectedValueOnce(new Error('timeout'))
        .mockResolvedValueOnce(FIRST_PAGE)

      render(<PlanInvoicesBlock />)

      await userEvent.click(await screen.findByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      await waitFor(() => expect(rows()).toHaveLength(3))
      expect(screen.queryByTestId(BILLING_BLOCK_ERROR_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
