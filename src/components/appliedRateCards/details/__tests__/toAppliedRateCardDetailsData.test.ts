import { ContractStatusEnum } from '~/generated/graphql'

import { buildContractAppliedRateCard, CONTRACT_ID } from './fixtures'

import { toContractAppliedRateCardDetailsData } from '../toAppliedRateCardDetailsData'

describe('toContractAppliedRateCardDetailsData', () => {
  it.each([ContractStatusEnum.Pending, ContractStatusEnum.Draft])(
    'GIVEN a %s contract THEN the parent is unlocked',
    (status) => {
      const appliedRateCard = buildContractAppliedRateCard({
        contract: { ...buildContractAppliedRateCard().contract, status },
      })

      expect(
        toContractAppliedRateCardDetailsData(appliedRateCard, CONTRACT_ID)?.parent.isLocked,
      ).toBe(false)
    },
  )

  it.each([ContractStatusEnum.Active, ContractStatusEnum.Terminated, ContractStatusEnum.Canceled])(
    'GIVEN a %s contract THEN the parent is locked',
    (status) => {
      const appliedRateCard = buildContractAppliedRateCard({
        contract: { ...buildContractAppliedRateCard().contract, status },
      })

      expect(
        toContractAppliedRateCardDetailsData(appliedRateCard, CONTRACT_ID)?.parent.isLocked,
      ).toBe(true)
    },
  )
})
