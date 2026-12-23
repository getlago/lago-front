import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'

import { CatalogPlanOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { CurrencyEnum } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { CatalogPlanDetailsOverview } from '../CatalogPlanDetailsOverview'
import type { CatalogPlanMetadataSection } from '../CatalogPlanMetadataSection'
import type { CatalogPlanOverviewNav } from '../CatalogPlanOverviewNav'
import type { CatalogPlanOverviewSection } from '../CatalogPlanOverviewSection'

const mockParams = { catalogPlanId: 'plan-1', section: undefined as string | undefined }
const mockNavigate = jest.fn()
const mockOpenAppliedRateCardDrawer = jest.fn()
const mockHasPermissions = jest.fn()

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => mockParams,
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/components/appliedRateCards/drawers/appliedRateCard/useAppliedRateCardDrawer', () => ({
  useAppliedRateCardDrawer: () => ({ openDrawer: mockOpenAppliedRateCardDrawer }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

// Captures the prop passed down instead of rendering the real section, so the
// test can trigger it directly rather than reaching through its own markup.
jest.mock('../CatalogPlanOverviewSection', () => ({
  CatalogPlanOverviewSection: ({
    onAssignRateCard,
  }: ComponentProps<typeof CatalogPlanOverviewSection>) => (
    <div data-test="plan-overview-section">
      {onAssignRateCard && (
        <button data-test="assign-rate-card" onClick={onAssignRateCard}>
          assign
        </button>
      )}
    </div>
  ),
}))

// The section makes a real GraphQL query; its own data/empty/error behavior is
// covered by CatalogPlanRateCardsSection.test.tsx, this file only cares which
// section renders.
jest.mock('../CatalogPlanRateCardsSection', () => ({
  CatalogPlanRateCardsSection: () => <div data-test="rate-cards-section" />,
}))

jest.mock('../CatalogPlanMetadataSection', () => ({
  CatalogPlanMetadataSection: ({
    catalogPlanId,
    metadata,
    hasError,
  }: ComponentProps<typeof CatalogPlanMetadataSection>) => (
    <div
      data-test="metadata-section"
      data-plan-id={catalogPlanId}
      data-count={metadata?.length}
      data-loaded={String(metadata !== undefined)}
      data-has-error={String(hasError)}
    />
  ),
}))

jest.mock('../CatalogPlanOverviewNav', () => ({
  CatalogPlanOverviewNav: ({
    activeSection,
    metadataCount,
    rateCardsCount,
    loading,
  }: ComponentProps<typeof CatalogPlanOverviewNav>) => (
    <div
      data-test="nav"
      data-active={activeSection}
      data-metadata-count={metadataCount}
      data-rate-cards-count={rateCardsCount}
      data-loading={String(loading)}
    />
  ),
}))

type OverviewOverrides = {
  currency?: CurrencyEnum | null
  isRateCardsLocked?: boolean
}

const renderOverview = ({
  currency = CurrencyEnum.Usd,
  isRateCardsLocked = false,
}: OverviewOverrides = {}): void => {
  render(
    <CatalogPlanDetailsOverview
      // `null` (not a plain optional default) models "no currency yet" explicitly.
      currency={currency ?? undefined}
      isRateCardsLocked={isRateCardsLocked}
      rateCardsCount={0}
    />,
    {
      wrapper: AllTheProviders,
    },
  )
}

describe('CatalogPlanDetailsOverview', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
  })

  it('GIVEN no section param THEN renders the plan overview section', () => {
    mockParams.section = undefined
    renderOverview()

    expect(screen.getByTestId('plan-overview-section')).toBeInTheDocument()
    expect(screen.getByTestId('nav')).toHaveAttribute('data-active', 'plan-overview')
  })

  it('GIVEN the plan-overview section THEN renders the plan overview section', () => {
    mockParams.section = CatalogPlanOverviewSectionsEnum.planOverview
    renderOverview()

    expect(screen.getByTestId('plan-overview-section')).toBeInTheDocument()
  })

  it('GIVEN the rate-cards section THEN renders the rate cards section instead', () => {
    mockParams.section = CatalogPlanOverviewSectionsEnum.rateCards
    renderOverview()

    expect(screen.queryByTestId('plan-overview-section')).not.toBeInTheDocument()
    expect(screen.getByTestId('rate-cards-section')).toBeInTheDocument()
    expect(screen.getByTestId('nav')).toHaveAttribute('data-active', 'rate-cards')
  })

  it('GIVEN the metadata section THEN renders it with the plan metadata and its count in the nav', () => {
    mockParams.section = CatalogPlanOverviewSectionsEnum.metadata
    render(
      <CatalogPlanDetailsOverview
        currency={CurrencyEnum.Usd}
        isRateCardsLocked={false}
        metadata={[
          { key: 'region', value: 'eu' },
          { key: 'tier', value: 'gold' },
        ]}
      />,
      { wrapper: AllTheProviders },
    )

    expect(screen.queryByTestId('plan-overview-section')).not.toBeInTheDocument()
    expect(screen.getByTestId('metadata-section')).toHaveAttribute('data-plan-id', 'plan-1')
    expect(screen.getByTestId('metadata-section')).toHaveAttribute('data-count', '2')
    expect(screen.getByTestId('nav')).toHaveAttribute('data-active', 'metadata')
    expect(screen.getByTestId('nav')).toHaveAttribute('data-metadata-count', '2')
  })

  it('GIVEN an empty metadata list THEN the section gets an empty list and the nav shows 0', () => {
    mockParams.section = CatalogPlanOverviewSectionsEnum.metadata
    render(
      <CatalogPlanDetailsOverview
        currency={CurrencyEnum.Usd}
        isRateCardsLocked={false}
        metadata={[]}
      />,
      { wrapper: AllTheProviders },
    )

    expect(screen.getByTestId('metadata-section')).toHaveAttribute('data-count', '0')
    expect(screen.getByTestId('metadata-section')).toHaveAttribute('data-loaded', 'true')
    expect(screen.getByTestId('nav')).toHaveAttribute('data-metadata-count', '0')
  })

  it('GIVEN the plan is not loaded THEN does not turn the missing metadata into an empty list', () => {
    mockParams.section = CatalogPlanOverviewSectionsEnum.metadata
    render(
      <CatalogPlanDetailsOverview
        currency={undefined}
        isRateCardsLocked={false}
        loading
        hasError
      />,
      { wrapper: AllTheProviders },
    )

    const section = screen.getByTestId('metadata-section')

    expect(section).toHaveAttribute('data-loaded', 'false')
    expect(section).toHaveAttribute('data-has-error', 'true')
    expect(screen.getByTestId('nav')).not.toHaveAttribute('data-metadata-count')
  })

  it.each([
    ['an unknown section', 'not-a-section'],
    ['the wallets section, not rendered yet', 'wallets'],
  ])('GIVEN %s THEN falls back to the plan overview section', (_, section) => {
    mockParams.section = section
    renderOverview()

    expect(screen.getByTestId('plan-overview-section')).toBeInTheDocument()
    expect(screen.getByTestId('nav')).toHaveAttribute('data-active', 'plan-overview')
  })

  it('GIVEN rateCardsCount and loading THEN forwards both to the nav', () => {
    mockParams.section = undefined
    render(
      <CatalogPlanDetailsOverview
        currency={CurrencyEnum.Usd}
        isRateCardsLocked={false}
        rateCardsCount={4}
        loading
      />,
      {
        wrapper: AllTheProviders,
      },
    )

    expect(screen.getByTestId('nav')).toHaveAttribute('data-rate-cards-count', '4')
    expect(screen.getByTestId('nav')).toHaveAttribute('data-loading', 'true')
  })

  it('GIVEN permission, unlocked plan and a currency THEN a click on assign rate card navigates and opens the drawer', async () => {
    mockParams.section = undefined
    renderOverview()

    await userEvent.click(screen.getByTestId('assign-rate-card'))

    expect(mockNavigate).toHaveBeenCalledWith('/plan-pricing/plan-1/overview/rate-cards')
    expect(mockOpenAppliedRateCardDrawer).toHaveBeenCalledWith({
      context: 'plan',
      planId: 'plan-1',
      currency: CurrencyEnum.Usd,
    })
  })

  it('GIVEN no update permission THEN does not offer the assign rate card callback', () => {
    mockHasPermissions.mockReturnValue(false)
    mockParams.section = undefined
    renderOverview()

    expect(screen.queryByTestId('assign-rate-card')).not.toBeInTheDocument()
  })

  it('GIVEN the plan locked (attached to contracts) THEN does not offer the assign rate card callback', () => {
    mockParams.section = undefined
    renderOverview({ isRateCardsLocked: true })

    expect(screen.queryByTestId('assign-rate-card')).not.toBeInTheDocument()
  })

  it('GIVEN no currency yet THEN does not offer the assign rate card callback', () => {
    mockParams.section = undefined
    renderOverview({ currency: null })

    expect(screen.queryByTestId('assign-rate-card')).not.toBeInTheDocument()
  })
})
