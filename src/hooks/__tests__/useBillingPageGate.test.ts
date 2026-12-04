import { act, renderHook, waitFor } from '@testing-library/react'

import { OrganizationEnvironmentEnum } from '~/generated/graphql'
import { __resetBillingAccountChecksForTests, useBillingPageGate } from '~/hooks/useBillingPageGate'

const mockEnvGlobalVar = jest.fn()
const mockCheckBillingAccount = jest.fn()
const mockIsBillingAccountsFixturesModeOn = jest.fn()
const mockUseOrganizationInfos = jest.fn()
const mockUseCurrentUser = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  envGlobalVar: () => mockEnvGlobalVar(),
}))

jest.mock('~/core/utils/billingAccounts', () => ({
  checkBillingAccount: (organizationId: string) => mockCheckBillingAccount(organizationId),
  isBillingAccountsFixturesModeOn: () => mockIsBillingAccountsFixturesModeOn(),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => mockUseOrganizationInfos(),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => mockUseCurrentUser(),
}))

const ORGANIZATION_ID = 'production-id'

const SELF_SERVE_PRODUCTION = {
  id: ORGANIZATION_ID,
  selfServe: true,
  environment: OrganizationEnvironmentEnum.Production,
}

const setEnv = (env: { selfServeEnabled: boolean; billingAccountsUrl: string }): void => {
  mockEnvGlobalVar.mockReturnValue(env)
}

const setOrganization = (organization: Record<string, unknown> | undefined): void => {
  mockUseOrganizationInfos.mockReturnValue({ organization })
}

const setRoles = (roles: string[] | undefined): void => {
  mockUseCurrentUser.mockReturnValue({ currentMembership: roles ? { roles } : undefined })
}

describe('useBillingPageGate', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    __resetBillingAccountChecksForTests()
    mockIsBillingAccountsFixturesModeOn.mockReturnValue(false)
    mockCheckBillingAccount.mockResolvedValue('found')
    setEnv({ selfServeEnabled: true, billingAccountsUrl: 'https://billing-accounts.example.com' })
    setOrganization(SELF_SERVE_PRODUCTION)
    setRoles(['Admin'])
  })

  describe('GIVEN an admin of a self-serve production organization', () => {
    describe('WHEN the organization has a billing account', () => {
      it('THEN should load, then allow the page', async () => {
        const { result } = renderHook(() => useBillingPageGate())

        expect(result.current).toEqual({ status: 'loading' })

        await waitFor(() => expect(result.current).toEqual({ status: 'allowed' }))
        expect(mockCheckBillingAccount).toHaveBeenCalledWith(ORGANIZATION_ID)
      })
    })

    describe('WHEN the organization has no billing account', () => {
      it('THEN should refuse the page for the organization', async () => {
        mockCheckBillingAccount.mockResolvedValue('missing')

        const { result } = renderHook(() => useBillingPageGate())

        await waitFor(() =>
          expect(result.current).toEqual({ status: 'refused', reason: 'organization' }),
        )
      })
    })

    describe('WHEN billing-accounts answers that the user is not an admin', () => {
      it('THEN should refuse the page for the role', async () => {
        mockCheckBillingAccount.mockResolvedValue('not_admin')

        const { result } = renderHook(() => useBillingPageGate())

        await waitFor(() => expect(result.current).toEqual({ status: 'refused', reason: 'role' }))
      })
    })

    describe('WHEN billing-accounts cannot answer', () => {
      it('THEN should report the page unavailable, then allow it after a retry', async () => {
        mockCheckBillingAccount.mockRejectedValueOnce(new Error('network'))

        const { result } = renderHook(() => useBillingPageGate())

        await waitFor(() => expect(result.current.status).toBe('unavailable'))

        act(() => {
          if (result.current.status === 'unavailable') result.current.retry()
        })

        await waitFor(() => expect(result.current).toEqual({ status: 'allowed' }))
        expect(mockCheckBillingAccount).toHaveBeenCalledTimes(2)
      })
    })

    describe('WHEN several components read the gate', () => {
      it('THEN should check the billing account once', async () => {
        const nav = renderHook(() => useBillingPageGate())
        const page = renderHook(() => useBillingPageGate())

        await waitFor(() => expect(nav.result.current).toEqual({ status: 'allowed' }))
        expect(page.result.current).toEqual({ status: 'allowed' })

        renderHook(() => useBillingPageGate())

        expect(mockCheckBillingAccount).toHaveBeenCalledTimes(1)
      })
    })
  })

  describe('GIVEN the organization or the roles are not loaded yet', () => {
    it.each([
      ['the organization is not loaded', () => setOrganization(undefined)],
      ['the roles are not loaded', () => setRoles(undefined)],
    ])('WHEN %s THEN should load without checking', (_, arrange) => {
      arrange()

      const { result } = renderHook(() => useBillingPageGate())

      expect(result.current).toEqual({ status: 'loading' })
      expect(mockCheckBillingAccount).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN a user or an organization the page is not for', () => {
    it.each([
      [
        'self-serve is off',
        () => setEnv({ selfServeEnabled: false, billingAccountsUrl: 'https://ba.example.com' }),
      ],
      [
        'billing-accounts has no URL',
        () => setEnv({ selfServeEnabled: true, billingAccountsUrl: '' }),
      ],
      [
        'the organization is not self-serve',
        () => setOrganization({ ...SELF_SERVE_PRODUCTION, selfServe: false }),
      ],
      [
        'the organization is a sandbox',
        () =>
          setOrganization({
            ...SELF_SERVE_PRODUCTION,
            environment: OrganizationEnvironmentEnum.Sandbox,
          }),
      ],
    ])('WHEN %s THEN should refuse for the organization without checking', (_, arrange) => {
      arrange()

      const { result } = renderHook(() => useBillingPageGate())

      expect(result.current).toEqual({ status: 'refused', reason: 'organization' })
      expect(mockCheckBillingAccount).not.toHaveBeenCalled()
    })

    it('WHEN the user is not an admin THEN should refuse for the role without checking', () => {
      setRoles(['Finance', 'Manager'])

      const { result } = renderHook(() => useBillingPageGate())

      expect(result.current).toEqual({ status: 'refused', reason: 'role' })
      expect(mockCheckBillingAccount).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the fixtures mode', () => {
    beforeEach(() => {
      mockIsBillingAccountsFixturesModeOn.mockReturnValue(true)
      setEnv({ selfServeEnabled: false, billingAccountsUrl: '' })
      setOrganization({
        ...SELF_SERVE_PRODUCTION,
        selfServe: false,
        environment: OrganizationEnvironmentEnum.Sandbox,
      })
    })

    it('WHEN the user is an admin THEN should allow the page whatever the organization', async () => {
      const { result } = renderHook(() => useBillingPageGate())

      await waitFor(() => expect(result.current).toEqual({ status: 'allowed' }))
    })

    it('WHEN the user is not an admin THEN should still refuse the page', () => {
      setRoles(['Finance'])

      const { result } = renderHook(() => useBillingPageGate())

      expect(result.current).toEqual({ status: 'refused', reason: 'role' })
      expect(mockCheckBillingAccount).not.toHaveBeenCalled()
    })
  })
})
