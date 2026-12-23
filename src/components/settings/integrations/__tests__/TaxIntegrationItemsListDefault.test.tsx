import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  AnrokIntegrationItemsListDefaultFragment,
  FeatureFlagEnum,
  IntegrationTypeEnum,
  MappingTypeEnum,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import AnrokIntegrationItemsListDefault from '../AnrokIntegrationItemsListDefault'
import AvalaraIntegrationItemsListDefault from '../AvalaraIntegrationItemsListDefault'

const mockOpenDrawer = jest.fn()
let mockFeatureFlags: FeatureFlagEnum[] = []

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockFeatureFlags.includes(flag),
  }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetBillingEntitiesQuery: () => ({
    loading: false,
    data: {
      billingEntities: {
        collection: [{ id: 'billing-entity-id', name: 'Billing entity', code: 'billing-entity' }],
      },
    },
  }),
}))

const defaultItems: AnrokIntegrationItemsListDefaultFragment[] = [
  MappingTypeEnum.FallbackItem,
  MappingTypeEnum.SubscriptionFee,
  MappingTypeEnum.MinimumCommitment,
  MappingTypeEnum.PrepaidCredit,
].map((mappingType) => ({
  id: `${mappingType}-mapping-id`,
  mappingType,
  billingEntityId: null,
  externalId: `${mappingType}-external-id`,
  externalName: `${mappingType} external name`,
  externalAccountCode: null,
}))

defaultItems.push(
  {
    id: 'billing-entity-fallback-id',
    mappingType: MappingTypeEnum.FallbackItem,
    billingEntityId: 'billing-entity-id',
    externalId: 'billing-entity-external-id',
    externalName: 'Billing entity fallback',
    externalAccountCode: null,
  },
  {
    id: 'billing-entity-prepaid-credit-id',
    mappingType: MappingTypeEnum.PrepaidCredit,
    billingEntityId: 'billing-entity-id',
    externalId: 'billing-entity-prepaid-credit-external-id',
    externalName: 'Billing entity prepaid credit',
    externalAccountCode: null,
  },
)

const fallbackLabel = 'text_6630e3210c13c500cd398e98'
const subscriptionLabel = 'text_6630e3210c13c500cd398ea2'
const commitmentLabel = 'text_6630e3210c13c500cd398ea5'

