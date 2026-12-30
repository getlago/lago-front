import { generatePath } from 'react-router'

import {
  CatalogPlanOverviewSectionsEnum,
  ContractOverviewSectionsEnum,
  WalletDetailsTabsOptionsEnum,
  WalletOverviewSectionsEnum,
} from '~/core/constants/tabsOptions'
import {
  CATALOG_PLAN_DETAILS_SECTION_ROUTE,
  CATALOG_PLAN_WALLET_ALERT_DETAILS_ROUTE,
  CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE,
  CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE,
  CATALOG_PLAN_WALLET_DETAILS_ROUTE,
  CATALOG_PLAN_WALLET_DETAILS_SECTION_ROUTE,
  CATALOG_PLAN_WALLET_DETAILS_TAB_ROUTE,
  CONTRACT_DETAILS_SECTION_ROUTE,
  CONTRACT_WALLET_ALERT_DETAILS_ROUTE,
  CONTRACT_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE,
  CONTRACT_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE,
  CONTRACT_WALLET_DETAILS_ROUTE,
  CONTRACT_WALLET_DETAILS_SECTION_ROUTE,
  CONTRACT_WALLET_DETAILS_TAB_ROUTE,
  CONTRACTS_ROUTE,
  PLAN_PRICING_ROUTE,
} from '~/core/router'
import { ResourceTypeEnum } from '~/generated/graphql'
import { TMembershipPermissions } from '~/hooks/usePermissions'

import { WalletOwner } from './types'

type WalletPathParams = {
  parentId: string
  walletId: string
  tab?: WalletDetailsTabsOptionsEnum
}

type WalletSectionPathParams = {
  parentId: string
  walletId: string
  section: WalletOverviewSectionsEnum
}

type CreditAllocationPathParams = WalletPathParams & { creditAllocationId: string }

type WalletAlertPathParams = { parentId: string; walletId: string; alertId: string }

type WalletMetadataCopyKeys = {
  subtitle: string
  emptyStateSubtitle: string
  drawerDescription: string
}

type WalletDetailsConfig = {
  rootLabelKey: string
  rootPath: string
  activityLogResourceType: ResourceTypeEnum
  creditAllocationActivityLogResourceType: ResourceTypeEnum
  updatePermission: keyof TMembershipPermissions
  metadataCopyKeys: WalletMetadataCopyKeys
  buildParentWalletsPath: (parentId: string) => string
  buildWalletPath: (params: WalletPathParams) => string
  buildWalletSectionPath: (params: WalletSectionPathParams) => string
  buildCreditAllocationPath: (params: CreditAllocationPathParams) => string
  buildWalletAlertPath: (params: WalletAlertPathParams) => string
}

export const WALLET_DETAILS_CONFIG: Record<WalletOwner, WalletDetailsConfig> = {
  plan: {
    rootLabelKey: 'text_62442e40cea25600b0b6d85a',
    rootPath: PLAN_PRICING_ROUTE,
    activityLogResourceType: ResourceTypeEnum.PlanWallet,
    creditAllocationActivityLogResourceType: ResourceTypeEnum.PlanWalletCreditAllocation,
    updatePermission: 'plansUpdate',
    metadataCopyKeys: {
      subtitle: 'text_17980240029565oqck0xini0',
      emptyStateSubtitle: 'text_1798024002956rm24h6ymt91',
      drawerDescription: 'text_1798024002957ysyzx7jh7s8',
    },
    buildParentWalletsPath: (parentId) =>
      generatePath(CATALOG_PLAN_DETAILS_SECTION_ROUTE, {
        catalogPlanId: parentId,
        section: CatalogPlanOverviewSectionsEnum.wallets,
      }),
    buildWalletPath: ({ parentId, walletId, tab }) => {
      if (!tab) {
        return generatePath(CATALOG_PLAN_WALLET_DETAILS_ROUTE, {
          catalogPlanId: parentId,
          walletId,
        })
      }

      return generatePath(CATALOG_PLAN_WALLET_DETAILS_TAB_ROUTE, {
        catalogPlanId: parentId,
        walletId,
        tab,
      })
    },
    buildWalletSectionPath: ({ parentId, walletId, section }) =>
      generatePath(CATALOG_PLAN_WALLET_DETAILS_SECTION_ROUTE, {
        catalogPlanId: parentId,
        walletId,
        section,
      }),
    buildCreditAllocationPath: ({ parentId, walletId, creditAllocationId, tab }) => {
      const params = { catalogPlanId: parentId, walletId, creditAllocationId }

      if (!tab) return generatePath(CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE, params)

      return generatePath(CATALOG_PLAN_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE, {
        ...params,
        tab,
      })
    },
    buildWalletAlertPath: ({ parentId, walletId, alertId }) =>
      generatePath(CATALOG_PLAN_WALLET_ALERT_DETAILS_ROUTE, {
        catalogPlanId: parentId,
        walletId,
        alertId,
      }),
  },
  contract: {
    rootLabelKey: 'text_17894894166553ysarr965xr',
    rootPath: CONTRACTS_ROUTE,
    activityLogResourceType: ResourceTypeEnum.ContractWallet,
    creditAllocationActivityLogResourceType: ResourceTypeEnum.ContractWalletCreditAllocation,
    updatePermission: 'contractsUpdate',
    metadataCopyKeys: {
      subtitle: 'text_17980240029575xepcbsd5ee',
      emptyStateSubtitle: 'text_17980240029573pj0uyt62si',
      drawerDescription: 'text_1798024002957p1foqvw8zlv',
    },
    buildParentWalletsPath: (parentId) =>
      generatePath(CONTRACT_DETAILS_SECTION_ROUTE, {
        id: parentId,
        section: ContractOverviewSectionsEnum.wallets,
      }),
    buildWalletPath: ({ parentId, walletId, tab }) => {
      if (!tab) {
        return generatePath(CONTRACT_WALLET_DETAILS_ROUTE, { id: parentId, walletId })
      }

      return generatePath(CONTRACT_WALLET_DETAILS_TAB_ROUTE, { id: parentId, walletId, tab })
    },
    buildWalletSectionPath: ({ parentId, walletId, section }) =>
      generatePath(CONTRACT_WALLET_DETAILS_SECTION_ROUTE, { id: parentId, walletId, section }),
    buildCreditAllocationPath: ({ parentId, walletId, creditAllocationId, tab }) => {
      const params = { id: parentId, walletId, creditAllocationId }

      if (!tab) return generatePath(CONTRACT_WALLET_CREDIT_ALLOCATION_DETAILS_ROUTE, params)

      return generatePath(CONTRACT_WALLET_CREDIT_ALLOCATION_DETAILS_TAB_ROUTE, { ...params, tab })
    },
    buildWalletAlertPath: ({ parentId, walletId, alertId }) =>
      generatePath(CONTRACT_WALLET_ALERT_DETAILS_ROUTE, { id: parentId, walletId, alertId }),
  },
}
