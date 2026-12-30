import { render as rtlRender, screen } from '@testing-library/react'

import { AggregationTypeEnum, CreateBillableMetricInput } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { BillableMetricCodeSnippet } from '../BillableMetricCodeSnippet'

const mockHasFeatureFlag = jest.fn()
let mockOrganization: Record<string, unknown> | undefined = { id: 'org-1' }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: mockOrganization,
    hasFeatureFlag: mockHasFeatureFlag,
  }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const billableMetricFixture: CreateBillableMetricInput = {
  name: 'API calls',
  code: 'api_calls',
  description: 'Counts every API call',
  aggregationType: AggregationTypeEnum.CountAgg,
}

const renderSnippet = () =>
  rtlRender(<BillableMetricCodeSnippet billableMetric={billableMetricFixture} />, {
    wrapper: ({ children }) => <AllTheProviders>{children}</AllTheProviders>,
  })

const getSnippetText = (): string => screen.getByRole('code').textContent || ''

describe('BillableMetricCodeSnippet', () => {
  beforeEach(() => {
    mockOrganization = { id: 'org-1' }
    mockHasFeatureFlag.mockReset()
  })

  describe('GIVEN an organization without the product catalog flag', () => {
    describe('WHEN the snippet renders', () => {
      it('THEN targets the v1 events endpoint with an external subscription id', () => {
        mockHasFeatureFlag.mockReturnValue(false)

        renderSnippet()

        const snippet = getSnippetText()

        expect(snippet).toContain('/api/v1/events')
        expect(snippet).toContain('external_subscription_id')
        expect(snippet).not.toContain('/api/v2/events')
        expect(snippet).not.toContain('external_contract_id')
      })
    })
  })

  describe('GIVEN an organization with the product catalog flag', () => {
    describe('WHEN the snippet renders', () => {
      it('THEN targets the v2 events endpoint with an external contract id', () => {
        mockHasFeatureFlag.mockReturnValue(true)

        renderSnippet()

        const snippet = getSnippetText()

        expect(snippet).toContain('/api/v2/events')
        expect(snippet).toContain('external_contract_id')
        expect(snippet).not.toContain('/api/v1/events')
        expect(snippet).not.toContain('external_subscription_id')
      })
    })
  })

  describe('GIVEN the organization has not loaded yet', () => {
    describe('WHEN the snippet renders', () => {
      // Guards the flash of a v1 snippet on a flagged organization: hasFeatureFlag
      // is false until the organization query resolves.
      it('THEN shows the loading state instead of a snippet', () => {
        mockOrganization = undefined
        mockHasFeatureFlag.mockReturnValue(false)

        renderSnippet()

        expect(screen.queryByRole('code')).not.toBeInTheDocument()
      })
    })
  })
})
