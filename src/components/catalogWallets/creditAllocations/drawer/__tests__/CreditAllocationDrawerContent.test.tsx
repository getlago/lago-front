import { act, fireEvent, screen, within } from '@testing-library/react'
import { ComponentProps } from 'react'

import {
  CurrencyEnum,
  RateCardRateBillingIntervalUnitEnum,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'
import { useAppForm } from '~/hooks/forms/useAppform'
import { render } from '~/test-utils'

import { buildRateCard, STORAGE_FILTER } from '../../__tests__/fixtures'
import {
  CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_INVOICING_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PRODUCT_SKELETON_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_REMOVE_FILTER_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID,
  CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID,
  CreditAllocationDrawerContent,
} from '../CreditAllocationDrawerContent'
import { CREDIT_ALLOCATION_FORM_DEFAULTS, CreditAllocationFormValues } from '../validationSchema'

type ContentProps = Omit<ComponentProps<typeof CreditAllocationDrawerContent>, 'form'>

const { OngoingBalance } = WalletCreditAllocationTriggerEnum

const DEFAULT_PROPS: ContentProps = {
  isEdition: false,
  currency: CurrencyEnum.Usd,
  isCodeLocked: false,
  isDataReady: true,
  hasOngoingBalanceAllocation: false,
  appliedRateCards: [
    buildRateCard(),
    buildRateCard({
      id: 'card-2',
      productFilter: STORAGE_FILTER,
      activeRate: {
        id: 'rate-2',
        billingIntervalCount: 3,
        billingIntervalUnit: RateCardRateBillingIntervalUnitEnum.Month,
      },
    }),
  ],
}

type HostProps = Partial<ContentProps> & { initialValues?: Partial<CreditAllocationFormValues> }

let getValues: () => CreditAllocationFormValues

const Host = ({ initialValues = {}, ...props }: HostProps): JSX.Element => {
  const form = useAppForm({
    defaultValues: { ...CREDIT_ALLOCATION_FORM_DEFAULTS, ...initialValues },
  })

  getValues = () => form.state.values

  return <CreditAllocationDrawerContent form={form} {...DEFAULT_PROPS} {...props} />
}

const renderContent = async (props: HostProps = {}): Promise<void> => {
  await act(async () => {
    render(<Host {...props} />)
  })
}

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => {
    fireEvent.click(element)
  })
}

const getTriggerRadios = (): HTMLElement[] =>
  within(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID)).getAllByRole('radio')

const getInput = (testId: string): HTMLInputElement =>
  screen.getByTestId(testId).querySelector('input') as HTMLInputElement

