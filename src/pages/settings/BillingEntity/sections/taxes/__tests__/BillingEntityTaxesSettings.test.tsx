import { act, screen } from '@testing-library/react'

import { GetBillingEntityQuery } from '~/generated/graphql'
import { render } from '~/test-utils'

import BillingEntityTaxesSettings from '../BillingEntityTaxesSettings'
import { APPLY_TAX_BUTTON_TEST_ID } from '../dataTestConstants'

const mockUseGetBillingEntityQuery = jest.fn()
const mockOpenApplyTaxDialog = jest.fn()

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ billingEntityCode: 'acme' }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetBillingEntityQuery: () => mockUseGetBillingEntityQuery(),
  useGetBillingEntityTaxesQuery: () => ({
    data: { billingEntityTaxes: { collection: [] } },
    loading: false,
    error: undefined,
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))

jest.mock('~/pages/settings/BillingEntity/sections/taxes/ApplyTaxDialog', () => ({
  useApplyTaxDialog: () => ({ openApplyTaxDialog: mockOpenApplyTaxDialog }),
}))

jest.mock('~/pages/settings/BillingEntity/sections/taxes/RemoveTaxDialog', () => ({
  useRemoveTaxDialog: () => ({ openRemoveTaxDialog: jest.fn() }),
}))

const billingEntity = {
  __typename: 'BillingEntity',
  id: 'be-1',
  code: 'acme',
  name: 'Acme',
} as unknown as NonNullable<GetBillingEntityQuery['billingEntity']>

const renderSettings = async (
  loadedBillingEntity: GetBillingEntityQuery['billingEntity'] | undefined,
): Promise<void> => {
  mockUseGetBillingEntityQuery.mockReturnValue({
    data: loadedBillingEntity ? { billingEntity: loadedBillingEntity } : undefined,
    loading: !loadedBillingEntity,
  })

  await act(async () => {
    render(<BillingEntityTaxesSettings />)
  })
}

describe('BillingEntityTaxesSettings', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the billing entity is still loading', () => {
    it('THEN the apply tax button is disabled', async () => {
      await renderSettings(undefined)

      // A click here used to be silently dropped: the handler needs the billing entity id.
      expect(screen.getByTestId(APPLY_TAX_BUTTON_TEST_ID)).toBeDisabled()
    })
  })

  describe('GIVEN the billing entity is loaded', () => {
    it('THEN the apply tax button opens the dialog for that billing entity', async () => {
      await renderSettings(billingEntity)

      await act(async () => {
        screen.getByTestId(APPLY_TAX_BUTTON_TEST_ID).click()
      })

      expect(mockOpenApplyTaxDialog).toHaveBeenCalledWith('be-1')
    })
  })
})
