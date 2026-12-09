import { render, screen, within } from '@testing-library/react'

import { FeatureOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { AllTheProviders } from '~/test-utils'

import { FEATURE_OVERVIEW_NAV_TEST_ID, FeatureOverviewNav } from '../FeatureOverviewNav'

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const renderNav = (): void => {
  render(
    <FeatureOverviewNav
      featureId="feat-1"
      activeSection={FeatureOverviewSectionsEnum.featureOverview}
    />,
    { wrapper: AllTheProviders },
  )
}

describe('FeatureOverviewNav', () => {
  it('GIVEN the nav THEN lists the feature overview entry linking to the overview tab', () => {
    renderNav()

    const nav = screen.getByTestId(FEATURE_OVERVIEW_NAV_TEST_ID)
    const link = within(nav).getByRole('link')

    expect(link).toHaveTextContent('text_1796839469591y16w5lqkbso')
    expect(link.getAttribute('href')).toMatch(/\/feature\/feat-1\/overview$/)
  })
})
