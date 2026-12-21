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

const PLAN_OVERVIEW_HREF = '/plan-pricing/plan-1/overview'
const METADATA_HREF = '/plan-pricing/plan-1/overview/metadata'
const RATE_CARDS_HREF = '/plan-pricing/plan-1/overview/rate-cards'

const getLinkByHref = (
  href: string,
  scope: Pick<typeof screen, 'getAllByRole'> = screen,
): HTMLElement => {
  const link = scope
    .getAllByRole('link')
    .find((candidate) => candidate.getAttribute('href') === href)

  if (!link) throw new Error(`No link with href ${href}`)

  return link
}

describe('CatalogPlanOverviewNav', () => {
  it('GIVEN the nav THEN lists plan overview, metadata and rate cards in that order', () => {
    renderNav()

    const hrefs = screen.getAllByRole('link').map((link) => link.getAttribute('href'))

    expect(hrefs).toEqual([PLAN_OVERVIEW_HREF, METADATA_HREF, RATE_CARDS_HREF])
  })

  it('GIVEN a metadata count THEN renders it beside the metadata item', () => {
    renderNav({ metadataCount: 7, rateCardsCount: 4 })

    const metadataLink = getLinkByHref(METADATA_HREF)

    expect(within(metadataLink).getByText('7')).toBeInTheDocument()
  })

  it('GIVEN no metadata THEN renders a zero count', () => {
    renderNav({ metadataCount: 0, rateCardsCount: 4 })

    const metadataLink = getLinkByHref(METADATA_HREF)

    expect(within(metadataLink).getByText('0')).toBeInTheDocument()
  })

  it('GIVEN the metadata section THEN links it to the section path', () => {
    renderNav()

    expect(getLinkByHref(METADATA_HREF)).toHaveAttribute(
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

    expect(getLinkByHref(PLAN_OVERVIEW_HREF)).toHaveAttribute(
      'href',
      '/plan-pricing/plan-1/overview',
    )
  })

  it('GIVEN the rate cards section THEN links it to the section path', () => {
    renderNav()

    expect(getLinkByHref(RATE_CARDS_HREF)).toHaveAttribute(
      'href',
      '/plan-pricing/plan-1/overview/rate-cards',
    )
  })

  it('GIVEN an active section THEN marks only that link current', () => {
    renderNav({ activeSection: CatalogPlanOverviewSectionsEnum.rateCards })

    expect(getLinkByHref(RATE_CARDS_HREF)).toHaveAttribute('aria-current', 'page')
    expect(getLinkByHref(PLAN_OVERVIEW_HREF)).not.toHaveAttribute('aria-current')
  })

  it('GIVEN loading THEN hides the count rather than showing a stale zero', () => {
    renderNav({ rateCardsCount: undefined, loading: true })

    expect(screen.queryByText('0')).not.toBeInTheDocument()
  })

  it('GIVEN loading THEN skeletons only the item that declares a count', () => {
    renderNav({ rateCardsCount: undefined, loading: true })

    const nav = within(screen.getByTestId(CATALOG_PLAN_OVERVIEW_NAV_TEST_ID))
    const planOverviewLink = getLinkByHref(PLAN_OVERVIEW_HREF, nav)
    const rateCardsLink = getLinkByHref(RATE_CARDS_HREF, nav)

    expect(planOverviewLink.querySelector('.animate-pulse')).not.toBeInTheDocument()
    expect(rateCardsLink.querySelector('.animate-pulse')).toBeInTheDocument()
  })
})
