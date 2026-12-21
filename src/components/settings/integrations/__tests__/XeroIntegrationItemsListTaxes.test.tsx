import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import {
  GENERIC_PLACEHOLDER_BUTTON_TEST_ID,
  GENERIC_PLACEHOLDER_TEST_ID,
} from '~/components/designSystem/GenericPlaceholder'
import { CREATE_TAX_ROUTE } from '~/core/router'
import { GetTaxesForXeroItemsListQuery, MappableTypeEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import XeroIntegrationItemsListTaxes from '../XeroIntegrationItemsListTaxes'

const mockNavigate = jest.fn()

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetBillingEntitiesQuery: () => ({
    data: { billingEntities: { collection: [] } },
    loading: false,
    error: undefined,
  }),
}))

const buildData = (
  collection: GetTaxesForXeroItemsListQuery['taxes']['collection'],
): GetTaxesForXeroItemsListQuery => ({
  taxes: {
    metadata: { currentPage: 1, totalPages: 1, totalCount: collection.length },
    collection,
  },
})

const renderList = (props: Partial<ComponentProps<typeof XeroIntegrationItemsListTaxes>> = {}) =>
  render(
    <XeroIntegrationItemsListTaxes
      data={buildData([])}
      fetchMoreTaxes={jest.fn()}
      hasError={false}
      integrationId="integration-1"
      isLoading={false}
      openIntegrationMapItemDrawer={jest.fn()}
      searchTerm={undefined}
      {...props}
    />,
  )

describe('XeroIntegrationItemsListTaxes', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the organization has taxes', () => {
    it('THEN lists each tax with its mapped Xero tax type', () => {
      renderList({
        data: buildData([
          {
            id: 'tax-1',
            name: 'VAT 20%',
            code: 'vat_20',
            integrationMappings: [
              {
                id: 'mapping-1',
                externalId: 'OUTPUT2',
                externalAccountCode: null,
                externalName: 'OUTPUT2',
                mappableType: MappableTypeEnum.Tax,
                billingEntityId: null,
                mappableId: 'tax-1',
              },
            ],
          },
          { id: 'tax-2', name: 'No VAT', code: 'no_vat', integrationMappings: [] },
        ]),
      })

      expect(screen.getByText('VAT 20%')).toBeInTheDocument()
      expect(screen.getByText('vat_20')).toBeInTheDocument()
      expect(screen.getByText(/OUTPUT2/)).toBeInTheDocument()
      expect(screen.getByText('No VAT')).toBeInTheDocument()
    })
  })

  describe('GIVEN the organization has no tax', () => {
    it('THEN offers to create one', async () => {
      renderList()

      await userEvent.click(screen.getByTestId(GENERIC_PLACEHOLDER_BUTTON_TEST_ID))

      expect(mockNavigate).toHaveBeenCalledWith(CREATE_TAX_ROUTE)
    })
  })

  describe('GIVEN a search without result', () => {
    it('THEN shows the not found message', () => {
      renderList({ searchTerm: 'unknown' })

      expect(screen.getByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_BUTTON_TEST_ID)).not.toBeInTheDocument()
    })
  })
})