describe.each([
  {
    provider: IntegrationTypeEnum.Anrok,
    renderList: (items = defaultItems, canViewLegacyMappings = true) => (
      <AnrokIntegrationItemsListDefault
        openIntegrationMapItemDrawer={mockOpenDrawer}
        defaultItems={items}
        hasError={false}
        integrationId="integration-id"
        isLoading={false}
        canViewLegacyMappings={canViewLegacyMappings}
      />
    ),
  },
  {
    provider: IntegrationTypeEnum.Avalara,
    renderList: (items = defaultItems, canViewLegacyMappings = true) => (
      <AvalaraIntegrationItemsListDefault
        openIntegrationMapItemDrawer={mockOpenDrawer}
        defaultItems={items}
        hasError={false}
        integrationId="integration-id"
        isLoading={false}
        canViewLegacyMappings={canViewLegacyMappings}
      />
    ),
  },
])('$provider default mappings', ({ renderList }) => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockFeatureFlags = []
  })

  describe('when Product Catalog is enabled', () => {
    it('hides subscription and commitment rows even when mappings already exist', () => {
      render(renderList(defaultItems, false))

      expect(screen.getByText(fallbackLabel)).toBeInTheDocument()
      expect(screen.queryByText(subscriptionLabel)).not.toBeInTheDocument()
      expect(screen.queryByText(commitmentLabel)).not.toBeInTheDocument()
      expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(1)
    })

    it('opens the fallback drawer with organization and billing entity mappings', async () => {
      const user = userEvent.setup()

      render(renderList(defaultItems, false))
      await user.click(screen.getByText(fallbackLabel))

      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({
          integrationId: 'integration-id',
          type: MappingTypeEnum.FallbackItem,
          itemMappings: {
            default: {
              itemId: 'fallback_item-mapping-id',
              itemExternalId: 'fallback_item-external-id',
              itemExternalName: 'fallback_item external name',
              itemExternalCode: undefined,
            },
            'billing-entity-id': {
              itemId: 'billing-entity-fallback-id',
              itemExternalId: 'billing-entity-external-id',
              itemExternalName: 'Billing entity fallback',
              itemExternalCode: undefined,
            },
          },
        }),
      )
    })

    it('keeps the fallback row available when no mappings exist', async () => {
      const user = userEvent.setup()

      render(renderList([], false))
      await user.click(screen.getByText(fallbackLabel))

      expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(1)
      expect(mockOpenDrawer).toHaveBeenCalledWith(
        expect.objectContaining({
          type: MappingTypeEnum.FallbackItem,
          itemMappings: expect.objectContaining({
            default: expect.objectContaining({ itemId: null, itemExternalId: null }),
          }),
        }),
      )
    })
  })

  describe('when Product Catalog is disabled', () => {
    it('keeps all legacy mappings visible and editable', async () => {
      const user = userEvent.setup()

      render(renderList())

      expect(screen.getByText(fallbackLabel)).toBeInTheDocument()
      expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(3)

      for (const [label, mappingType] of [
        [subscriptionLabel, MappingTypeEnum.SubscriptionFee],
        [commitmentLabel, MappingTypeEnum.MinimumCommitment],
      ]) {
        await user.click(screen.getByText(label))

        expect(mockOpenDrawer).toHaveBeenLastCalledWith(
          expect.objectContaining({ type: mappingType }),
        )
      }
    })
  })

  describe('GIVEN the organization has the product catalog and catalog wallets', () => {
    beforeEach(() => {
      mockFeatureFlags = [FeatureFlagEnum.ProductCatalog, FeatureFlagEnum.CatalogWallets]
    })

    describe('WHEN Product Catalog is enabled', () => {
      it('THEN should show only the fallback and prepaid credit rows', () => {
        render(renderList(defaultItems, false))

        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(2)
      })

      it('THEN should open the prepaid credit drawer with organization and billing entity mappings', async () => {
        const user = userEvent.setup()

        render(renderList(defaultItems, false))
        await user.click(screen.getByTestId('table-row-1'))

        expect(mockOpenDrawer).toHaveBeenCalledWith(
          expect.objectContaining({
            integrationId: 'integration-id',
            type: MappingTypeEnum.PrepaidCredit,
            itemMappings: {
              default: {
                itemId: 'prepaid_credit-mapping-id',
                itemExternalId: 'prepaid_credit-external-id',
                itemExternalName: 'prepaid_credit external name',
                itemExternalCode: undefined,
              },
              'billing-entity-id': {
                itemId: 'billing-entity-prepaid-credit-id',
                itemExternalId: 'billing-entity-prepaid-credit-external-id',
                itemExternalName: 'Billing entity prepaid credit',
                itemExternalCode: undefined,
              },
            },
          }),
        )
      })

      it('THEN should open an empty prepaid credit drawer when no mapping exists', async () => {
        const user = userEvent.setup()

        render(renderList([], false))
        await user.click(screen.getByTestId('table-row-1'))

        expect(mockOpenDrawer).toHaveBeenCalledWith(
          expect.objectContaining({
            type: MappingTypeEnum.PrepaidCredit,
            itemMappings: expect.objectContaining({
              default: expect.objectContaining({ itemId: null, itemExternalId: null }),
            }),
          }),
        )
      })
    })

    describe('WHEN Product Catalog is disabled', () => {
      it('THEN should show the legacy rows and the prepaid credit row last', async () => {
        const user = userEvent.setup()

        render(renderList(defaultItems, true))

        expect(screen.getAllByTestId(/^table-row-/)).toHaveLength(4)

        await user.click(screen.getByTestId('table-row-3'))

        expect(mockOpenDrawer).toHaveBeenLastCalledWith(
          expect.objectContaining({ type: MappingTypeEnum.PrepaidCredit }),
        )
      })
    })
  })

  describe('GIVEN the organization lacks the product catalog or catalog wallets', () => {
    it.each([
      { flags: [FeatureFlagEnum.ProductCatalog], canViewLegacyMappings: false, expectedRows: 1 },
      { flags: [FeatureFlagEnum.CatalogWallets], canViewLegacyMappings: true, expectedRows: 3 },
      { flags: [], canViewLegacyMappings: true, expectedRows: 3 },
    ])(
      'THEN should hide the prepaid credit row even when a mapping exists WHEN flags are $flags',
      async ({ flags, canViewLegacyMappings, expectedRows }) => {
        const user = userEvent.setup()

        mockFeatureFlags = flags
        render(renderList(defaultItems, canViewLegacyMappings))

        const rows = screen.getAllByTestId(/^table-row-/)

        expect(rows).toHaveLength(expectedRows)

        for (const row of rows) {
          await user.click(row)
        }

        expect(mockOpenDrawer).not.toHaveBeenCalledWith(
          expect.objectContaining({ type: MappingTypeEnum.PrepaidCredit }),
        )
      },
    )
  })
})
