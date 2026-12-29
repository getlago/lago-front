import { render, screen, waitFor } from '@testing-library/react'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { ResourceTypeEnum, WalletActivityLogsDocument } from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import { WALLET_ID } from './fixtures'

import { WalletOwner } from '../types'
import { WalletActivityLogs } from '../WalletActivityLogs'

const ACTIVITY_DESCRIPTION = 'Wallet was updated'

const mockHasPermissions = jest.fn()
const mockIsPremium = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium() }),
}))

jest.mock('~/hooks/useDeveloperTool', () => ({
  useDeveloperTool: () => ({ openPanel: jest.fn(), setUrl: jest.fn() }),
}))

jest.mock('~/hooks/activityLogs/useActivityLogsInformation', () => ({
  useActivityLogsInformation: () => ({
    getActivityDescription: () => ACTIVITY_DESCRIPTION,
    getResourceType: (typename: string) => typename,
  }),
}))

jest.mock('~/hooks/helpers/useFormatterDateHelper', () => ({
  useFormatterDateHelper: () => ({
    formattedDateTimeWithSecondsOrgaTZ: (date: string) => date,
  }),
}))

const grantPermissions = (granted: Array<string>): void => {
  mockHasPermissions.mockImplementation((permissions: Array<string>) =>
    permissions.every((permission) => granted.includes(permission)),
  )
}

const buildResult = (): { data: { activityLogs: object } } => ({
  data: {
    activityLogs: {
      __typename: 'ActivityLogCollection',
      collection: [
        {
          __typename: 'ActivityLog',
          activityId: 'activity-1',
          activityType: 'plan_wallet_updated',
          activityObject: { name: 'Prepaid credits' },
          loggedAt: '2026-12-01T10:00:00Z',
          externalCustomerId: null,
          externalSubscriptionId: null,
        },
      ],
      metadata: {
        __typename: 'CollectionMetadata',
        currentPage: 1,
        totalPages: 1,
        totalCount: 1,
      },
    },
  },
})

const buildMocks = (resourceType: ResourceTypeEnum): TestMocksType => [
  {
    request: {
      query: WalletActivityLogsDocument,
      variables: {
        resourceTypes: [resourceType],
        resourceIds: [WALLET_ID],
        limit: DEFAULT_PAGE_SIZE,
      },
    },
    result: buildResult(),
  },
]

const renderLogs = (owner: WalletOwner, mocks: TestMocksType) =>
  render(
    <AllTheProviders mocks={mocks} forceTypenames>
      <WalletActivityLogs owner={owner} walletId={WALLET_ID} />
    </AllTheProviders>,
  )

describe('WalletActivityLogs', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    grantPermissions(['auditLogsView'])
    mockIsPremium.mockReturnValue(true)
  })

  describe('GIVEN a premium user with auditLogsView', () => {
    it.each<[WalletOwner, ResourceTypeEnum]>([
      ['plan', ResourceTypeEnum.PlanWallet],
      ['contract', ResourceTypeEnum.ContractWallet],
    ])(
      'WHEN the wallet belongs to a %s THEN queries the logs scoped to %s and the wallet id',
      async (owner, resourceType) => {
        renderLogs(owner, buildMocks(resourceType))

        expect(await screen.findByText(ACTIVITY_DESCRIPTION)).toBeInTheDocument()
      },
    )
  })

  describe('GIVEN the logs cannot be viewed', () => {
    describe.each([
      ['the user is not premium', { isPremium: false, granted: ['auditLogsView'] }],
      ['the user lacks auditLogsView', { isPremium: true, granted: [] }],
    ])('WHEN %s', (_, { isPremium, granted }) => {
      it('THEN skips the query and renders the empty state', async () => {
        const result = jest.fn(buildResult)

        mockIsPremium.mockReturnValue(isPremium)
        grantPermissions(granted)

        renderLogs('plan', [
          {
            request: { query: WalletActivityLogsDocument },
            variableMatcher: () => true,
            result,
          },
        ])

        expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
        await waitFor(() => {
          expect(result).not.toHaveBeenCalled()
        })
        expect(screen.queryByText(ACTIVITY_DESCRIPTION)).not.toBeInTheDocument()
      })
    })
  })
})
