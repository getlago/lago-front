import { render, screen, within } from '@testing-library/react'

import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { AllTheProviders } from '~/test-utils'

import { WalletOwner } from '../types'
import { WALLET_OVERVIEW_NAV_TEST_ID, WalletOverviewNav } from '../WalletOverviewNav'

const OVERVIEW_HREF = '/wallet/wallet-overview'
const TRANSACTIONS_HREF = '/wallet/wallet-transactions'
const METADATA_HREF = '/wallet/metadata'
const ALLOCATION_HREF = '/wallet/credit-allocation'
const ALERTS_HREF = '/wallet/wallet-alerts'

const getSectionPath = (section: WalletOverviewSectionsEnum): string => `/wallet/${section}`

const renderNav = ({
  owner = 'contract',
  activeSection = WalletOverviewSectionsEnum.walletOverview,
  metadataCount = 0,
  creditAllocationsCount,
  walletAlertsCount,
}: {
  owner?: WalletOwner
  activeSection?: WalletOverviewSectionsEnum
  metadataCount?: number
  creditAllocationsCount?: number
  walletAlertsCount?: number
} = {}): void => {
  render(
    <WalletOverviewNav
      owner={owner}
      activeSection={activeSection}
      metadataCount={metadataCount}
      creditAllocationsCount={creditAllocationsCount}
      walletAlertsCount={walletAlertsCount}
      getSectionPath={getSectionPath}
    />,
    { wrapper: AllTheProviders },
  )
}

const getLinkByHref = (href: string): HTMLElement => {
  const link = within(screen.getByTestId(WALLET_OVERVIEW_NAV_TEST_ID))
    .getAllByRole('link')
    .find((candidate) => candidate.getAttribute('href') === href)

  if (!link) throw new Error(`No link with href ${href}`)

  return link
}

describe('WalletOverviewNav', () => {
  describe('GIVEN the nav renders', () => {
    it.each([
      ['plan' as const, [OVERVIEW_HREF, METADATA_HREF, ALLOCATION_HREF, ALERTS_HREF]],
      [
        'contract' as const,
        [OVERVIEW_HREF, TRANSACTIONS_HREF, METADATA_HREF, ALLOCATION_HREF, ALERTS_HREF],
      ],
    ])('WHEN the owner is a %s THEN lists its sections in order', (owner, expectedHrefs) => {
      renderNav({ owner })

      const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))

      expect(hrefs).toEqual(expectedHrefs)
    })

    it.each([0, 7])('WHEN the metadata count is %s THEN renders it beside the item', (count) => {
      renderNav({ metadataCount: count })

      expect(within(getLinkByHref(METADATA_HREF)).getByText(String(count))).toBeInTheDocument()
      expect(within(getLinkByHref(OVERVIEW_HREF)).queryByText(String(count))).toBeNull()
    })
  })

  describe('GIVEN the credit allocations count', () => {
    it('THEN renders it beside its item only', () => {
      renderNav({ creditAllocationsCount: 4 })

      expect(within(getLinkByHref(ALLOCATION_HREF)).getByText('4')).toBeInTheDocument()
      expect(within(getLinkByHref(METADATA_HREF)).queryByText('4')).toBeNull()
    })
  })

  describe('GIVEN the wallet alerts count', () => {
    it('THEN renders it beside its item only', () => {
      renderNav({ walletAlertsCount: 2 })

      expect(within(getLinkByHref(ALERTS_HREF)).getByText('2')).toBeInTheDocument()
      expect(within(getLinkByHref(ALLOCATION_HREF)).queryByText('2')).toBeNull()
    })
  })

  describe('GIVEN an active section', () => {
    it.each([
      [WalletOverviewSectionsEnum.walletOverview, OVERVIEW_HREF, METADATA_HREF],
      [WalletOverviewSectionsEnum.walletTransactions, TRANSACTIONS_HREF, OVERVIEW_HREF],
      [WalletOverviewSectionsEnum.metadata, METADATA_HREF, OVERVIEW_HREF],
      [WalletOverviewSectionsEnum.creditAllocation, ALLOCATION_HREF, OVERVIEW_HREF],
      [WalletOverviewSectionsEnum.walletAlerts, ALERTS_HREF, OVERVIEW_HREF],
    ])(
      'WHEN it is %s THEN marks only that link current',
      (activeSection, activeHref, otherHref) => {
        renderNav({ activeSection })

        expect(getLinkByHref(activeHref)).toHaveAttribute('aria-current', 'page')
        expect(getLinkByHref(otherHref)).not.toHaveAttribute('aria-current')
      },
    )
  })
})
