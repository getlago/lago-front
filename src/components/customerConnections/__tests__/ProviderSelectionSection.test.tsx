import { configure, render, screen } from '@testing-library/react'

import { ConnectionComboBoxDataItem } from '~/components/customerConnections/ConnectionComboBox'
import type { CustomerConnectionDrawerFormApi } from '~/components/customerConnections/CustomerConnectionDrawer'
import {
  type LockedConnectionSelection,
  PROVIDER_SELECTION_DEFAULT_BADGE_TEST_ID,
  PROVIDER_SELECTION_LOCKED_SELECTOR_TEST_ID,
  PROVIDER_SELECTION_TITLE_TEST_ID,
  ProviderSelectionSection,
} from '~/components/customerConnections/ProviderSelectionSection'
import { ConnectionCategory } from '~/components/customerConnections/types'
import { useAppForm } from '~/hooks/forms/useAppform'

configure({ testIdAttribute: 'data-test' })

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => jest.requireActual('../../../../translations/base.json')[key],
  }),
}))

const PAYMENT_OPTIONS: ConnectionComboBoxDataItem[] = [
  { value: 'stripe-conn', label: 'Stripe EU', subLabel: 'stripe-conn', group: 'stripe' },
  {
    value: 'gocardless-conn',
    label: 'GoCardless',
    subLabel: 'gocardless-conn',
    group: 'gocardless',
  },
  { value: 'adyen-conn', label: 'Adyen', subLabel: 'adyen-conn', group: 'adyen' },
  { value: 'moneyhash-conn', label: 'MoneyHash', subLabel: 'moneyhash-conn', group: 'moneyhash' },
  { value: 'whop-conn', label: 'Whop', subLabel: 'whop-conn', group: 'whop' },
]

const ACCOUNTING_OPTIONS: ConnectionComboBoxDataItem[] = [
  { value: 'netsuite-conn', label: 'NetSuite EU', subLabel: 'netsuite-conn', group: 'Netsuite' },
]

const Harness = ({
  category,
  options,
  providerCode,
  lockedSelection,
}: {
  category: ConnectionCategory
  options: ConnectionComboBoxDataItem[]
  providerCode?: string
  lockedSelection?: LockedConnectionSelection
}) => {
  const form = useAppForm({
    defaultValues: {
      providerCode: providerCode as string | undefined,
    },
  })

  return (
    <ProviderSelectionSection
      form={form as unknown as CustomerConnectionDrawerFormApi}
      category={category}
      options={options}
      lockedSelection={lockedSelection}
    />
  )
}

