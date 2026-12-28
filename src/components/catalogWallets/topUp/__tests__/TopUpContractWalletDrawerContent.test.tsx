import { act, fireEvent, screen } from '@testing-library/react'
import { ComponentProps } from 'react'

import { CurrencyEnum } from '~/generated/graphql'
import { useAppForm } from '~/hooks/forms/useAppform'
import { render } from '~/test-utils'

import {
  TOP_UP_DRAWER_AMOUNTS_HELPER_TEST_ID,
  TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID,
  TOP_UP_DRAWER_INVOICING_TEST_ID,
  TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID,
  TOP_UP_DRAWER_REMOVE_EXTERNAL_ID_TEST_ID,
  TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID,
  TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID,
  TopUpContractWalletDrawerContent,
} from '../TopUpContractWalletDrawerContent'
import { TOP_UP_FORM_DEFAULTS, TopUpFormValues } from '../validationSchema'

type ContentProps = Omit<ComponentProps<typeof TopUpContractWalletDrawerContent>, 'form'>

const DEFAULT_PROPS: ContentProps = {
  currency: CurrencyEnum.Usd,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  limitErrorPurchaseAmount: null,
}

type HostProps = Partial<ContentProps> & { initialValues?: Partial<TopUpFormValues> }

const Host = ({ initialValues = {}, ...props }: HostProps): JSX.Element => {
  const form = useAppForm({ defaultValues: { ...TOP_UP_FORM_DEFAULTS, ...initialValues } })

  return <TopUpContractWalletDrawerContent form={form} {...DEFAULT_PROPS} {...props} />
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

const hasPurchaseAmountError = (): boolean =>
  !!screen.getByTestId(TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID).querySelector('.Mui-error')

describe('TopUpContractWalletDrawerContent', () => {
  describe('GIVEN the external id is empty', () => {
    it('THEN should hide the field behind the show button', async () => {
      await renderContent()

      expect(screen.queryByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID)).not.toBeInTheDocument()
      expect(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID)).toBeInTheDocument()
    })

    describe('WHEN the show button is clicked', () => {
      it('THEN should reveal the field and hide it again on remove', async () => {
        await renderContent()

        await click(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID))

        expect(screen.getByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID)).not.toBeInTheDocument()

        await click(screen.getByTestId(TOP_UP_DRAWER_REMOVE_EXTERNAL_ID_TEST_ID))

        expect(screen.queryByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID)).not.toBeInTheDocument()
        expect(screen.getByTestId(TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the external id holds a value', () => {
    it('THEN should render the field expanded', async () => {
      await renderContent({ initialValues: { externalId: 'my-id' } })

      expect(screen.getByTestId(TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN the amounts', () => {
    it('THEN should render the amounts helper with both formatted amounts', async () => {
      await renderContent({ initialValues: { purchaseAmount: '10', creditAmount: '12' } })

      const helper = screen.getByTestId(TOP_UP_DRAWER_AMOUNTS_HELPER_TEST_ID)

      expect(helper).toHaveTextContent('$10.00')
      expect(helper).toHaveTextContent('$12.00')
    })
  })

  describe('GIVEN the purchase amount', () => {
    it.each([{ purchaseAmount: '' }, { purchaseAmount: '0' }])(
      'THEN should hide the invoicing section for "$purchaseAmount"',
      async ({ purchaseAmount }) => {
        await renderContent({ initialValues: { purchaseAmount } })

        expect(screen.queryByTestId(TOP_UP_DRAWER_INVOICING_TEST_ID)).not.toBeInTheDocument()
      },
    )

    it('THEN should show the invoicing section when above zero', async () => {
      await renderContent({ initialValues: { purchaseAmount: '5' } })

      expect(screen.getByTestId(TOP_UP_DRAWER_INVOICING_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('GIVEN no limit error', () => {
    it('THEN should hide the skip limits switch and show no purchase amount error', async () => {
      await renderContent({
        initialValues: { purchaseAmount: '100' },
        topUpMinAmountCents: '50000',
      })

      expect(screen.queryByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).not.toBeInTheDocument()
      expect(hasPurchaseAmountError()).toBe(false)
    })
  })

  describe('GIVEN a limit error on the current purchase amount', () => {
    const limitProps: HostProps = {
      topUpMinAmountCents: '50000',
      topUpMaxAmountCents: '100000',
      limitErrorPurchaseAmount: '100',
    }

    it('THEN should show the skip limits switch and the purchase amount error', async () => {
      await renderContent({ ...limitProps, initialValues: { purchaseAmount: '100' } })

      expect(screen.getByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).toBeInTheDocument()
      expect(hasPurchaseAmountError()).toBe(true)
    })

    it.each([
      { label: 'only a minimum', topUpMinAmountCents: '50000', topUpMaxAmountCents: null },
      { label: 'only a maximum', topUpMinAmountCents: null, topUpMaxAmountCents: '100' },
    ])(
      'THEN should show the purchase amount error with $label',
      async ({ topUpMinAmountCents, topUpMaxAmountCents }) => {
        await renderContent({
          limitErrorPurchaseAmount: '100',
          topUpMinAmountCents,
          topUpMaxAmountCents,
          initialValues: { purchaseAmount: '100' },
        })

        expect(hasPurchaseAmountError()).toBe(true)
      },
    )

    it.each([
      { label: 'missing', topUpMinAmountCents: null },
      { label: 'already respected', topUpMinAmountCents: '5000' },
    ])(
      'THEN should still show an error when the known limits are $label',
      async ({ topUpMinAmountCents }) => {
        await renderContent({
          limitErrorPurchaseAmount: '100',
          topUpMinAmountCents,
          initialValues: { purchaseAmount: '100' },
        })

        expect(hasPurchaseAmountError()).toBe(true)
      },
    )

    describe('WHEN limits are ignored', () => {
      it('THEN should keep the switch and drop the purchase amount error', async () => {
        await renderContent({
          ...limitProps,
          initialValues: { purchaseAmount: '100', ignoreTopUpLimits: true },
        })

        expect(screen.getByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).toBeInTheDocument()
        expect(hasPurchaseAmountError()).toBe(false)
      })
    })

    describe('WHEN the purchase amount differs from the rejected one', () => {
      it('THEN should drop the purchase amount error', async () => {
        await renderContent({ ...limitProps, initialValues: { purchaseAmount: '200' } })

        expect(screen.getByTestId(TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID)).toBeInTheDocument()
        expect(hasPurchaseAmountError()).toBe(false)
      })
    })
  })
})
