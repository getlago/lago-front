import { screen } from '@testing-library/react'

import { MappingTypeEnum } from '~/generated/graphql'
import { STRIPE_MAPPING_PROVIDER } from '~/pages/settings/integrations/common/const'
import { IntegrationItemsTableProps } from '~/pages/settings/integrations/IntegrationItem/types'
import { render } from '~/test-utils'

import StripeIntegrationItemsListDefault from '../StripeIntegrationItemsListDefault'

const ERROR_TITLE = 'text_624451f920b6a500aab3761a'

const prepaidCreditMapping = {
  id: 'mapping-1',
  mappingType: MappingTypeEnum.PrepaidCredit,
  externalId: 'prod_credits',
  externalAccountCode: 'txcd_10000000',
  externalName: 'Lago credits',
  billingEntityId: null,
}

let capturedTableProps: IntegrationItemsTableProps | undefined

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/pages/settings/integrations/IntegrationItem', () => ({
  IntegrationItemsTable: (props: IntegrationItemsTableProps) => {
    capturedTableProps = props

    return null
  },
}))

describe('StripeIntegrationItemsListDefault', () => {
  beforeEach(() => {
    capturedTableProps = undefined
  })

  describe('GIVEN the mappings are loaded', () => {
    beforeEach(() => {
      render(
        <StripeIntegrationItemsListDefault
          defaultItems={[prepaidCreditMapping]}
          hasError={false}
          integrationId="invoicing-id"
          isLoading={false}
        />,
      )
    })

    it('THEN lists the prepaid credits and nothing else', () => {
      expect(capturedTableProps?.items).toEqual([
        {
          id: 'prepaid-credit',
          icon: 'coupon',
          label: 'text_637ccf8133d2c9a7d11ce6e1',
          description: 'text_6630e3210c13c500cd398eb0',
          mappingType: MappingTypeEnum.PrepaidCredit,
          integrationMappings: [prepaidCreditMapping],
        },
      ])
    })

    it('THEN shows one mapping for the whole organization, as Stripe mappings', () => {
      expect(capturedTableProps).toMatchObject({
        integrationId: 'invoicing-id',
        provider: STRIPE_MAPPING_PROVIDER,
        isLoading: false,
        displayBillingEntities: false,
      })
    })

    it('THEN gives the rows nothing to open', () => {
      expect(capturedTableProps?.openIntegrationMapItemDrawer).toBeUndefined()
      expect(capturedTableProps?.openCurrenciesMappingDrawer).toBeUndefined()
    })
  })

  describe('GIVEN the mappings are loading', () => {
    it('THEN shows the table in its loading state, even after an earlier error', () => {
      render(
        <StripeIntegrationItemsListDefault
          defaultItems={undefined}
          hasError
          integrationId="invoicing-id"
          isLoading
        />,
      )

      expect(capturedTableProps?.isLoading).toBe(true)
      expect(screen.queryByText(ERROR_TITLE)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the mappings could not be read', () => {
    it('THEN shows the error instead of the table', () => {
      render(
        <StripeIntegrationItemsListDefault
          defaultItems={undefined}
          hasError
          integrationId="invoicing-id"
          isLoading={false}
        />,
      )

      expect(screen.getByText(ERROR_TITLE)).toBeInTheDocument()
      expect(capturedTableProps).toBeUndefined()
    })
  })
})
