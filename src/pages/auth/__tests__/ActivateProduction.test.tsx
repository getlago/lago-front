import { screen, waitFor } from '@testing-library/react'

import { initializeTranslations } from '~/core/apolloClient'
import { BillingCheckout, storeBillingReturnIntent } from '~/core/utils/billingReturnIntent'
import { OrganizationActivationStatusEnum, OrganizationEnvironmentEnum } from '~/generated/graphql'
import {
  PENDING_ORGANIZATION_NAME_TEST_ID,
  PRODUCTION_ACTIVATION_LOADER_TEST_ID,
} from '~/layouts/PendingOrganizationShell'
import { render } from '~/test-utils'

import ActivateProduction from '../ActivateProduction'

const mockNavigate = jest.fn()
const mockRefetchCurrentUserInfos = jest.fn()
const mockCachedCurrentUser: { current?: { memberships: unknown[] } } = {}
const mockActivateBillingAccount = jest.fn()
const mockAddToast = jest.fn()
const mockMarkProductionActivationAttempted = jest.fn()

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    currentUser: mockCachedCurrentUser.current,
    refetchCurrentUserInfos: mockRefetchCurrentUserInfos,
  }),
}))

jest.mock('~/core/utils/billingAccounts', () => ({
  activateBillingAccount: (organizationId: string) => mockActivateBillingAccount(organizationId),
}))

jest.mock('~/layouts/useActivatePendingProductionOrganizations', () => ({
  markProductionActivationAttempted: (organizationId: string) =>
    mockMarkProductionActivationAttempted(organizationId),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: (toast: unknown) => mockAddToast(toast),
}))

const PRODUCTION_ID = 'production-id'
const SANDBOX_ID = 'sandbox-id'

type OrganizationOverrides = {
  id?: string
  slug?: string
  environment?: OrganizationEnvironmentEnum
  activationStatus?: OrganizationActivationStatusEnum | null
  accessibleByCurrentSession?: boolean
  sandboxOrganization?: { id: string } | null
}

type Membership = ReturnType<typeof buildMembership>

const buildMembership = (overrides: OrganizationOverrides) => ({
  organization: {
    id: PRODUCTION_ID,
    slug: 'acme',
    name: 'Acme Inc.',
    logoUrl: null,
    environment: OrganizationEnvironmentEnum.Production,
    activationStatus: OrganizationActivationStatusEnum.PendingPaymentMethod,
    accessibleByCurrentSession: true,
    sandboxOrganization: { id: SANDBOX_ID },
    ...overrides,
  },
})

const pendingProductionMembership = buildMembership({})
const sandboxMembership = buildMembership({
  id: SANDBOX_ID,
  slug: 'acme-sandbox',
  environment: OrganizationEnvironmentEnum.Sandbox,
  activationStatus: OrganizationActivationStatusEnum.Active,
  sandboxOrganization: null,
})

const activeProductionMembership = buildMembership({
  activationStatus: OrganizationActivationStatusEnum.Active,
})

const LEFT_AT = new Date('2026-12-07T10:00:00Z').getTime()
const DAY_MS = 24 * 60 * 60 * 1000

const ADD_CARD: BillingCheckout = {
  kind: 'addCard',
  organizationId: PRODUCTION_ID,
  paymentMethodIds: ['card-id'],
}
const PAY_INVOICE: BillingCheckout = {
  kind: 'payInvoice',
  organizationId: PRODUCTION_ID,
  invoiceId: 'invoice-id',
}

const refetchedUser = (memberships: Membership[]) => ({ data: { currentUser: { memberships } } })

const mockRefetchedMemberships = (memberships: Membership[]): void => {
  mockRefetchCurrentUserInfos.mockResolvedValue(refetchedUser(memberships))
}

