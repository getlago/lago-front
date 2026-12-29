import { Contract, ContractStatusEnum } from '~/generated/graphql'

import { isContractOpenForWalletCredit } from '../isContractOpenForWalletCredit'

type ContractForWalletCredit = Pick<Contract, 'status' | 'endedAt' | 'terminatedAt'>

const NOW = new Date('2026-06-15T12:00:00.000Z')
const PAST = '2026-06-01T00:00:00.000Z'
const FUTURE = '2026-07-01T00:00:00.000Z'

const buildContract = (
  overrides: Partial<ContractForWalletCredit> = {},
): ContractForWalletCredit => ({
  status: ContractStatusEnum.Active,
  endedAt: null,
  terminatedAt: null,
  ...overrides,
})

describe('isContractOpenForWalletCredit', () => {
  describe('GIVEN no contract', () => {
    it.each([null, undefined])('THEN should return false for %s', (contract) => {
      expect(isContractOpenForWalletCredit(contract, NOW)).toBe(false)
    })
  })

  describe('GIVEN a contract that is not active', () => {
    it.each([
      ContractStatusEnum.Draft,
      ContractStatusEnum.Pending,
      ContractStatusEnum.Terminated,
      ContractStatusEnum.Canceled,
    ])('THEN should return false for status %s', (status) => {
      expect(isContractOpenForWalletCredit(buildContract({ status }), NOW)).toBe(false)
    })
  })

  describe('GIVEN an active contract', () => {
    describe('WHEN it has no end nor termination date', () => {
      it('THEN should return true', () => {
        expect(isContractOpenForWalletCredit(buildContract(), NOW)).toBe(true)
      })
    })

    describe.each([
      { label: 'end date', field: 'endedAt' as const },
      { label: 'termination date', field: 'terminatedAt' as const },
    ])('WHEN only its $label is set', ({ field }) => {
      it('THEN should return true when it is in the future', () => {
        expect(isContractOpenForWalletCredit(buildContract({ [field]: FUTURE }), NOW)).toBe(true)
      })

      it('THEN should return false when it is in the past', () => {
        expect(isContractOpenForWalletCredit(buildContract({ [field]: PAST }), NOW)).toBe(false)
      })

      it('THEN should return false when it equals now', () => {
        expect(
          isContractOpenForWalletCredit(buildContract({ [field]: NOW.toISOString() }), NOW),
        ).toBe(false)
      })
    })

    describe.each([
      {
        label: 'the end date is past and the termination future',
        endedAt: PAST,
        terminatedAt: FUTURE,
      },
      {
        label: 'the termination is past and the end date future',
        endedAt: FUTURE,
        terminatedAt: PAST,
      },
    ])('WHEN $label', ({ endedAt, terminatedAt }) => {
      it('THEN should return false because the earliest date wins', () => {
        expect(isContractOpenForWalletCredit(buildContract({ endedAt, terminatedAt }), NOW)).toBe(
          false,
        )
      })
    })

    describe('WHEN both dates are in the future', () => {
      it('THEN should return true', () => {
        expect(
          isContractOpenForWalletCredit(
            buildContract({ endedAt: FUTURE, terminatedAt: '2026-08-01T00:00:00.000Z' }),
            NOW,
          ),
        ).toBe(true)
      })
    })
  })
})
