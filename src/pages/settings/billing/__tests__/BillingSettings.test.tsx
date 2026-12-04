import { screen } from '@testing-library/react'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { FORBIDDEN_ROUTE } from '~/core/router'
import { render, testMockNavigateFn } from '~/test-utils'

import BillingPlanDetails from '../BillingPlanDetails'
import BillingSettings from '../BillingSettings'
import { BILLING_PLAN_DETAILS_TEST_ID } from '../plan/PlanDetails'
import { BILLING_PLAN_TAB_TEST_ID } from '../plan/PlanTab'
import { BILLING_SETTINGS_TAB_TEST_ID } from '../settings/SettingsTab'
import { BILLING_USAGE_TAB_TEST_ID } from '../usage/UsageTab'

const mockUseBillingPageGate = jest.fn()

jest.mock('~/hooks/useBillingPageGate', () => ({
  useBillingPageGate: () => mockUseBillingPageGate(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: jest.fn() }),
}))

const renderAt = (path: string, page: JSX.Element = <BillingSettings />): void => {
  window.history.pushState({}, '', path)
  render(
    <>
      <MainHeader />
      {page}
    </>,
  )
}

describe('BillingSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockUseBillingPageGate.mockReturnValue({ status: 'allowed' })
  })

  describe('GIVEN the gate allows the page', () => {
    it.each([
      ['plan', BILLING_PLAN_TAB_TEST_ID],
      ['usage', BILLING_USAGE_TAB_TEST_ID],
      ['settings', BILLING_SETTINGS_TAB_TEST_ID],
    ])('WHEN opening the %s tab THEN should render it under the Billing header', (tab, testId) => {
      renderAt(`/settings/billing/${tab}`)

      expect(screen.getByTestId(testId)).toBeInTheDocument()
      expect(screen.getByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)).toHaveTextContent(
        'text_1796402696638wkonk7z06r7',
      )
      expect(screen.getByTestId(ENTITY_SECTION_METADATA_TEST_ID)).toHaveTextContent(
        'text_1796402696638bsnv4k0b7r0',
      )
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })

    it.each(['/settings/billing', '/settings/billing/invoices'])(
      'WHEN opening %s THEN should open the Plan tab in place',
      (path) => {
        renderAt(path)

        expect(testMockNavigateFn).toHaveBeenCalledWith('/settings/billing/plan', { replace: true })
      },
    )
  })

  describe('GIVEN the gate refuses the page', () => {
    it('THEN should only send the user to the forbidden page', () => {
      mockUseBillingPageGate.mockReturnValue({ status: 'refused', reason: 'role' })

      renderAt('/settings/billing')

      expect(testMockNavigateFn).toHaveBeenCalledTimes(1)
      expect(testMockNavigateFn).toHaveBeenCalledWith(FORBIDDEN_ROUTE)
      expect(screen.queryByTestId(BILLING_PLAN_TAB_TEST_ID)).not.toBeInTheDocument()
    })
  })
})

describe('BillingPlanDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('GIVEN the gate allows the page THEN should render the plan details', () => {
    mockUseBillingPageGate.mockReturnValue({ status: 'allowed' })

    renderAt('/settings/billing/plan/details', <BillingPlanDetails />)

    expect(screen.getByTestId(BILLING_PLAN_DETAILS_TEST_ID)).toBeInTheDocument()
  })

  it('GIVEN the gate refuses the page THEN should send the user to the forbidden page', () => {
    mockUseBillingPageGate.mockReturnValue({ status: 'refused', reason: 'role' })

    renderAt('/settings/billing/plan/details', <BillingPlanDetails />)

    expect(screen.queryByTestId(BILLING_PLAN_DETAILS_TEST_ID)).not.toBeInTheDocument()
    expect(testMockNavigateFn).toHaveBeenCalledWith(FORBIDDEN_ROUTE)
  })
})
