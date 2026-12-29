import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionReasonEnum,
  ContractWalletTransactionStatusEnum,
} from '~/generated/graphql'

import translations from '../../../../../translations/base.json'
import {
  getTransactionDirectionTranslationKey,
  getTransactionReasonFilterTranslationKey,
  getTransactionReasonTranslationKey,
  getTransactionStatusTranslationKey,
} from '../translations'

const copyByKey: Record<string, string> = translations

const { CreditAllocation, InvoiceApplication, InvoiceVoid, TopUp, Void } =
  ContractWalletTransactionReasonEnum

describe('contract wallet transaction translations', () => {
  it.each([
    [ContractWalletTransactionDirectionEnum.Inbound, 'Inbound'],
    [ContractWalletTransactionDirectionEnum.Outbound, 'Outbound'],
  ])('GIVEN the direction %s THEN should read "%s"', (direction, copy) => {
    expect(copyByKey[getTransactionDirectionTranslationKey(direction)]).toBe(copy)
  })

  it.each([
    [ContractWalletTransactionStatusEnum.Failed, 'Failed'],
    [ContractWalletTransactionStatusEnum.Pending, 'Pending'],
    [ContractWalletTransactionStatusEnum.Settled, 'Settled'],
  ])('GIVEN the status %s THEN should read "%s"', (status, copy) => {
    expect(copyByKey[getTransactionStatusTranslationKey(status)]).toBe(copy)
  })

  it.each([
    [CreditAllocation, 'Credit allocation', 'Credit allocation'],
    [InvoiceApplication, 'Invoice application', 'Invoice application'],
    [InvoiceVoid, 'Invoice void', 'Invoice void'],
    [TopUp, 'Credit top-up', 'Top-up'],
    [Void, 'Credit void', 'Void'],
  ])(
    'GIVEN the reason %s THEN should read "%s" on a transaction and "%s" in the filter',
    (reason, copy, filterCopy) => {
      expect(copyByKey[getTransactionReasonTranslationKey(reason)]).toBe(copy)
      expect(copyByKey[getTransactionReasonFilterTranslationKey(reason)]).toBe(filterCopy)
    },
  )
})
