import { MappingTypeEnum } from '~/generated/graphql'
import { IntegrationItemsTableProps } from '~/pages/settings/integrations/IntegrationItem/types'
import { render } from '~/test-utils'

import QuickbooksIntegrationItemsListDefault from '../QuickbooksIntegrationItemsListDefault'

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

describe('QuickbooksIntegrationItemsListDefault', () => {
  beforeEach(() => {
    capturedTableProps = undefined
  })

  describe('GIVEN the default mappings are loaded', () => {
    describe('WHEN the list renders', () => {
      it('THEN lists the refund account right after the payment account', () => {
        render(
          <QuickbooksIntegrationItemsListDefault
            defaultItems={[]}
            hasError={false}
            integrationId="integration-1"
            isLoading={false}
            openIntegrationMapItemDrawer={jest.fn()}
          />,
        )

        const mappingTypes = capturedTableProps?.items.map(({ mappingType }) => mappingType)
        const accountIndex = mappingTypes?.indexOf(MappingTypeEnum.Account) ?? -1

        expect(accountIndex).toBeGreaterThanOrEqual(0)
        expect(mappingTypes?.[accountIndex + 1]).toBe(MappingTypeEnum.RefundAccount)
        expect(capturedTableProps?.items[accountIndex + 1]).toMatchObject({
          id: 'refund-account',
          label: 'text_1796820514540dfxacjy334f',
          description: 'text_1796820514540upuiiayd0wl',
        })
      })
    })
  })
})
