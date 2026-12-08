import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { BillingReturnState } from '~/core/utils/billingReturnIntent'
import { CurrencyEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import { BILLING_BLOCK_ERROR_TEST_ID } from '../../common/BillingBlock'
import { BillingInvoice, BillingInvoicesPage } from '../../common/types'
import {
  BILLING_RETURN_POLL_ATTEMPTS,
  BILLING_RETURN_POLL_INTERVAL_MS,
} from '../../common/useBillingReturnPoll'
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
  BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID,
  PlanInvoicesBlock,
} from '../PlanInvoicesBlock'

const mockGetBillingInvoices = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }
const mockLocation: { pathname: string; strippedPathname: string; state: BillingReturnState } = {
  pathname: '/',
  strippedPathname: '/',
  state: null,
}

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useLocation: () => mockLocation,
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/hooks/useDebouncedSearch', () => ({ DEBOUNCE_SEARCH_MS: 0 }))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingInvoices: (...args: unknown[]) => mockGetBillingInvoices(...args),
}))

const invoice = (
  number: string,
  paymentStatus: BillingInvoice['payment_status'],
  issuingDate = '2026-11-11',
): BillingInvoice => ({
  lago_id: `id-${number}`,
  number,
  issuing_date: issuingDate,
  total_amount_cents: 14392,
  currency: CurrencyEnum.Usd,
  payment_status: paymentStatus,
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
    mockLocation.state = null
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

  describe('GIVEN the page opens back from Pay invoice', () => {
    // An invoice beyond the first page of the list.
    const PAID_NUMBER = 'LAG-202601-001'

    const searchResult = (
      paymentStatus: BillingInvoice['payment_status'],
    ): BillingInvoicesPage => ({
      invoices: [invoice(PAID_NUMBER, paymentStatus, '2026-01-11')],
      meta: { next_cursor: null },
    })

    const searchCalls = (): unknown[][] =>
      mockGetBillingInvoices.mock.calls.filter(([, { searchTerm }]) => searchTerm === PAID_NUMBER)

    const advancePoll = async (attempts: number): Promise<void> => {
      await act(async () => {
        await jest.advanceTimersByTimeAsync(BILLING_RETURN_POLL_INTERVAL_MS * attempts)
      })
    }

    beforeEach(() => {
      jest.useFakeTimers()
      mockLocation.state = {
        billingReturn: {
          kind: 'payInvoice',
          organizationId: 'production-id',
          invoiceId: `id-${PAID_NUMBER}`,
          invoiceNumber: PAID_NUMBER,
          leftAt: 0,
        },
      }
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    it('THEN should poll the invoice by its number until it shows Paid, then read the list again', async () => {
      const searchResults = [searchResult('unpaid'), searchResult('paid')]

      mockGetBillingInvoices.mockImplementation((_, { searchTerm }) =>
        Promise.resolve(searchTerm ? searchResults.shift() : FIRST_PAGE),
      )

      render(<PlanInvoicesBlock />)
      await waitFor(() => expect(rows()).toHaveLength(3))
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(searchCalls()).toEqual([
        ['production-id', { searchTerm: PAID_NUMBER }],
        ['production-id', { searchTerm: PAID_NUMBER }],
      ])
      // The first read, then the read once the invoice shows Paid.
      expect(mockGetBillingInvoices).toHaveBeenLastCalledWith('production-id', {
        searchTerm: undefined,
      })
      expect(mockGetBillingInvoices).toHaveBeenCalledTimes(4)
      expect(screen.queryByTestId(BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the invoice is listed while its payment is being confirmed THEN should show it pending, without Pay', async () => {
      const UNPAID_NUMBER = 'LAG-202611-006'

      mockLocation.state = {
        billingReturn: {
          kind: 'payInvoice',
          organizationId: 'production-id',
          invoiceId: `id-${UNPAID_NUMBER}`,
          invoiceNumber: UNPAID_NUMBER,
          leftAt: 0,
        },
      }
      mockGetBillingInvoices.mockResolvedValue(FIRST_PAGE)

      render(<PlanInvoicesBlock />)
      await waitFor(() => expect(rows()).toHaveLength(3))

      expect(within(rows()[0]).getByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeInTheDocument()
      expect(within(rows()[0]).queryByTestId(OPEN_ACTION_BUTTON_TEST_ID)).not.toBeInTheDocument()
      expect(within(rows()[1]).getByTestId(OPEN_ACTION_BUTTON_TEST_ID)).toBeInTheDocument()
    })

    it('WHEN the invoice is still not Paid after 30 seconds THEN should say the payment is being confirmed', async () => {
      mockGetBillingInvoices.mockImplementation((_, { searchTerm }) =>
        Promise.resolve(searchTerm ? searchResult('unpaid') : FIRST_PAGE),
      )

      render(<PlanInvoicesBlock />)
      await waitFor(() => expect(rows()).toHaveLength(3))
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(
        await screen.findByTestId(BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID),
      ).toBeInTheDocument()
      expect(searchCalls()).toHaveLength(BILLING_RETURN_POLL_ATTEMPTS)
    })

    it('WHEN the listed invoice is still not Paid after 30 seconds THEN should keep it pending, without Pay', async () => {
      const UNPAID_NUMBER = 'LAG-202611-006'

      mockLocation.state = {
        billingReturn: {
          kind: 'payInvoice',
          organizationId: 'production-id',
          invoiceId: `id-${UNPAID_NUMBER}`,
          invoiceNumber: UNPAID_NUMBER,
          leftAt: 0,
        },
      }
      mockGetBillingInvoices.mockResolvedValue(FIRST_PAGE)

      render(<PlanInvoicesBlock />)
      await waitFor(() => expect(rows()).toHaveLength(3))
      await advancePoll(BILLING_RETURN_POLL_ATTEMPTS)

      expect(
        await screen.findByTestId(BILLING_PAYMENT_STILL_CONFIRMING_TEST_ID),
      ).toBeInTheDocument()
      expect(within(rows()[0]).getByTestId(BILLING_INVOICE_PENDING_TEST_ID)).toBeInTheDocument()
      expect(within(rows()[0]).queryByTestId(OPEN_ACTION_BUTTON_TEST_ID)).not.toBeInTheDocument()
      expect(within(rows()[1]).getByTestId(OPEN_ACTION_BUTTON_TEST_ID)).toBeInTheDocument()
    })
  })
})
