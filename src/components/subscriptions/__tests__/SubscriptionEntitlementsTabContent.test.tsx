import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { render } from '~/test-utils'

import { SubscriptionEntitlementsTabContent } from '../SubscriptionEntitlementsTabContent'

const mockOpenDeleteDialog = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => true }),
}))

jest.mock('~/components/subscriptions/DeleteSubscriptionEntitlementDialog', () => ({
  useDeleteSubscriptionEntitlementDialog: () => ({
    openDeleteSubscriptionEntitlementDialog: mockOpenDeleteDialog,
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetEntitlementsForSubscriptionDetailsQuery: () => ({
    loading: false,
    data: {
      subscriptionEntitlements: {
        collection: [{ code: 'seats', name: null, privileges: [] }],
      },
    },
  }),
}))

describe('SubscriptionEntitlementsTabContent', () => {
  describe('GIVEN an entitlement without a name', () => {
    it('THEN shows the feature code as the title', () => {
      render(<SubscriptionEntitlementsTabContent />, {
        useParams: { subscriptionId: 'sub-1' },
      })

      expect(screen.getAllByText('seats')).toHaveLength(2)
    })

    describe('WHEN the user deletes it', () => {
      it('THEN passes the feature code as the feature name', async () => {
        const user = userEvent.setup()

        render(<SubscriptionEntitlementsTabContent />, {
          useParams: { subscriptionId: 'sub-1' },
        })

        const accordion = screen.getAllByText('seats')[0].closest('section') as HTMLElement

        await user.click(within(accordion).getAllByRole('button').at(-1) as HTMLElement)
        await user.click(await screen.findByText('Delete entitlement'))

        expect(mockOpenDeleteDialog).toHaveBeenCalledWith({
          subscriptionId: 'sub-1',
          featureCode: 'seats',
          featureName: 'seats',
        })
      })
    })
  })
})