describe('ActivateProduction', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    sessionStorage.clear()
    mockCachedCurrentUser.current = undefined
    mockRefetchedMemberships([pendingProductionMembership, sandboxMembership])
    mockActivateBillingAccount.mockResolvedValue({ isActive: true })
  })

  describe('GIVEN Stripe returns from a checkout of the Billing page', () => {
    let dateNow: jest.SpyInstance<number>

    beforeEach(() => {
      dateNow = jest.spyOn(Date, 'now').mockReturnValue(LEFT_AT)
    })

    afterEach(() => {
      dateNow.mockRestore()
    })

    it.each([
      ['Add card', ADD_CARD, '/acme/settings/billing/settings'],
      ['Pay invoice', PAY_INVOICE, '/acme/settings/billing/plan'],
    ])(
      'WHEN back from %s THEN should open the Billing page of its organization with the intent and clear it',
      async (_, checkout, billingPath) => {
        mockRefetchedMemberships([activeProductionMembership, sandboxMembership])
        storeBillingReturnIntent(checkout)

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith(billingPath, {
            replace: true,
            skipSlugPrepend: true,
            state: { billingReturn: { ...checkout, leftAt: LEFT_AT } },
          }),
        )
        expect(sessionStorage).toHaveLength(0)
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
      },
    )

    it('WHEN the intent is older than 24 hours THEN should run the activation flow as with no intent', async () => {
      storeBillingReturnIntent(ADD_CARD)
      dateNow.mockReturnValue(LEFT_AT + DAY_MS)

      render(<ActivateProduction />)

      await waitFor(() => expect(mockActivateBillingAccount).toHaveBeenCalledWith(PRODUCTION_ID))
      expect(sessionStorage).toHaveLength(0)
    })

    it('WHEN the stored intent is malformed THEN should run the activation flow as with no intent', async () => {
      sessionStorage.setItem('billingReturnIntent', '{bad')

      render(<ActivateProduction />)

      await waitFor(() => expect(mockActivateBillingAccount).toHaveBeenCalledWith(PRODUCTION_ID))
      expect(sessionStorage).toHaveLength(0)
    })

    it('WHEN the intent names an organization the user is not a member of THEN should go home', async () => {
      mockRefetchedMemberships([activeProductionMembership, sandboxMembership])
      storeBillingReturnIntent({ ...ADD_CARD, organizationId: 'other-organization-id' })

      render(<ActivateProduction />)

      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }))
      expect(mockActivateBillingAccount).not.toHaveBeenCalled()
    })

    it('WHEN the session cannot open the organization of the intent THEN should go home', async () => {
      mockRefetchedMemberships([
        buildMembership({
          ...activeProductionMembership.organization,
          accessibleByCurrentSession: false,
        }),
      ])
      storeBillingReturnIntent(ADD_CARD)

      render(<ActivateProduction />)

      await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }))
      expect(mockNavigate).toHaveBeenCalledTimes(1)
    })

    describe('WHEN reading the current user fails', () => {
      beforeEach(() => {
        mockRefetchCurrentUserInfos.mockRejectedValue(new Error('network'))
      })

      it('THEN should still open the Billing page of the organization the cached user knows', async () => {
        mockCachedCurrentUser.current = {
          memberships: [activeProductionMembership, sandboxMembership],
        }
        storeBillingReturnIntent(PAY_INVOICE)

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/acme/settings/billing/plan', {
            replace: true,
            skipSlugPrepend: true,
            state: { billingReturn: { ...PAY_INVOICE, leftAt: LEFT_AT } },
          }),
        )
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
      })

      it('THEN should go home when the cached organization still waits for a card', async () => {
        mockCachedCurrentUser.current = {
          memberships: [pendingProductionMembership, sandboxMembership],
        }
        storeBillingReturnIntent(PAY_INVOICE)

        render(<ActivateProduction />)

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }))
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
      })
    })

    it('WHEN a production organization waits for a card THEN should activate it instead and clear the intent', async () => {
      storeBillingReturnIntent({ ...ADD_CARD, organizationId: SANDBOX_ID })

      render(<ActivateProduction />)

      await waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith('/acme', {
          replace: true,
          skipSlugPrepend: true,
        }),
      )
      expect(mockActivateBillingAccount).toHaveBeenCalledWith(PRODUCTION_ID)
      expect(sessionStorage).toHaveLength(0)
    })
    it('WHEN the intent names another active organization THEN should open its Billing page and leave the waiting one alone', async () => {
      const otherProductionMembership = buildMembership({
        id: 'other-production-id',
        slug: 'globex',
        activationStatus: OrganizationActivationStatusEnum.Active,
        sandboxOrganization: null,
      })

      mockRefetchedMemberships([
        pendingProductionMembership,
        sandboxMembership,
        otherProductionMembership,
      ])
      storeBillingReturnIntent({ ...PAY_INVOICE, organizationId: 'other-production-id' })

      render(<ActivateProduction />)

      await waitFor(() =>
        expect(mockNavigate).toHaveBeenCalledWith('/globex/settings/billing/plan', {
          replace: true,
          skipSlugPrepend: true,
          state: {
            billingReturn: {
              ...PAY_INVOICE,
              organizationId: 'other-production-id',
              leftAt: LEFT_AT,
            },
          },
        }),
      )
      expect(mockActivateBillingAccount).not.toHaveBeenCalled()
      expect(mockMarkProductionActivationAttempted).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the user has a production organization waiting for a card', () => {
    describe('WHEN the page opens', () => {
      it('THEN should read the current user from the network before calling Activate', async () => {
        render(<ActivateProduction />)

        await waitFor(() => expect(mockActivateBillingAccount).toHaveBeenCalledWith(PRODUCTION_ID))
        expect(mockRefetchCurrentUserInfos.mock.invocationCallOrder[0]).toBeLessThan(
          mockActivateBillingAccount.mock.invocationCallOrder[0],
        )
      })

      it('THEN should show the loader of the production organization while it activates', async () => {
        mockActivateBillingAccount.mockReturnValue(new Promise(() => undefined))

        render(<ActivateProduction />)

        expect(await screen.findByTestId(PRODUCTION_ACTIVATION_LOADER_TEST_ID)).toHaveTextContent(
          'Creating your production account ...',
        )
        expect(screen.getByTestId(PENDING_ORGANIZATION_NAME_TEST_ID)).toHaveTextContent('Acme Inc.')
      })

      it('THEN should keep the app shell from calling Activate again for that organization', async () => {
        render(<ActivateProduction />)

        await waitFor(() => expect(mockActivateBillingAccount).toHaveBeenCalledWith(PRODUCTION_ID))
        expect(mockMarkProductionActivationAttempted).toHaveBeenCalledWith(PRODUCTION_ID)
        expect(mockMarkProductionActivationAttempted.mock.invocationCallOrder[0]).toBeLessThan(
          mockActivateBillingAccount.mock.invocationCallOrder[0],
        )
      })

      it('THEN should call Activate only once across renders', async () => {
        const { rerender } = render(<ActivateProduction />)

        rerender(<ActivateProduction />)

        await waitFor(() => expect(mockNavigate).toHaveBeenCalled())
        expect(mockActivateBillingAccount).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN billing-accounts answers active', () => {
      it('THEN should refresh the user, show the success toast and open production', async () => {
        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/acme', {
            replace: true,
            skipSlugPrepend: true,
          }),
        )
        expect(mockRefetchCurrentUserInfos).toHaveBeenCalledTimes(2)
        expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(mockRefetchCurrentUserInfos.mock.invocationCallOrder[1]).toBeLessThan(
          mockNavigate.mock.invocationCallOrder[0],
        )
      })
    })

    describe('WHEN billing-accounts does not answer active', () => {
      it('THEN should open the sandbox without the toast', async () => {
        mockActivateBillingAccount.mockResolvedValue({ isActive: false })

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/acme-sandbox', {
            replace: true,
            skipSlugPrepend: true,
          }),
        )
        expect(mockAddToast).not.toHaveBeenCalled()
        expect(mockNavigate).not.toHaveBeenCalledWith('/acme', expect.anything())
      })
    })

    describe('WHEN billing-accounts fails', () => {
      it('THEN should open the sandbox', async () => {
        mockActivateBillingAccount.mockRejectedValue(new Error('billing-accounts answered 500'))

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/acme-sandbox', {
            replace: true,
            skipSlugPrepend: true,
          }),
        )
        expect(mockAddToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN refreshing the user fails after the activation', () => {
      it('THEN should still show the success toast and open production', async () => {
        mockRefetchCurrentUserInfos
          .mockResolvedValueOnce(refetchedUser([pendingProductionMembership, sandboxMembership]))
          .mockRejectedValueOnce(new Error('network'))

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/acme', {
            replace: true,
            skipSlugPrepend: true,
          }),
        )
        expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        expect(mockNavigate).not.toHaveBeenCalledWith('/acme-sandbox', expect.anything())
      })
    })

    describe('WHEN the session cannot open the sandbox and billing-accounts fails', () => {
      it('THEN should go to the home route', async () => {
        mockRefetchedMemberships([
          pendingProductionMembership,
          buildMembership({ ...sandboxMembership.organization, accessibleByCurrentSession: false }),
        ])
        mockActivateBillingAccount.mockRejectedValue(new Error('billing-accounts answered 500'))

        render(<ActivateProduction />)

        await waitFor(() =>
          expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true, skipSlugPrepend: true }),
        )
      })
    })
  })

  describe.each([
    ['no membership', []],
    [
      'an active production organization',
      [buildMembership({ activationStatus: OrganizationActivationStatusEnum.Active })],
    ],
    [
      'a pending organization in the sandbox environment',
      [buildMembership({ environment: OrganizationEnvironmentEnum.Sandbox })],
    ],
    [
      'a pending production organization the session cannot open',
      [buildMembership({ accessibleByCurrentSession: false })],
    ],
  ])('GIVEN the refreshed user has %s', (_, memberships) => {
    describe('WHEN the page opens', () => {
      it('THEN should go to the home route without calling billing-accounts', async () => {
        mockRefetchedMemberships(memberships)

        render(<ActivateProduction />)

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }))
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN reading the current user fails', () => {
    describe('WHEN the page opens', () => {
      it('THEN should go to the home route without calling billing-accounts', async () => {
        mockRefetchCurrentUserInfos.mockRejectedValue(new Error('network'))

        render(<ActivateProduction />)

        await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/', { replace: true }))
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
        expect(screen.queryByTestId(PRODUCTION_ACTIVATION_LOADER_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the current user is still loading from the network', () => {
    describe('WHEN the page opens', () => {
      it('THEN should wait without calling billing-accounts or navigating', () => {
        mockRefetchCurrentUserInfos.mockReturnValue(new Promise(() => undefined))

        render(<ActivateProduction />)

        expect(screen.queryByTestId(PRODUCTION_ACTIVATION_LOADER_TEST_ID)).not.toBeInTheDocument()
        expect(mockActivateBillingAccount).not.toHaveBeenCalled()
        expect(mockNavigate).not.toHaveBeenCalled()
      })
    })
  })
})
