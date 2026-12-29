import { render, screen, within } from '@testing-library/react'

import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { AllTheProviders } from '~/test-utils'

import { WALLET_OVERVIEW_NAV_TEST_ID, WalletOverviewNav } from '../WalletOverviewNav'

const OVERVIEW_HREF = '/wallet/wallet-overview'
const METADATA_HREF = '/wallet/metadata'

const getSectionPath = (section: WalletOverviewSectionsEnum): string => `/wallet/${section}`

const renderNav = ({
  activeSection = WalletOverviewSectionsEnum.walletOverview,
  metadataCount = 0,
}: {
  activeSection?: WalletOverviewSectionsEnum
  metadataCount?: number
} = {}): void => {
  render(
    <WalletOverviewNav
      activeSection={activeSection}
      metadataCount={metadataCount}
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
    it('THEN lists the wallet overview then the metadata item, linked through getSectionPath', () => {
      renderNav()

      const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))

      expect(hrefs).toEqual([OVERVIEW_HREF, METADATA_HREF])
    })

    it.each([0, 7])('WHEN the metadata count is %s THEN renders it beside the item', (count) => {
      renderNav({ metadataCount: count })

      expect(within(getLinkByHref(METADATA_HREF)).getByText(String(count))).toBeInTheDocument()
      expect(within(getLinkByHref(OVERVIEW_HREF)).queryByText(String(count))).toBeNull()
    })
  })

  describe('GIVEN an active section', () => {
    it.each([
      [WalletOverviewSectionsEnum.walletOverview, OVERVIEW_HREF, METADATA_HREF],
      [WalletOverviewSectionsEnum.metadata, METADATA_HREF, OVERVIEW_HREF],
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
