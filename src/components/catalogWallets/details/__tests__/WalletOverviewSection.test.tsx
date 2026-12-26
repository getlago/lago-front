import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  PlanWalletForDetailsFragment,
  WalletScopeFeeTypeEnum,
  WalletScopeTypeEnum,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { APPLIED_RATE_CARDS, buildPlanWallet } from './fixtures'

import {
  WALLET_OVERVIEW_EDIT_TEST_ID,
  WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID,
  WALLET_OVERVIEW_SECTION_TEST_ID,
  WALLET_OVERVIEW_TAX_CHIP_TEST_ID,
  WalletOverviewSection,
} from '../WalletOverviewSection'

const renderSection = ({
  wallet = {},
  onEdit,
}: {
  wallet?: Partial<PlanWalletForDetailsFragment>
  onEdit?: () => void
} = {}) =>
  render(
    <AllTheProviders>
      <WalletOverviewSection
        wallet={buildPlanWallet(wallet)}
        appliedRateCards={APPLIED_RATE_CARDS}
        onEdit={onEdit}
      />
    </AllTheProviders>,
  )

const getScopeChipLabels = (): Array<string | null> =>
  screen.getAllByTestId(WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID).map((chip) => chip.textContent)

describe('WalletOverviewSection', () => {
  describe('GIVEN a wallet with every field set', () => {
    it('THEN renders its name, code and priority', async () => {
      renderSection()

      await screen.findByText('On purchase')

      expect(screen.getByText('Prepaid credits')).toBeInTheDocument()
      expect(screen.getByText('prepaid_credits')).toBeInTheDocument()
      expect(screen.getByText('3')).toBeInTheDocument()
    })

    it('THEN formats the top-up limits in the wallet currency', async () => {
      renderSection({ wallet: { topUpMinAmountCents: '1000', topUpMaxAmountCents: '150000' } })

      expect(await screen.findByText('$10.00')).toBeInTheDocument()
      expect(screen.getByText('$1,500.00')).toBeInTheDocument()
    })
  })

  describe('GIVEN a wallet without a name nor top-up limits', () => {
    it('THEN renders a dash for each missing value', async () => {
      renderSection({
        wallet: { name: null, topUpMinAmountCents: null, topUpMaxAmountCents: null },
      })

      expect(await screen.findAllByText('-')).toHaveLength(3)
    })
  })

  describe('GIVEN a tax application', () => {
    it.each([
      [WalletTaxApplicationEnum.TaxOnPurchase, 'On purchase'],
      [WalletTaxApplicationEnum.TaxOnConsumption, 'On consumption'],
    ])('WHEN it is %s THEN renders its label', async (taxApplication, label) => {
      renderSection({ wallet: { taxApplication } })

      expect(await screen.findByText(label)).toBeInTheDocument()
    })
  })

  describe('GIVEN the taxes', () => {
    it('WHEN the wallet has none THEN renders no tax chip', async () => {
      renderSection({ wallet: { taxes: [] } })

      await screen.findByTestId(WALLET_OVERVIEW_SECTION_TEST_ID)

      expect(screen.queryByTestId(WALLET_OVERVIEW_TAX_CHIP_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the wallet has some THEN renders one chip per tax with its rate', async () => {
      renderSection({
        wallet: {
          taxes: [
            { __typename: 'Tax', id: 'tax-1', code: 'vat', name: 'VAT', rate: 20 },
            { __typename: 'Tax', id: 'tax-2', code: 'gst', name: 'GST', rate: 5 },
          ],
        },
      })

      const chips = await screen.findAllByTestId(WALLET_OVERVIEW_TAX_CHIP_TEST_ID)

      expect(chips.map((chip) => chip.textContent)).toEqual(['VAT (20%)', 'GST (5%)'])
    })
  })

  describe('GIVEN the scope', () => {
    it('WHEN the wallet has none THEN renders no scope chip', async () => {
      renderSection({ wallet: { scope: [] } })

      await screen.findByTestId(WALLET_OVERVIEW_SECTION_TEST_ID)

      expect(screen.queryByTestId(WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN it lists fee types THEN renders one chip per fee type', async () => {
      renderSection({
        wallet: {
          scope: [
            {
              type: WalletScopeTypeEnum.Contract,
              feeTypes: [WalletScopeFeeTypeEnum.Metered, WalletScopeFeeTypeEnum.Fixed],
            },
          ],
        },
      })

      await screen.findAllByTestId(WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID)

      expect(getScopeChipLabels()).toEqual(['All metered fees', 'All fixed fees'])
    })

    it('WHEN it targets a product on the plan THEN resolves the code to the product name', async () => {
      renderSection({
        wallet: {
          scope: [
            {
              type: WalletScopeTypeEnum.Contract,
              productCode: 'storage',
              withProductFilters: false,
            },
          ],
        },
      })

      await screen.findAllByTestId(WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID)

      expect(getScopeChipLabels()).toEqual(['Product: Storage'])
    })

    it('WHEN it targets a product missing from the plan THEN falls back to the code', async () => {
      renderSection({
        wallet: {
          scope: [
            { type: WalletScopeTypeEnum.Contract, productCode: 'gone', withProductFilters: false },
          ],
        },
      })

      await screen.findAllByTestId(WALLET_OVERVIEW_SCOPE_CHIP_TEST_ID)

      expect(getScopeChipLabels()).toEqual(['Product: gone'])
    })
  })

  describe('GIVEN the edit action', () => {
    it('WHEN no onEdit is given THEN hides the edit button', async () => {
      renderSection()

      await screen.findByTestId(WALLET_OVERVIEW_SECTION_TEST_ID)

      expect(screen.queryByTestId(WALLET_OVERVIEW_EDIT_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN onEdit is given and the button is clicked THEN calls it', async () => {
      const user = userEvent.setup()
      const onEdit = jest.fn()

      renderSection({ onEdit })

      await user.click(await screen.findByTestId(WALLET_OVERVIEW_EDIT_TEST_ID))

      expect(onEdit).toHaveBeenCalledTimes(1)
    })
  })
})
