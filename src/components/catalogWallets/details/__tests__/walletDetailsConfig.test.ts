import {
  WalletDetailsTabsOptionsEnum,
  WalletOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import { ResourceTypeEnum } from '~/generated/graphql'
import { TMembershipPermissions } from '~/hooks/usePermissions'

import { WalletOwner } from '../types'
import { WALLET_DETAILS_CONFIG } from '../walletDetailsConfig'

const PATH_PARAMS = { parentId: 'parent-1', walletId: 'wallet-1' }

describe('WALLET_DETAILS_CONFIG', () => {
  describe('GIVEN buildWalletPath', () => {
    it.each<[WalletOwner, string]>([
      ['plan', '/plan-pricing/parent-1/wallets/wallet-1'],
      ['contract', '/contracts/parent-1/wallets/wallet-1'],
    ])('WHEN the %s entry has no tab THEN builds the bare wallet path', (owner, expected) => {
      expect(WALLET_DETAILS_CONFIG[owner].buildWalletPath(PATH_PARAMS)).toBe(expected)
    })

    it.each<[WalletOwner, WalletDetailsTabsOptionsEnum, string]>([
      [
        'plan',
        WalletDetailsTabsOptionsEnum.activityLogs,
        '/plan-pricing/parent-1/wallets/wallet-1/activity-logs',
      ],
      [
        'plan',
        WalletDetailsTabsOptionsEnum.overview,
        '/plan-pricing/parent-1/wallets/wallet-1/overview',
      ],
      [
        'contract',
        WalletDetailsTabsOptionsEnum.activityLogs,
        '/contracts/parent-1/wallets/wallet-1/activity-logs',
      ],
      [
        'contract',
        WalletDetailsTabsOptionsEnum.overview,
        '/contracts/parent-1/wallets/wallet-1/overview',
      ],
    ])('WHEN the %s entry has the %s tab THEN builds the tab path', (owner, tab, expected) => {
      expect(WALLET_DETAILS_CONFIG[owner].buildWalletPath({ ...PATH_PARAMS, tab })).toBe(expected)
    })
  })

  describe('GIVEN buildWalletSectionPath', () => {
    it.each<[WalletOwner, WalletOverviewSectionsEnum, string]>([
      [
        'plan',
        WalletOverviewSectionsEnum.metadata,
        '/plan-pricing/parent-1/wallets/wallet-1/overview/metadata',
      ],
      [
        'plan',
        WalletOverviewSectionsEnum.walletOverview,
        '/plan-pricing/parent-1/wallets/wallet-1/overview/wallet-overview',
      ],
      [
        'contract',
        WalletOverviewSectionsEnum.metadata,
        '/contracts/parent-1/wallets/wallet-1/overview/metadata',
      ],
      [
        'contract',
        WalletOverviewSectionsEnum.walletOverview,
        '/contracts/parent-1/wallets/wallet-1/overview/wallet-overview',
      ],
    ])('WHEN the %s entry targets %s THEN builds the section path', (owner, section, expected) => {
      expect(WALLET_DETAILS_CONFIG[owner].buildWalletSectionPath({ ...PATH_PARAMS, section })).toBe(
        expected,
      )
    })
  })

  describe('GIVEN buildCreditAllocationPath', () => {
    it.each<[WalletOwner, WalletDetailsTabsOptionsEnum | undefined, string]>([
      [
        'plan',
        undefined,
        '/plan-pricing/parent-1/wallets/wallet-1/credit-allocations/allocation-1',
      ],
      [
        'plan',
        WalletDetailsTabsOptionsEnum.activityLogs,
        '/plan-pricing/parent-1/wallets/wallet-1/credit-allocations/allocation-1/activity-logs',
      ],
      [
        'contract',
        undefined,
        '/contracts/parent-1/wallets/wallet-1/credit-allocations/allocation-1',
      ],
      [
        'contract',
        WalletDetailsTabsOptionsEnum.activityLogs,
        '/contracts/parent-1/wallets/wallet-1/credit-allocations/allocation-1/activity-logs',
      ],
    ])('WHEN the %s entry has the %s tab THEN builds the path', (owner, tab, expected) => {
      expect(
        WALLET_DETAILS_CONFIG[owner].buildCreditAllocationPath({
          ...PATH_PARAMS,
          creditAllocationId: 'allocation-1',
          tab,
        }),
      ).toBe(expected)
    })
  })

  describe('GIVEN buildWalletAlertPath', () => {
    it.each<[WalletOwner, string]>([
      ['plan', '/plan-pricing/parent-1/wallets/wallet-1/alerts/alert-1'],
      ['contract', '/contracts/parent-1/wallets/wallet-1/alerts/alert-1'],
    ])('WHEN the %s entry THEN builds the alert path', (owner, expected) => {
      expect(
        WALLET_DETAILS_CONFIG[owner].buildWalletAlertPath({ ...PATH_PARAMS, alertId: 'alert-1' }),
      ).toBe(expected)
    })
  })

  describe('GIVEN buildParentWalletsPath', () => {
    it.each<[WalletOwner, string]>([
      ['plan', '/plan-pricing/parent-1/overview/wallets'],
      ['contract', '/contracts/parent-1/overview/wallets'],
    ])('WHEN the %s entry THEN builds the parent wallets section path', (owner, expected) => {
      expect(WALLET_DETAILS_CONFIG[owner].buildParentWalletsPath('parent-1')).toBe(expected)
    })
  })

  describe('GIVEN the owner specific settings', () => {
    it.each<[WalletOwner, ResourceTypeEnum, keyof TMembershipPermissions, string]>([
      ['plan', ResourceTypeEnum.PlanWallet, 'plansUpdate', '/plan-pricing'],
      ['contract', ResourceTypeEnum.ContractWallet, 'contractsUpdate', '/contracts'],
    ])(
      'WHEN the %s entry THEN exposes its resource type, update permission and root path',
      (owner, resourceType, permission, rootPath) => {
        const config = WALLET_DETAILS_CONFIG[owner]

        expect(config.activityLogResourceType).toBe(resourceType)
        expect(config.updatePermission).toBe(permission)
        expect(config.rootPath).toBe(rootPath)
      },
    )
  })
})
