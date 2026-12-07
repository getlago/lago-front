import { screen, waitFor, within } from '@testing-library/react'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeTimeoutError } from '~/core/selfServe/client'
import { CountryCode } from '~/generated/graphql'
import { render } from '~/test-utils'

import { BILLING_BLOCK_ERROR_TEST_ID } from '../../common/BillingBlock'
import { BillingInformation } from '../../common/types'
import {
  BILLING_INFORMATION_BLOCK_TEST_ID,
  BILLING_INFORMATION_ROW_TEST_ID,
} from '../SettingsBillingInformationBlock'
import { BILLING_PAYMENT_METHODS_BLOCK_TEST_ID } from '../SettingsPaymentMethodsBlock'
import SettingsTab from '../SettingsTab'

const mockGetBillingPaymentMethods = jest.fn()
const mockGetBillingInformation = jest.fn()

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('~/components/drawers/useDrawer', () => ({
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn(), update: jest.fn() }),
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingPaymentMethods: (...args: unknown[]) => mockGetBillingPaymentMethods(...args),
  getBillingInformation: (...args: unknown[]) => mockGetBillingInformation(...args),
}))

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legal_name: null,
  tax_identification_number: null,
  email: 'billing@acme.example',
  address_line1: null,
  address_line2: null,
  zipcode: null,
  city: null,
  state: null,
  country: CountryCode.Us,
}

const block = (testId: string): HTMLElement => screen.getByTestId(testId)

describe('SettingsTab', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('GIVEN Payment methods times out', () => {
    it('THEN should show the error in Payment methods and keep Billing information working', async () => {
      mockGetBillingPaymentMethods.mockRejectedValue(
        new SelfServeTimeoutError('billing-accounts', new DOMException('', 'TimeoutError')),
      )
      mockGetBillingInformation.mockResolvedValue(INFORMATION)

      render(<SettingsTab />)

      expect(await screen.findAllByTestId(BILLING_INFORMATION_ROW_TEST_ID)).toHaveLength(4)
      await waitFor(() =>
        expect(
          within(block(BILLING_PAYMENT_METHODS_BLOCK_TEST_ID)).getByTestId(
            BILLING_BLOCK_ERROR_TEST_ID,
          ),
        ).toBeInTheDocument(),
      )
      expect(
        within(block(BILLING_INFORMATION_BLOCK_TEST_ID)).queryByTestId(BILLING_BLOCK_ERROR_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })
})
