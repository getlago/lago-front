import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionReasonEnum,
  ContractWalletTransactionStatusEnum,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'

export const getTransactionDirectionTranslationKey = (
  direction: ContractWalletTransactionDirectionEnum,
): string => {
  switch (direction) {
    case ContractWalletTransactionDirectionEnum.Inbound:
      return 'text_179846355372995djg6h8wrs'
    case ContractWalletTransactionDirectionEnum.Outbound:
      return 'text_1798463553729udukzwuxwwg'
  }
}

export const getTransactionStatusTranslationKey = (
  status: ContractWalletTransactionStatusEnum,
): string => {
  switch (status) {
    case ContractWalletTransactionStatusEnum.Failed:
      return 'text_637656ef3d876b0269edc7a1'
    case ContractWalletTransactionStatusEnum.Pending:
      return 'text_62da6db136909f52c2704c30'
    case ContractWalletTransactionStatusEnum.Settled:
      return 'text_17419455271371fw602t6rhg'
  }
}

export const getTransactionReasonTranslationKey = (
  reason: ContractWalletTransactionReasonEnum,
): string => {
  switch (reason) {
    case ContractWalletTransactionReasonEnum.CreditAllocation:
      return 'text_1798463553729tjnerq3xr5i'
    case ContractWalletTransactionReasonEnum.InvoiceApplication:
      return 'text_17984635537299fwangot8pr'
    case ContractWalletTransactionReasonEnum.InvoiceVoid:
      return 'text_179846355372941qrlgn83fm'
    case ContractWalletTransactionReasonEnum.TopUp:
      return 'text_1798463553729q0gu54btnzn'
    case ContractWalletTransactionReasonEnum.Void:
      return 'text_179846355372955wv3i3d9bj'
  }
}

export const getTransactionReasonFilterTranslationKey = (
  reason: ContractWalletTransactionReasonEnum,
): string => {
  switch (reason) {
    case ContractWalletTransactionReasonEnum.TopUp:
      return 'text_1798463553729ouhwpwoc3oc'
    case ContractWalletTransactionReasonEnum.Void:
      return 'text_1798463553729byvifo7pkyv'
    default:
      return getTransactionReasonTranslationKey(reason)
  }
}

export const getAllocationTypeTranslationKey = (
  type: WalletCreditAllocationTriggerEnum,
): string => {
  switch (type) {
    case WalletCreditAllocationTriggerEnum.BillingCycle:
      return 'text_17984635537303zifkdy4pyh'
    case WalletCreditAllocationTriggerEnum.OngoingBalance:
      return 'text_65ae73ebe3a66bec2b91d75f'
  }
}
