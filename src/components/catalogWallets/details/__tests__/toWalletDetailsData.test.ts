import { ContractStatusEnum } from '~/generated/graphql'

import {
  APPLIED_RATE_CARDS,
  buildCatalogPlan,
  buildContractWallet,
  buildPlanWallet,
  CATALOG_PLAN_ID,
  CONTRACT_ID,
} from './fixtures'

import { toContractWalletDetailsData, toPlanWalletDetailsData } from '../toWalletDetailsData'

// `isContractAlertsReadOnly` lives beside drawer hooks that load the Vite-only `drawerStack.ts`.
jest.mock('~/components/contracts/drawers/contractAlert/useContractAlertDrawer', () => ({
  useContractAlertDrawer: jest.fn(),
}))

describe('toPlanWalletDetailsData', () => {
  describe('GIVEN the wallet is missing', () => {
    it.each([null, undefined])('WHEN the wallet is %s THEN returns undefined', (wallet) => {
      expect(
        toPlanWalletDetailsData({
          wallet,
          catalogPlan: buildCatalogPlan(),
          catalogPlanId: CATALOG_PLAN_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        }),
      ).toBeUndefined()
    })
  })

  describe('GIVEN the catalog plan does not match the route', () => {
    it.each([
      ['another plan', buildCatalogPlan({ id: 'other-plan' })],
      ['no plan', null],
    ])('WHEN the query returns %s THEN returns undefined', (_, catalogPlan) => {
      expect(
        toPlanWalletDetailsData({
          wallet: buildPlanWallet(),
          catalogPlan,
          catalogPlanId: CATALOG_PLAN_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        }),
      ).toBeUndefined()
    })
  })

  describe('GIVEN a wallet on the route plan', () => {
    it.each([true, false])(
      'WHEN attachedToContracts is %s THEN normalises the plan as parent with that lock',
      (attachedToContracts) => {
        const wallet = buildPlanWallet()

        expect(
          toPlanWalletDetailsData({
            wallet,
            catalogPlan: buildCatalogPlan({ attachedToContracts }),
            catalogPlanId: CATALOG_PLAN_ID,
            appliedRateCards: APPLIED_RATE_CARDS,
          }),
        ).toEqual({
          owner: 'plan',
          parent: { id: CATALOG_PLAN_ID, name: 'Startup plan', isLocked: attachedToContracts },
          wallet,
          appliedRateCards: APPLIED_RATE_CARDS,
        })
      },
    )
  })
})

describe('toContractWalletDetailsData', () => {
  describe('GIVEN the wallet does not belong to the route contract', () => {
    it.each([
      ['another contract', buildContractWallet({ contract: { id: 'other-contract' } })],
      ['no wallet', null],
      ['an undefined wallet', undefined],
    ])('WHEN the query returns %s THEN returns undefined', (_, wallet) => {
      expect(
        toContractWalletDetailsData({
          wallet,
          contractId: CONTRACT_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        }),
      ).toBeUndefined()
    })
  })

  describe('GIVEN a wallet on the route contract', () => {
    it('THEN normalises the contract as parent', () => {
      const wallet = buildContractWallet()

      expect(
        toContractWalletDetailsData({
          wallet,
          contractId: CONTRACT_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        }),
      ).toEqual({
        owner: 'contract',
        parent: { id: CONTRACT_ID, name: 'Acme contract', isLocked: false },
        wallet,
        appliedRateCards: APPLIED_RATE_CARDS,
        isTopUpOpen: true,
      })
    })

    it.each([
      ['its name', { name: 'Acme contract' }, 'Acme contract'],
      ['the plan name when unnamed', { name: null }, 'Startup plan'],
      ['the external id when unnamed and planless', { name: null, plan: null }, 'acme-external'],
    ])('WHEN displaying the parent THEN uses %s', (_, contract, expectedName) => {
      expect(
        toContractWalletDetailsData({
          wallet: buildContractWallet({ contract }),
          contractId: CONTRACT_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        })?.parent.name,
      ).toBe(expectedName)
    })

    it.each([
      [ContractStatusEnum.Terminated, true],
      [ContractStatusEnum.Canceled, true],
      [ContractStatusEnum.Active, false],
      [ContractStatusEnum.Pending, false],
      [ContractStatusEnum.Draft, false],
    ])('WHEN the contract is %s THEN the parent lock is %s', (status, isLocked) => {
      expect(
        toContractWalletDetailsData({
          wallet: buildContractWallet({ contract: { status } }),
          contractId: CONTRACT_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        })?.parent.isLocked,
      ).toBe(isLocked)
    })

    it.each([
      ['active without end dates', true, { status: ContractStatusEnum.Active }],
      [
        'active with a future end date',
        true,
        { status: ContractStatusEnum.Active, endedAt: '2999-01-01T00:00:00Z' },
      ],
      ['terminated', false, { status: ContractStatusEnum.Terminated }],
      ['pending', false, { status: ContractStatusEnum.Pending }],
      [
        'active with a past end date',
        false,
        { status: ContractStatusEnum.Active, endedAt: '2000-01-01T00:00:00Z' },
      ],
      [
        'active with a past termination date',
        false,
        { status: ContractStatusEnum.Active, terminatedAt: '2000-01-01T00:00:00Z' },
      ],
    ])('WHEN the contract is %s THEN isTopUpOpen is %s', (_, isTopUpOpen, contract) => {
      expect(
        toContractWalletDetailsData({
          wallet: buildContractWallet({ contract }),
          contractId: CONTRACT_ID,
          appliedRateCards: APPLIED_RATE_CARDS,
        }),
      ).toEqual(expect.objectContaining({ owner: 'contract', isTopUpOpen }))
    })
  })
})
