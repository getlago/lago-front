import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { GENERIC_PLACEHOLDER_BUTTON_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ENTITY_SECTION_VIEW_NAME_TEST_ID } from '~/components/MainHeader/mainHeaderTestIds'
import { FORBIDDEN_ROUTE, HOME_ROUTE } from '~/core/router'
import { render, testMockNavigateFn } from '~/test-utils'

import {
  BILLING_GATE_LOADING_TEST_ID,
  BILLING_GATE_UNAVAILABLE_TEST_ID,
  BillingGate,
} from '../BillingGate'

const mockUseBillingPageGate = jest.fn()

jest.mock('~/hooks/useBillingPageGate', () => ({
  useBillingPageGate: () => mockUseBillingPageGate(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const PAGE_TEST_ID = 'billing-page'

const renderGate = (): void => {
  render(
    <>
      <MainHeader />
      <BillingGate>
        <div data-test={PAGE_TEST_ID} />
      </BillingGate>
    </>,
  )
}

describe('BillingGate', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the gate allows the page', () => {
    it('THEN should render the page', () => {
      mockUseBillingPageGate.mockReturnValue({ status: 'allowed' })

      renderGate()

      expect(screen.getByTestId(PAGE_TEST_ID)).toBeInTheDocument()
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the gate is checking the billing account', () => {
    it('THEN should show the Billing header and a spinner', () => {
      mockUseBillingPageGate.mockReturnValue({ status: 'loading' })

      renderGate()

      expect(screen.getByTestId(BILLING_GATE_LOADING_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)).toHaveTextContent(
        'text_1796402696638wkonk7z06r7',
      )
      expect(screen.queryByTestId(PAGE_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN billing-accounts cannot answer', () => {
    it('THEN should explain it and retry on click', async () => {
      const retry = jest.fn()

      mockUseBillingPageGate.mockReturnValue({ status: 'unavailable', retry })

      renderGate()

      expect(screen.getByTestId(BILLING_GATE_UNAVAILABLE_TEST_ID)).toHaveTextContent(
        'text_1796402696638t30e1cro8zv',
      )
      expect(screen.queryByTestId(PAGE_TEST_ID)).not.toBeInTheDocument()

      await userEvent.click(screen.getByTestId(GENERIC_PLACEHOLDER_BUTTON_TEST_ID))

      expect(retry).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN the gate refuses the page for the organization', () => {
    it('THEN should send the user home', () => {
      mockUseBillingPageGate.mockReturnValue({ status: 'refused', reason: 'organization' })

      renderGate()

      expect(screen.queryByTestId(PAGE_TEST_ID)).not.toBeInTheDocument()
      expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
      expect(testMockNavigateFn).toHaveBeenCalledWith(HOME_ROUTE, { replace: true })
    })
  })

  describe('GIVEN the gate refuses the page for the role', () => {
    it('THEN should replace the page with the forbidden page', () => {
      mockUseBillingPageGate.mockReturnValue({ status: 'refused', reason: 'role' })

      renderGate()

      expect(screen.queryByTestId(PAGE_TEST_ID)).not.toBeInTheDocument()
      expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
      expect(testMockNavigateFn).toHaveBeenCalledWith(FORBIDDEN_ROUTE, { replace: true })
    })
  })
})
