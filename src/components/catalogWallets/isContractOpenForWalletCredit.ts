import { Contract, ContractStatusEnum } from '~/generated/graphql'

type ContractForWalletCredit = Pick<Contract, 'status' | 'endedAt' | 'terminatedAt'>

// Mirrors `Contract#open_for_wallet_credit?` (lago-api), which refuses a top-up with `contract_not_active`.
export const isContractOpenForWalletCredit = (
  contract: ContractForWalletCredit | null | undefined,
  now: Date = new Date(),
): boolean => {
  if (contract?.status !== ContractStatusEnum.Active) return false

  const billingEndTimes = [contract.endedAt, contract.terminatedAt]
    .filter((date): date is string => !!date)
    .map((date) => new Date(date).getTime())

  if (!billingEndTimes.length) return true

  return Math.min(...billingEndTimes) > now.getTime()
}