describe('ProviderSelectionSection', () => {
  describe('GIVEN a locked selection (persisted connection)', () => {
    describe('WHEN the section renders', () => {
      it('THEN should display the read-only selector with the connection identity', () => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
            lockedSelection={{ title: 'Stripe EU', subtitle: 'stripe-conn', icon: <svg /> }}
          />,
        )

        const selector = screen.getByTestId(PROVIDER_SELECTION_LOCKED_SELECTOR_TEST_ID)

        expect(selector).toBeInTheDocument()
        expect(selector).toHaveTextContent('Stripe EU')
        expect(selector).toHaveTextContent('stripe-conn')
      })

      it.each([
        ['display the Default badge when the connection is the default', true],
        ['hide the Default badge when it is not', false],
      ])('THEN should %s', (_, isDefault) => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
            lockedSelection={{
              title: 'Stripe EU',
              subtitle: 'stripe-conn',
              icon: <svg />,
              isDefault,
            }}
          />,
        )

        const badge = screen.queryByTestId(PROVIDER_SELECTION_DEFAULT_BADGE_TEST_ID)

        if (isDefault) {
          expect(badge).toBeInTheDocument()
        } else {
          expect(badge).not.toBeInTheDocument()
        }
      })

      it('THEN should not display the provider combobox', () => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
            lockedSelection={{ title: 'Stripe EU', icon: <svg /> }}
          />,
        )

        expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN no locked selection (creation or in-session connection)', () => {
    describe('WHEN the section renders', () => {
      it('THEN should display the provider combobox', () => {
        render(<Harness category={ConnectionCategory.Payment} options={PAYMENT_OPTIONS} />)

        expect(screen.getByRole('combobox')).toBeInTheDocument()
      })

      it('THEN should not display the read-only selector', () => {
        render(<Harness category={ConnectionCategory.Payment} options={PAYMENT_OPTIONS} />)

        expect(
          screen.queryByTestId(PROVIDER_SELECTION_LOCKED_SELECTOR_TEST_ID),
        ).not.toBeInTheDocument()
      })

      it('THEN should open the options menu as soon as the combobox is focused (LAGO-1733)', async () => {
        render(<Harness category={ConnectionCategory.Payment} options={PAYMENT_OPTIONS} />)

        const input = screen.getByRole('combobox') as HTMLInputElement

        input.focus()

        // Options themselves are virtualized (not mounted in jsdom):
        // the open state is the behaviour under test
        // 1s default: the popper loses the race under a loaded parallel run
        expect(await screen.findByRole('listbox', {}, { timeout: 5000 })).toBeInTheDocument()
        expect(input).toHaveAttribute('aria-expanded', 'true')
      })

      it('THEN should not auto-open the menu on focus when a provider is already selected', () => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
          />,
        )

        const input = screen.getByRole('combobox') as HTMLInputElement

        input.focus()

        expect(input).toHaveAttribute('aria-expanded', 'false')
      })

      it('THEN should keep the combobox even when a provider is selected', () => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
          />,
        )

        expect(screen.getByRole('combobox')).toBeInTheDocument()
        expect(
          screen.queryByTestId(PROVIDER_SELECTION_LOCKED_SELECTOR_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the section renders for any category', () => {
      it.each([
        ['payment', ConnectionCategory.Payment, PAYMENT_OPTIONS],
        ['accounting', ConnectionCategory.Accounting, ACCOUNTING_OPTIONS],
        ['tax', ConnectionCategory.Tax, []],
        ['crm', ConnectionCategory.Crm, []],
      ])('THEN should display the %s section title', (_, category, options) => {
        render(<Harness category={category} options={options} />)

        expect(screen.getByTestId(PROVIDER_SELECTION_TITLE_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a category without any connection to pick', () => {
    describe('WHEN the combobox opens', () => {
      it.each([
        ['tax', ConnectionCategory.Tax, 'No tax connection available. Create one and try again.'],
        [
          'payment',
          ConnectionCategory.Payment,
          'Please connect your external tools in the Settings → Integration section',
        ],
      ])('THEN should show the %s empty text', async (_, category, expectedText) => {
        render(<Harness category={category} options={[]} />)

        const input = screen.getByRole('combobox') as HTMLInputElement

        input.focus()

        expect(await screen.findByText(expectedText, {}, { timeout: 5000 })).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a payment provider with a dedicated info alert', () => {
    describe('WHEN that provider is selected', () => {
      it.each([['gocardless-conn'], ['adyen-conn'], ['moneyhash-conn'], ['whop-conn']])(
        'THEN should display the info alert for %s',
        (code) => {
          render(
            <Harness
              category={ConnectionCategory.Payment}
              options={PAYMENT_OPTIONS}
              providerCode={code}
            />,
          )

          expect(screen.getByTestId('alert-type-info')).toBeInTheDocument()
        },
      )
    })

    describe('WHEN a provider without info alert is selected (stripe)', () => {
      it('THEN should not display any info alert', () => {
        render(
          <Harness
            category={ConnectionCategory.Payment}
            options={PAYMENT_OPTIONS}
            providerCode="stripe-conn"
          />,
        )

        expect(screen.queryByTestId('alert-type-info')).not.toBeInTheDocument()
      })
    })

    describe('WHEN nothing is selected yet', () => {
      it('THEN should not display any info alert', () => {
        render(<Harness category={ConnectionCategory.Payment} options={PAYMENT_OPTIONS} />)

        expect(screen.queryByTestId('alert-type-info')).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a non-payment category', () => {
    describe('WHEN a connection is selected', () => {
      it('THEN should not display any payment info alert', () => {
        render(
          <Harness
            category={ConnectionCategory.Accounting}
            options={ACCOUNTING_OPTIONS}
            providerCode="netsuite-conn"
          />,
        )

        expect(screen.queryByTestId('alert-type-info')).not.toBeInTheDocument()
      })
    })
  })
})
