import { render, screen, within } from '@testing-library/react'

import { AllTheProviders } from '~/test-utils'

import { FeatureDetailsOverviewV2 } from '../FeatureDetailsOverviewV2'
import { FEATURE_OVERVIEW_NAV_TEST_ID } from '../FeatureOverviewNav'

const FEATURE_OVERVIEW_SECTION_TEST_ID = 'feature-overview-section-mock'

jest.mock('../FeatureOverviewSectionV2', () => ({
  FeatureOverviewSectionV2: () => <div data-test="feature-overview-section-mock" />,
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useParams: () => ({ featureId: 'feat-1' }),
}))

describe('FeatureDetailsOverviewV2', () => {
  it('GIVEN a feature id THEN renders the nav for that feature next to the overview section', () => {
    render(<FeatureDetailsOverviewV2 />, { wrapper: AllTheProviders })

    const nav = screen.getByTestId(FEATURE_OVERVIEW_NAV_TEST_ID)

    expect(within(nav).getByRole('link').getAttribute('href')).toMatch(
      /\/feature\/feat-1\/overview$/,
    )
    expect(screen.getByTestId(FEATURE_OVERVIEW_SECTION_TEST_ID)).toBeInTheDocument()
  })
})
