import { render, screen, waitFor } from '@testing-library/react'

import { FiltersItemInvoiceType } from '~/components/Filters/graphql/filtersElements/FiltersItemInvoiceType'
import { FeatureFlagEnum, InvoiceTypeEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

const mockSetFilterValue = jest.fn()
const mockHasFeatureFlag = jest.fn<boolean, [FeatureFlagEnum]>(() => true)

const mockComboBoxData = jest.fn()

jest.mock('~/components/form', () => {
  const actual = jest.requireActual('~/components/form')
  const { createElement } = jest.requireActual('react')

  return {
    ...actual,
    MultipleComboBox: (props: { data: Array<{ value: string }> }) => {
      mockComboBoxData(props.data.map(({ value }) => value))

      return createElement(actual.MultipleComboBox, props)
    },
  }
})

jest.mock('~/hooks/useOrganizationInfos', () => ({
  ...jest.requireActual('~/hooks/useOrganizationInfos'),
  useOrganizationInfos: () => ({ hasFeatureFlag: mockHasFeatureFlag }),
}))

const renderComponent = (value?: string) => {
  return render(<FiltersItemInvoiceType value={value} setFilterValue={mockSetFilterValue} />, {
    wrapper: AllTheProviders,
  })
}

describe('FiltersItemInvoiceType', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasFeatureFlag.mockImplementation(() => true)
  })

  describe('GIVEN no initial value', () => {
    it('THEN displays the combobox', async () => {
      renderComponent()

      await waitFor(() => {
        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a single value', () => {
    it.each([
      ['add_on', InvoiceTypeEnum.AddOn],
      ['advance_charges', InvoiceTypeEnum.AdvanceCharges],
      ['contract', InvoiceTypeEnum.Contract],
      ['credit', InvoiceTypeEnum.Credit],
      ['credit_purchase', InvoiceTypeEnum.CreditPurchase],
      ['one_off', InvoiceTypeEnum.OneOff],
      ['progressive_billing', InvoiceTypeEnum.ProgressiveBilling],
      ['subscription', InvoiceTypeEnum.Subscription],
    ])('THEN displays chip for %s', async (_, enumValue) => {
      renderComponent(enumValue)

      await waitFor(() => {
        expect(screen.getByText(enumValue)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN multiple values', () => {
    it('THEN displays all chips', async () => {
      const multipleValues = `${InvoiceTypeEnum.Credit},${InvoiceTypeEnum.Subscription}`

      renderComponent(multipleValues)

      await waitFor(() => {
        expect(screen.getByText(InvoiceTypeEnum.Credit)).toBeInTheDocument()
        expect(screen.getByText(InvoiceTypeEnum.Subscription)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the catalog wallets feature flag', () => {
    describe('WHEN it is enabled', () => {
      it('THEN lists the credit purchase option', () => {
        renderComponent()

        expect(mockComboBoxData).toHaveBeenLastCalledWith(
          expect.arrayContaining([InvoiceTypeEnum.Credit, InvoiceTypeEnum.CreditPurchase]),
        )
      })
    })

    describe('WHEN it is disabled', () => {
      it('THEN does not list the credit purchase option', () => {
        mockHasFeatureFlag.mockImplementation((flag) => flag !== FeatureFlagEnum.CatalogWallets)

        renderComponent()

        const options = mockComboBoxData.mock.lastCall?.[0]

        expect(options).toContain(InvoiceTypeEnum.Credit)
        expect(options).not.toContain(InvoiceTypeEnum.CreditPurchase)
      })
    })
  })
})
