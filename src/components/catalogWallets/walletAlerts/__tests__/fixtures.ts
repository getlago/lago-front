import {
  CurrencyEnum,
  NotifyOnEnum,
  WalletAlertForDetailsFragment,
  WalletAlertTypeEnum,
} from '~/generated/graphql'

import { WalletAlertWallet } from '../types'

export const PLAN_WALLET: WalletAlertWallet = {
  owner: 'plan',
  parentId: 'plan-1',
  walletId: 'wallet-1',
  currency: CurrencyEnum.Usd,
}

export const CONTRACT_WALLET: WalletAlertWallet = {
  owner: 'contract',
  parentId: 'contract-1',
  walletId: 'wallet-1',
  currency: CurrencyEnum.Usd,
}

type Threshold = WalletAlertForDetailsFragment['thresholds'][number]

export const buildThreshold = (overrides: Partial<Threshold> = {}): Threshold => ({
  __typename: 'AlertThreshold',
  code: null,
  recurring: false,
  value: '1000',
  notifyOn: [NotifyOnEnum.Triggered],
  ...overrides,
})

export const buildWalletAlert = (
  overrides: Partial<WalletAlertForDetailsFragment> = {},
): WalletAlertForDetailsFragment => ({
  __typename: 'WalletAlert',
  id: 'alert-1',
  walletId: 'wallet-1',
  name: 'Low balance',
  code: 'low_balance',
  alertType: WalletAlertTypeEnum.Balance,
  thresholds: [
    buildThreshold({ value: '1000', code: 'hard' }),
    buildThreshold({
      value: '5000',
      code: 'soft',
      notifyOn: [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved],
    }),
    buildThreshold({ value: '500', recurring: true }),
  ],
  ...overrides,
})
