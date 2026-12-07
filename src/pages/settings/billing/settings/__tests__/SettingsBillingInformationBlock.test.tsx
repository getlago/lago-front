import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { initializeTranslations } from '~/core/apolloClient'
import { SelfServeTimeoutError } from '~/core/selfServe/client'
import { CountryCode } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  BILLING_BLOCK_ERROR_TEST_ID,
  BILLING_BLOCK_RETRY_BUTTON_TEST_ID,
} from '../../common/BillingBlock'
import { BillingInformation } from '../../common/types'
import {
  BILLING_INFORMATION_EDIT_BUTTON_TEST_ID,
  BILLING_INFORMATION_LOADING_TEST_ID,
  BILLING_INFORMATION_ROW_TEST_ID,
  SettingsBillingInformationBlock,
} from '../SettingsBillingInformationBlock'

const mockGetBillingInformation = jest.fn()
const mockOpenDrawer = jest.fn()
const mockDrawerProps: { onSaved?: (information: BillingInformation) => void } = {}

const mockOrganizationInfos = { organization: { id: 'production-id' } }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockOrganizationInfos,
}))

jest.mock('../../common/billingApi', () => ({
  ...jest.requireActual('../../common/billingApi'),
  getBillingInformation: (...args: unknown[]) => mockGetBillingInformation(...args),
}))

jest.mock('../billingInformationDrawer/useBillingInformationDrawer', () => ({
  useBillingInformationDrawer: (props: { onSaved: (information: BillingInformation) => void }) => {
    mockDrawerProps.onSaved = props.onSaved

    return { openDrawer: mockOpenDrawer }
  },
}))

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legal_name: 'Acme Analytics, Inc.',
  tax_identification_number: '12-3456789',
  email: 'billing@acme.example',
  address_line1: '500 Market Street',
  address_line2: 'Suite 400',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: CountryCode.Us,
}

const EMAIL_ONLY: BillingInformation = {
  name: null,
  legal_name: null,
  tax_identification_number: null,
  email: 'billing@acme.example',
  address_line1: null,
  address_line2: null,
  zipcode: null,
  city: null,
  state: null,
  country: null,
}

const informationRows = async (): Promise<HTMLElement[]> =>
  screen.findAllByTestId(BILLING_INFORMATION_ROW_TEST_ID)

describe('SettingsBillingInformationBlock', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.resetAllMocks()
    delete mockDrawerProps.onSaved
  })

  describe('GIVEN filled billing information', () => {
    beforeEach(() => {
      mockGetBillingInformation.mockResolvedValue(INFORMATION)
    })

    it('THEN should show the name, tax ID, email and address, in that order', async () => {
      render(<SettingsBillingInformationBlock />)

      const [name, taxId, email, address] = await informationRows()

      expect(mockGetBillingInformation).toHaveBeenCalledWith('production-id')
      expect(name).toHaveTextContent(/^NameAcme Analytics$/)
      expect(taxId).toHaveTextContent(/^Tax identification number12-3456789$/)
      expect(email).toHaveTextContent(/^Emailbilling@acme\.example$/)
      expect(address).toHaveTextContent(
        /^Billing address500 Market Street Suite 400 San Francisco, CA 94105 United States/,
      )
      expect(screen.queryByText('Not defined')).not.toBeInTheDocument()
    })

    it('WHEN clicking Edit details THEN should open the drawer with the current values', async () => {
      render(<SettingsBillingInformationBlock />)

      await informationRows()
      await userEvent.click(screen.getByTestId(BILLING_INFORMATION_EDIT_BUTTON_TEST_ID))

      expect(mockOpenDrawer).toHaveBeenCalledWith(INFORMATION)
    })

    it('WHEN the drawer saves THEN should show the saved values without another request', async () => {
      render(<SettingsBillingInformationBlock />)

      await informationRows()
      act(() => mockDrawerProps.onSaved?.({ ...INFORMATION, name: 'Acme Labs' }))

      const [name] = await informationRows()

      expect(name).toHaveTextContent(/^NameAcme Labs$/)
      expect(mockGetBillingInformation).toHaveBeenCalledTimes(1)
    })
  })

  describe('GIVEN billing information that only holds the signup email', () => {
    it('THEN should show a placeholder for every empty row, the address included', async () => {
      mockGetBillingInformation.mockResolvedValue(EMAIL_ONLY)

      render(<SettingsBillingInformationBlock />)

      const [name, taxId, email, address] = await informationRows()

      expect(name).toHaveTextContent(/^NameNot defined$/)
      expect(taxId).toHaveTextContent(/^Tax identification numberNot defined$/)
      expect(email).toHaveTextContent(/^Emailbilling@acme\.example$/)
      expect(address).toHaveTextContent(/^Billing addressNot defined$/)
      expect(screen.getByTestId(BILLING_INFORMATION_EDIT_BUTTON_TEST_ID)).toBeEnabled()
    })
  })

  describe('GIVEN the billing information is loading', () => {
    it('THEN should show the rows skeleton and keep Edit details disabled', async () => {
      mockGetBillingInformation.mockReturnValue(new Promise(() => undefined))

      render(<SettingsBillingInformationBlock />)

      expect(await screen.findByTestId(BILLING_INFORMATION_LOADING_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(BILLING_INFORMATION_EDIT_BUTTON_TEST_ID)).toBeDisabled()
    })
  })

  describe('GIVEN the billing information fails to load', () => {
    it('THEN should show the block error with Edit details disabled, and the rows after a retry', async () => {
      mockGetBillingInformation
        .mockRejectedValueOnce(new SelfServeTimeoutError('billing-accounts', null))
        .mockResolvedValueOnce(INFORMATION)

      render(<SettingsBillingInformationBlock />)

      expect(await screen.findByTestId(BILLING_BLOCK_ERROR_TEST_ID)).toBeInTheDocument()
      expect(screen.getByTestId(BILLING_INFORMATION_EDIT_BUTTON_TEST_ID)).toBeDisabled()

      await userEvent.click(screen.getByTestId(BILLING_BLOCK_RETRY_BUTTON_TEST_ID))

      expect(await informationRows()).toHaveLength(4)
      await waitFor(() =>
        expect(screen.getByTestId(BILLING_INFORMATION_EDIT_BUTTON_TEST_ID)).toBeEnabled(),
      )
    })
  })
})
