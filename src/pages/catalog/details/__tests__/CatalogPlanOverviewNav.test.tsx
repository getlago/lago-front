import { render, screen, within } from '@testing-library/react'

import { CatalogPlanOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { AllTheProviders } from '~/test-utils'

import {
  CATALOG_PLAN_OVERVIEW_NAV_TEST_ID,
  CatalogPlanOverviewNav,
} from '../CatalogPlanOverviewNav'

type Props = {
  activeSection?: CatalogPlanOverviewSectionsEnum
  metadataCount?: number
  rateCardsCount?: number
  loading?: boolean
}

const renderNav = ({
  activeSection = CatalogPlanOverviewSectionsEnum.planOverview,
  metadataCount = 0,
  rateCardsCount = 0,
  loading = false,
}: Props = {}): void => {
  render(
    <CatalogPlanOverviewNav
      catalogPlanId="plan-1"
      activeSection={activeSection}
      metadataCount={metadataCount}
      rateCardsCount={rateCardsCount}
      loading={loading}
    />,
    { wrapper: AllTheProviders },
  )
}

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const PLAN_OVERVIEW_LABEL = 'text_1789030049529z30uq3e7z48'
const METADATA_LABEL = 'text_63fcc3218d35b9377840f59b'
const RATE_CARDS_LABEL = 'text_1783104239825nxqno33u945'

describe('CatalogPlanOverviewNav', () => {
  it('GIVEN the nav THEN lists plan overview, metadata and rate cards in that order', () => {
    renderNav()

    const labels = screen.getAllByRole('link').map((link) => link.textContent)

    expect(labels).toEqual([
      expect.stringContaining(PLAN_OVERVIEW_LABEL),
      expect.stringContaining(METADATA_LABEL),
      expect.stringContaining(RATE_CARDS_LABEL),
    ])
  })

  it('GIVEN a metadata count THEN renders it beside the metadata item', () => {
    renderNav({ metadataCount: 7, rateCardsCount: 4 })

    const metadataLink = screen.getByRole('link', { name: new RegExp(METADATA_LABEL) })

    expect(within(metadataLink).getByText('7')).toBeInTheDocument()
  })

  it('GIVEN no metadata THEN renders a zero count', () => {
    renderNav({ metadataCount: 0, rateCardsCount: 4 })

    const metadataLink = screen.getByRole('link', { name: new RegExp(METADATA_LABEL) })

    expect(within(metadataLink).getByText('0')).toBeInTheDocument()
  })

  it('GIVEN the metadata section THEN links it to the section path', () => {
    renderNav()

    expect(screen.getByRole('link', { name: new RegExp(METADATA_LABEL) })).toHaveAttribute(
      'href',
      '/plan-pricing/plan-1/overview/metadata',
    )
  })

  it('GIVEN a rate card count THEN renders it beside the rate cards item', () => {
    renderNav({ rateCardsCount: 4 })

    expect(screen.getByText('4')).toBeInTheDocument()
  })

  it('GIVEN the plan overview section THEN links it to the bare overview path', () => {
    renderNav()

    expect(screen.getByRole('link', { name: new RegExp(PLAN_OVERVIEW_LABEL) })).toHaveAttribute(
      'href',
      '/plan-pricing/plan-1/overview',
    )
  })

  it('GIVEN the rate cards section THEN links it to the section path', () => {
    renderNav()

    expect(screen.getByRole('link', { name: new RegExp(RATE_CARDS_LABEL) })).toHaveAttribute(
      'href',
      '/plan-pricing/plan-1/overview/rate-cards',
    )
  })

  it('GIVEN an active section THEN marks only that link current', () => {
    renderNav({ activeSection: CatalogPlanOverviewSectionsEnum.rateCards })

    expect(screen.getByRole('link', { name: new RegExp(RATE_CARDS_LABEL) })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: new RegExp(PLAN_OVERVIEW_LABEL) })).not.toHaveAttribute(
      'aria-current',
    )
  })

  it('GIVEN loading THEN hides the count rather than showing a stale zero', () => {
    renderNav({ rateCardsCount: undefined, loading: true })

    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('GIVEN loading THEN skeletons only the item that declares a count', () => {
    renderNav({ rateCardsCount: undefined, loading: true })

    const nav = within(screen.getByTestId(CATALOG_PLAN_OVERVIEW_NAV_TEST_ID))
    const planOverviewLink = nav.getByRole('link', { name: new RegExp(PLAN_OVERVIEW_LABEL) })
    const rateCardsLink = nav.getByRole('link', { name: new RegExp(RATE_CARDS_LABEL) })

    expect(planOverviewLink.querySelector('.animate-pulse')).not.toBeInTheDocument()
    expect(rateCardsLink.querySelector('.animate-pulse')).toBeInTheDocument()
  })
})
