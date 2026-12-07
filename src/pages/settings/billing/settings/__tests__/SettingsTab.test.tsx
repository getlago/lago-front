import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeApiError, SelfServeTimeoutError } from '~/core/selfServe/client'
import { CountryCode } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingInformation, BillingPaymentMethod } from '../../common/types'
import {
  BILLING_INFORMATION_BLOCK_TEST_ID,
  BILLING_INFORMATION_ROW_TEST_ID,
} from '../SettingsBillingInformationBlock'
import {
  BILLING_PAYMENT_METHOD_ROW_TEST_ID,
  BILLING_PAYMENT_METHODS_BLOCK_TEST_ID,
} from '../SettingsPaymentMethodsBlock'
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

const PAYMENT_METHODS: BillingPaymentMethod[] = [{ lago_id: 'default-card-id', is_default: true }]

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

  describe('GIVEN both blocks load', () => {
    it('THEN should show Payment methods, then Billing information', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue(PAYMENT_METHODS)
      mockGetBillingInformation.mockResolvedValue(INFORMATION)

      render(<SettingsTab />)

      await screen.findByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)
      await screen.findAllByTestId(BILLING_INFORMATION_ROW_TEST_ID)

      expect(
        block(BILLING_PAYMENT_METHODS_BLOCK_TEST_ID).compareDocumentPosition(
          block(BILLING_INFORMATION_BLOCK_TEST_ID),
        ),
      ).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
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

  describe('GIVEN Billing information answers a third-party error', () => {
    it('THEN should show the error in Billing information, and retrying it should reload that block only', async () => {
      mockGetBillingPaymentMethods.mockResolvedValue(PAYMENT_METHODS)
      mockGetBillingInformation
        .mockRejectedValueOnce(
          new SelfServeApiError({
            serviceName: 'billing-accounts',
            status: 422,
            code: 'third_party_error',
            errorDetails: null,
          }),
        )
        .mockResolvedValueOnce(INFORMATION)

      render(<SettingsTab />)

      expect(await screen.findByTestId(BILLING_PAYMENT_METHOD_ROW_TEST_ID)).toBeInTheDocument()

      await userEvent.click(
        await within(block(BILLING_INFORMATION_BLOCK_TEST_ID)).findByTestId(
          BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
        ),
      )

      expect(await screen.findAllByTestId(BILLING_INFORMATION_ROW_TEST_ID)).toHaveLength(4)
      expect(mockGetBillingInformation).toHaveBeenCalledTimes(2)
      expect(mockGetBillingPaymentMethods).toHaveBeenCalledTimes(1)
      expect(
        within(block(BILLING_PAYMENT_METHODS_BLOCK_TEST_ID)).queryByTestId(
          BILLING_BLOCK_ERROR_TEST_ID,
        ),
      ).not.toBeInTheDocument()
    })
  })
})
