import { screen } from '@testing-library/react'

import { MappingTypeEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import StripeIntegrationItemsList from '../StripeIntegrationItemsList'

const PREPAID_CREDITS = 'text_637ccf8133d2c9a7d11ce6e1'
const DEFAULT_MAPPING_COLUMN = 'text_6630e3210c13c500cd398e97'
const UNDEFINED_STATUS = 'text_6630e3210c13c500cd398e9a'
const ERROR_TITLE = 'text_624451f920b6a500aab3761a'
const FIRST_ROW_TEST_ID = 'table-row-0'

const prepaidCreditMapping = {
  __typename: 'CollectionMapping',
  id: 'mapping-1',
  mappingType: MappingTypeEnum.PrepaidCredit,
  externalId: 'prod_credits',
  externalAccountCode: 'txcd_10000000',
  externalName: 'Lago credits',
  billingEntityId: null,
}

const mockCollectionMappingsQuery = jest.fn()

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetStripeIntegrationCollectionMappingsQuery: (...args: unknown[]) =>
    mockCollectionMappingsQuery(...args),
  useGetBillingEntitiesQuery: () => ({
    data: {
      billingEntities: { collection: [{ id: 'entity-1', name: 'Hooli France', code: 'fr' }] },
    },
    loading: false,
  }),
}))

const buildResult = (collection: Array<Record<string, unknown>>) => ({
  data: {
    integrationCollectionMappings: { __typename: 'CollectionMappingCollection', collection },
  },
  loading: false,
  error: undefined,
})

describe('StripeIntegrationItemsList', () => {
  describe('GIVEN prepaid credits are mapped to a Stripe product', () => {
    beforeEach(() => {
      mockCollectionMappingsQuery.mockReturnValue(buildResult([prepaidCreditMapping]))

      render(<StripeIntegrationItemsList integrationId="invoicing-id" />)
    })

    it('THEN reads the mappings of the invoicing integration', () => {
      expect(mockCollectionMappingsQuery).toHaveBeenCalledWith({
        variables: { integrationId: 'invoicing-id' },
      })
    })

    it('THEN shows the product on the prepaid credits row', () => {
      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(PREPAID_CREDITS)
      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent('Lago credits (prod_credits)')
      expect(screen.queryByText(UNDEFINED_STATUS)).not.toBeInTheDocument()
    })

    it('THEN shows the default mapping only, without a column per billing entity', () => {
      expect(screen.getByText(DEFAULT_MAPPING_COLUMN)).toBeInTheDocument()
      expect(screen.queryByText('Hooli France')).not.toBeInTheDocument()
    })

    it('THEN leaves the row without an action', () => {
      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).not.toHaveAttribute('tabindex')
    })
  })

  describe('GIVEN prepaid credits are not mapped', () => {
    it.each([
      ['no mapping at all', []],
      [
        'only a mapping of another billing entity',
        [{ ...prepaidCreditMapping, billingEntityId: 'entity-1' }],
      ],
      [
        'only a mapping of another type',
        [{ ...prepaidCreditMapping, mappingType: MappingTypeEnum.Coupon }],
      ],
    ])('WHEN the integration has %s THEN shows the row as undefined', (_, collection) => {
      mockCollectionMappingsQuery.mockReturnValue(buildResult(collection))

      render(<StripeIntegrationItemsList integrationId="invoicing-id" />)

      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(PREPAID_CREDITS)
      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent(UNDEFINED_STATUS)
      expect(screen.queryByText(/Lago credits/)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the mappings are loading', () => {
    it('THEN shows neither a product nor the undefined status yet', () => {
      mockCollectionMappingsQuery.mockReturnValue({ data: undefined, loading: true })

      render(<StripeIntegrationItemsList integrationId="invoicing-id" />)

      expect(screen.queryByText(UNDEFINED_STATUS)).not.toBeInTheDocument()
      expect(screen.queryByText(ERROR_TITLE)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the mappings are read again with the cached ones on screen', () => {
    it('THEN keeps showing the product', () => {
      mockCollectionMappingsQuery.mockReturnValue({
        ...buildResult([prepaidCreditMapping]),
        loading: true,
      })

      render(<StripeIntegrationItemsList integrationId="invoicing-id" />)

      expect(screen.getByTestId(FIRST_ROW_TEST_ID)).toHaveTextContent('Lago credits (prod_credits)')
    })
  })

  describe('GIVEN the mappings could not be read', () => {
    it('THEN shows the error and no row', () => {
      mockCollectionMappingsQuery.mockReturnValue({
        data: undefined,
        loading: false,
        error: new Error('Network error'),
      })

      render(<StripeIntegrationItemsList integrationId="invoicing-id" />)

      expect(screen.getByText(ERROR_TITLE)).toBeInTheDocument()
      expect(screen.queryByText(PREPAID_CREDITS)).not.toBeInTheDocument()
    })
  })
})