describe('CreditAllocationDrawerContent', () => {
  const originalScrollIntoView = Element.prototype.scrollIntoView

  beforeEach(() => {
    Element.prototype.scrollIntoView = jest.fn()
  })

  afterEach(() => {
    Element.prototype.scrollIntoView = originalScrollIntoView
  })

  describe('GIVEN the trigger', () => {
    it('WHEN it is billing cycle THEN should show only its fields', async () => {
      await renderContent()

      expect(
        screen.getByTestId(CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID),
      ).toBeInTheDocument()
      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID)).toBeInTheDocument()
      expect(
        screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID),
      ).not.toBeInTheDocument()
    })

    it('WHEN switching back and forth THEN should clear the fields left behind', async () => {
      await renderContent({
        initialValues: {
          billingCycles: '3',
          productCode: 'storage',
          productFilterCode: 'europe',
          isFilterAdded: true,
        },
      })

      await click(getTriggerRadios()[1])

      expect(getValues()).toEqual({ ...CREDIT_ALLOCATION_FORM_DEFAULTS, trigger: OngoingBalance })
      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID)).not.toBeInTheDocument()

      await act(async () => {
        fireEvent.change(getInput(CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID), {
          target: { value: '8' },
        })
      })
      await click(getTriggerRadios()[0])

      expect(getValues()).toEqual(CREDIT_ALLOCATION_FORM_DEFAULTS)
    })

    it('WHEN the selected trigger is clicked again THEN should keep the typed values', async () => {
      await renderContent({ initialValues: { billingCycles: '3', productCode: 'storage' } })

      await click(getTriggerRadios()[0])

      expect(getValues()).toEqual(
        expect.objectContaining({ billingCycles: '3', productCode: 'storage' }),
      )
    })

    it.each([
      ['one already exists', { hasOngoingBalanceAllocation: true }],
      ['the data is loading', { isDataReady: false }],
    ])('WHEN %s THEN should disable only the ongoing balance option', async (_, props) => {
      await renderContent(props)

      expect(getTriggerRadios()[0]).toBeEnabled()
      expect(getTriggerRadios()[1]).toBeDisabled()
    })
  })

  describe('GIVEN the product filter', () => {
    it('WHEN it is added then removed THEN should clear its value', async () => {
      await renderContent({ initialValues: { productCode: 'storage' } })

      expect(screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID)).not.toBeInTheDocument()

      await click(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID))

      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID)).toBeInTheDocument()

      await click(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_REMOVE_FILTER_TEST_ID))

      expect(getValues()).toEqual(
        expect.objectContaining({ isFilterAdded: false, productFilterCode: '' }),
      )
      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the rate cards are loading', () => {
    it('THEN should show a skeleton instead of the product', async () => {
      await renderContent({ isDataReady: false })

      expect(
        screen.getByTestId(CREDIT_ALLOCATION_DRAWER_PRODUCT_SKELETON_TEST_ID),
      ).toBeInTheDocument()
      expect(screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN an edition', () => {
    it('THEN should lock trigger, product and filter without a remove button', async () => {
      await renderContent({
        isEdition: true,
        initialValues: {
          productCode: 'storage',
          productFilterCode: 'europe',
          isFilterAdded: true,
        },
      })

      getTriggerRadios().forEach((radio) => expect(radio).toBeDisabled())
      expect(getInput(CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID)).toBeDisabled()
      expect(getInput(CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID)).toBeDisabled()
      expect(getInput(CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID)).toBeEnabled()
      expect(
        screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_REMOVE_FILTER_TEST_ID),
      ).not.toBeInTheDocument()
    })

    it('WHEN it has no filter THEN should not offer to add one', async () => {
      await renderContent({ isEdition: true, initialValues: { productCode: 'storage' } })

      expect(
        screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID),
      ).not.toBeInTheDocument()
    })

    it.each([true, false])(
      'WHEN the code lock is %s THEN should reflect it on the code',
      async (isCodeLocked) => {
        await renderContent({ isEdition: true, isCodeLocked })

        expect(getInput(CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID).disabled).toBe(isCodeLocked)
      },
    )
  })

  describe('GIVEN the callout', () => {
    it.each([
      ['the product', { productCode: 'storage' }, 'every 1 month', 'Storage'],
      [
        'the filter',
        { productCode: 'storage', productFilterCode: 'europe', isFilterAdded: true },
        'every 3 months',
        'Europe',
      ],
    ])(
      'WHEN a billing cycle uses %s THEN should read its cadence',
      async (_, initialValues, interval, name) => {
        await renderContent({ initialValues: { ...initialValues, creditAmount: '100' } })

        const callout = screen.getByTestId(CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID)

        expect(callout).toHaveTextContent('$100.00')
        expect(callout).toHaveTextContent(interval)
        expect(callout).toHaveTextContent(name)
      },
    )

    it('WHEN no product is selected THEN should be hidden', async () => {
      await renderContent()

      expect(screen.queryByTestId(CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the trigger is ongoing balance THEN should read the three amounts', async () => {
      await renderContent({
        initialValues: {
          trigger: OngoingBalance,
          thresholdCredits: '5',
          purchaseAmount: '80',
          creditAmount: '100',
        },
      })

      expect(screen.getByTestId(CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID)).toHaveTextContent(
        /\$5\.00.*\$80\.00.*\$100\.00/,
      )
    })
  })

  describe('GIVEN an ongoing balance purchase amount', () => {
    it.each([
      ['', false],
      ['0', false],
      ['80', true],
    ])(
      'WHEN it is "%s" THEN invoicing visibility should be %s',
      async (purchaseAmount, isShown) => {
        await renderContent({ initialValues: { trigger: OngoingBalance, purchaseAmount } })

        expect(screen.queryAllByTestId(CREDIT_ALLOCATION_DRAWER_INVOICING_TEST_ID)).toHaveLength(
          isShown ? 1 : 0,
        )
      },
    )
  })
})
