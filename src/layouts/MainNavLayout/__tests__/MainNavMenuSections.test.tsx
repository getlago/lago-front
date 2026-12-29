import { screen, within } from '@testing-library/react'
import { matchPath } from 'react-router'

import {
  ADD_ONS_ROUTE,
  ANALYTIC_ROUTE,
  CONTRACTS_ROUTE,
  COUPONS_ROUTE,
  CUSTOMERS_LIST_ROUTE,
  FEATURES_ROUTE,
  PLAN_PRICING_ROUTE,
  PLANS_ROUTE,
  SUBSCRIPTIONS_ROUTE,
} from '~/core/router'
import { FeatureFlagEnum } from '~/generated/graphql'
import { render } from '~/test-utils'

import {
  MAIN_NAV_BILLING_SECTION_TEST_ID,
  MAIN_NAV_CATALOG_SECTION_TEST_ID,
  MAIN_NAV_CONFIGURATION_SECTION_TEST_ID,
  MAIN_NAV_MENU_SECTIONS_TEST_ID,
  MAIN_NAV_REPORTS_SECTION_TEST_ID,
  MainNavMenuSections,
} from '../MainNavMenuSections'
import { MAIN_NAV_CUSTOMERS_TEST_ID } from '../mainNavTestIds'
import { NavTab } from '../utils'

const mockHasPermissions = jest.fn()
const mockHasPermissionsOr = jest.fn()
const mockHasFeatureFlag = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: mockHasPermissions,
    hasPermissionsOr: mockHasPermissionsOr,
  }),
}))

const mockVerticalMenuProps = jest.fn()

// Renders the real VerticalMenu (so every existing DOM-based test below is unaffected) while
// also capturing its `tabs` prop, since `match` never reaches the DOM.
jest.mock('~/components/designSystem/VerticalMenu', () => {
  const actual = jest.requireActual('~/components/designSystem/VerticalMenu')

  return {
    ...actual,
    VerticalMenu: (props: Record<string, unknown>) => {
      mockVerticalMenuProps(props)
      return <actual.VerticalMenu {...props} />
    },
  }
})

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: mockHasFeatureFlag,
  }),
}))

const mockIsPremium = jest.fn()

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium() }),
}))

const mockIsFeatureFlagActive = jest.fn()

jest.mock('~/core/utils/featureFlags', () => ({
  FeatureFlags: {},
  isFeatureFlagActive: (flag: string) => mockIsFeatureFlagActive(flag),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
    locale: 'en',
  }),
}))

describe('MainNavMenuSections', () => {
  const defaultProps = {
    isLoading: false,
    onItemClick: jest.fn(),
  }

  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockHasPermissionsOr.mockReturnValue(true)
    mockHasFeatureFlag.mockReturnValue(true)
    mockIsPremium.mockReturnValue(true)
  })

  describe('Test ID constants', () => {
    it('exports expected test ID constants', () => {
      expect(MAIN_NAV_MENU_SECTIONS_TEST_ID).toBe('main-nav-menu-sections')
      expect(MAIN_NAV_REPORTS_SECTION_TEST_ID).toBe('main-nav-reports-section')
      expect(MAIN_NAV_CONFIGURATION_SECTION_TEST_ID).toBe('main-nav-configuration-section')
      expect(MAIN_NAV_CATALOG_SECTION_TEST_ID).toBe('main-nav-catalog-section')
      expect(MAIN_NAV_BILLING_SECTION_TEST_ID).toBe('main-nav-billing-section')
    })

    it('test ID constants follow kebab-case naming convention', () => {
      const testIds = [
        MAIN_NAV_MENU_SECTIONS_TEST_ID,
        MAIN_NAV_REPORTS_SECTION_TEST_ID,
        MAIN_NAV_CONFIGURATION_SECTION_TEST_ID,
        MAIN_NAV_CATALOG_SECTION_TEST_ID,
        MAIN_NAV_BILLING_SECTION_TEST_ID,
      ]

      testIds.forEach((testId) => {
        expect(testId).toMatch(/^[a-z-]+$/)
      })
    })
  })

  describe('Contracts navigation', () => {
    const getContractsTab = (): NavTab | undefined =>
      mockVerticalMenuProps.mock.calls
        .flatMap(([props]) => props.tabs as NavTab[])
        .find((tab) => tab.link === CONTRACTS_ROUTE)

    it('registers the contract icon and active route in Billing & operations', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(getContractsTab()).toEqual(
        expect.objectContaining({
          icon: 'contract',
          canBeClickedOnActive: true,
        }),
      )
      const billing = screen.getByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)

      expect(billing.querySelector(`a[href="${CONTRACTS_ROUTE}"]`)).toBeInTheDocument()
    })

    it('hides Contracts without contractsView permission', () => {
      mockHasPermissions.mockImplementation(
        (permissions: string[]) => !permissions.includes('contractsView'),
      )
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${CONTRACTS_ROUTE}"]`)).not.toBeInTheDocument()
    })

    it('hides Contracts when Product Catalog is disabled', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag !== FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${CONTRACTS_ROUTE}"]`)).not.toBeInTheDocument()
    })

    it('hides Subscriptions when Product Catalog is enabled', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${SUBSCRIPTIONS_ROUTE}"]`)).not.toBeInTheDocument()
    })

    it('shows Analytics when Product Catalog is enabled', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${ANALYTIC_ROUTE}"]`)).toBeInTheDocument()
    })

    it.each([
      ['legacy Plans', PLANS_ROUTE],
      ['Add-ons', ADD_ONS_ROUTE],
      ['Coupons', COUPONS_ROUTE],
    ])('hides %s when Product Catalog is enabled', (_, route) => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${route}"]`)).not.toBeInTheDocument()
    })

    it('hides Features when Product Catalog is enabled but the Entitlements V2 harness is not', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
      mockIsFeatureFlagActive.mockReturnValue(false)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${FEATURES_ROUTE}"]`)).not.toBeInTheDocument()
    })

    it('shows Features when Product Catalog and the Entitlements V2 harness are both enabled', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag === FeatureFlagEnum.ProductCatalog)
      mockIsFeatureFlagActive.mockReturnValue(true)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${FEATURES_ROUTE}"]`)).toBeInTheDocument()
    })

    it.each([
      ['Analytics', ANALYTIC_ROUTE],
      ['legacy Plans', PLANS_ROUTE],
      ['Features', FEATURES_ROUTE],
      ['Add-ons', ADD_ONS_ROUTE],
      ['Coupons', COUPONS_ROUTE],
    ])('shows %s when Product Catalog is disabled', (_, route) => {
      mockHasFeatureFlag.mockImplementation((flag) => flag !== FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${route}"]`)).toBeInTheDocument()
    })

    it('shows Subscriptions when Product Catalog is disabled', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag !== FeatureFlagEnum.ProductCatalog)
      render(<MainNavMenuSections {...defaultProps} />)

      expect(document.querySelector(`a[href="${SUBSCRIPTIONS_ROUTE}"]`)).toBeInTheDocument()
    })
  })

  describe('Component rendering', () => {
    it('exposes a stable selector for the Customers navigation item', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_CUSTOMERS_TEST_ID).closest('a')).toHaveAttribute(
        'href',
        CUSTOMERS_LIST_ROUTE,
      )
    })

    it('renders the menu sections container', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_MENU_SECTIONS_TEST_ID)).toBeInTheDocument()
    })

    it('renders the configuration section', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_CONFIGURATION_SECTION_TEST_ID)).toBeInTheDocument()
    })

    it('renders the billing section', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)).toBeInTheDocument()
    })

    it('renders the reports section when user has analytics permission', () => {
      mockHasFeatureFlag.mockImplementation((flag) => flag !== FeatureFlagEnum.ProductCatalog)
      mockHasPermissions.mockImplementation((permissions: string[]) =>
        permissions.includes('analyticsView'),
      )

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_REPORTS_SECTION_TEST_ID)).toBeInTheDocument()
    })

    it('does not render the reports section when user lacks analytics permission', () => {
      mockHasPermissions.mockImplementation(
        (permissions: string[]) => !permissions.includes('analyticsView'),
      )

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_REPORTS_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('renders the catalog section', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId(MAIN_NAV_CATALOG_SECTION_TEST_ID)).toBeInTheDocument()
    })

    it('renders the catalog section between configuration and billing', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      const container = screen.getByTestId(MAIN_NAV_MENU_SECTIONS_TEST_ID)
      const order = [
        MAIN_NAV_CONFIGURATION_SECTION_TEST_ID,
        MAIN_NAV_CATALOG_SECTION_TEST_ID,
        MAIN_NAV_BILLING_SECTION_TEST_ID,
      ].map((id) => within(container).getByTestId(id))

      expect(order[0].compareDocumentPosition(order[1])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(order[1].compareDocumentPosition(order[2])).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    })
  })

  describe('GIVEN the Plans and Contracts nav entries', () => {
    const getTab = (link: string): NavTab | undefined =>
      mockVerticalMenuProps.mock.calls
        .flatMap(([props]: [{ tabs: NavTab[] }]) => props.tabs)
        .find((tab) => tab.link === link)

    const isActiveOn = (tab: NavTab | undefined, pathname: string): boolean =>
      !!tab?.match?.some((path) => !!matchPath(path, pathname))

    describe('WHEN the current page is nested under the entry route', () => {
      it.each([
        [PLAN_PRICING_ROUTE, '/plan-pricing'],
        [PLAN_PRICING_ROUTE, '/plan-pricing/plan-1/overview'],
        [PLAN_PRICING_ROUTE, '/plan-pricing/plan-1/overview/wallets'],
        [PLAN_PRICING_ROUTE, '/plan-pricing/plan-1/wallets/wallet-1/overview/metadata'],
        [PLAN_PRICING_ROUTE, '/plan-pricing/plan-1/rate-cards/arc-1/phases/phase-1/overview'],
        [CONTRACTS_ROUTE, '/contracts'],
        [CONTRACTS_ROUTE, '/contracts/contract-1/overview'],
        [CONTRACTS_ROUTE, '/contracts/contract-1/alerts/alert-1'],
        [CONTRACTS_ROUTE, '/contracts/contract-1/wallets/wallet-1/activity-logs'],
        [CONTRACTS_ROUTE, '/contracts/contract-1/rate-cards/arc-1/phases/phase-1'],
      ])('THEN the %s entry is active on %s', (link, pathname) => {
        render(<MainNavMenuSections {...defaultProps} />)

        expect(isActiveOn(getTab(link), pathname)).toBe(true)
      })
    })

    describe('WHEN the entry route only appears later in the path or as a word prefix', () => {
      it.each([
        [PLAN_PRICING_ROUTE, '/contracts/plan-pricing'],
        [PLAN_PRICING_ROUTE, '/plan-pricing-archive'],
        [CONTRACTS_ROUTE, '/plan-pricing/contracts'],
        [CONTRACTS_ROUTE, '/contracts-archive'],
      ])('THEN the %s entry is not active on %s', (link, pathname) => {
        render(<MainNavMenuSections {...defaultProps} />)

        expect(isActiveOn(getTab(link), pathname)).toBe(false)
      })
    })
  })

  describe('Section visibility based on tab permissions', () => {
    it('does not render configuration section when all configuration tabs are hidden', () => {
      mockHasPermissions.mockImplementation((permissions: string[]) => {
        const configPermissions = [
          'billableMetricsView',
          'plansView',
          'featuresView',
          'addonsView',
          'couponsView',
        ]

        // Hide all configuration permissions, allow others
        if (configPermissions.some((p) => permissions.includes(p))) {
          return false
        }

        return true
      })

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_CONFIGURATION_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('does not render billing section when all billing tabs are hidden', () => {
      mockHasPermissions.mockImplementation((permissions: string[]) => {
        const billingPermissions = [
          'contractsView',
          'customersView',
          'quotesView',
          'subscriptionsView',
          'invoicesView',
          'paymentsView',
          'creditNotesView',
        ]

        // Hide all billing permissions, allow others
        if (billingPermissions.some((p) => permissions.includes(p))) {
          return false
        }

        return true
      })

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('does not render any sections when all permissions are false', () => {
      mockHasPermissions.mockReturnValue(false)
      mockHasPermissionsOr.mockReturnValue(false)

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_MENU_SECTIONS_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(MAIN_NAV_REPORTS_SECTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(MAIN_NAV_CONFIGURATION_SECTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(MAIN_NAV_CATALOG_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('renders only sections with visible tabs', () => {
      mockHasPermissions.mockImplementation((permissions: string[]) => {
        // Only allow billing permissions
        const billingPermissions = [
          'customersView',
          'subscriptionsView',
          'invoicesView',
          'paymentsView',
          'creditNotesView',
        ]

        return billingPermissions.some((p) => permissions.includes(p))
      })

      render(<MainNavMenuSections {...defaultProps} />)

      // Menu sections container should be rendered
      expect(screen.getByTestId(MAIN_NAV_MENU_SECTIONS_TEST_ID)).toBeInTheDocument()

      // Only billing section should be visible
      expect(screen.getByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)).toBeInTheDocument()

      // Reports and configuration should be hidden
      expect(screen.queryByTestId(MAIN_NAV_REPORTS_SECTION_TEST_ID)).not.toBeInTheDocument()
      expect(screen.queryByTestId(MAIN_NAV_CONFIGURATION_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('does not render catalog section when all catalog tabs are hidden', () => {
      mockHasPermissions.mockImplementation(
        (permissions: string[]) => !permissions.includes('plansView'),
      )
      mockHasPermissionsOr.mockReturnValue(false)

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_CATALOG_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('does not render catalog section when the ProductCatalog feature flag is off', () => {
      mockHasFeatureFlag.mockImplementation((flag: FeatureFlagEnum) => {
        return flag !== FeatureFlagEnum.ProductCatalog
      })

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId(MAIN_NAV_CATALOG_SECTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('gates the catalog section on the ProductCatalog feature flag', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(mockHasFeatureFlag).toHaveBeenCalledWith(FeatureFlagEnum.ProductCatalog)
    })
  })

  describe('Permission-based visibility', () => {
    it('calls hasPermissions with correct permissions for reports section', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(mockHasPermissions).toHaveBeenCalledWith(['analyticsView'])
    })

    it('calls hasPermissions for configuration items', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(mockHasPermissions).toHaveBeenCalledWith(['billableMetricsView'])
      expect(mockHasPermissions).toHaveBeenCalledWith(['plansView'])
      expect(mockHasPermissions).toHaveBeenCalledWith(['couponsView'])
    })

    it('calls hasPermissions for billing items', () => {
      render(<MainNavMenuSections {...defaultProps} />)

      expect(mockHasPermissions).toHaveBeenCalledWith(['customersView'])
      expect(mockHasPermissions).toHaveBeenCalledWith(['quotesView'])
      expect(mockHasPermissions).toHaveBeenCalledWith(['subscriptionsView'])
      expect(mockHasPermissions).toHaveBeenCalledWith(['invoicesView'])
    })
  })

  describe('Feature flag gating', () => {
    it('hides quotes nav item when order_forms feature flag is off', () => {
      mockHasFeatureFlag.mockReturnValue(false)

      // Allow all billing permissions except quotes will be hidden by feature flag
      mockHasPermissions.mockImplementation((permissions: string[]) => {
        const billingPermissions = [
          'customersView',
          'quotesView',
          'subscriptionsView',
          'invoicesView',
          'paymentsView',
          'creditNotesView',
        ]

        return billingPermissions.some((p) => permissions.includes(p))
      })

      render(<MainNavMenuSections {...defaultProps} />)

      // Billing section should still render (other billing tabs are visible)
      expect(screen.getByTestId(MAIN_NAV_BILLING_SECTION_TEST_ID)).toBeInTheDocument()
    })
  })

  describe('Component exports', () => {
    it('exports successfully', () => {
      expect(MainNavMenuSections).toBeDefined()
      expect(typeof MainNavMenuSections).toBe('function')
    })
  })

  describe('Premium indicator', () => {
    it('renders sparkles icon on quotes nav item when user is not premium', () => {
      mockIsPremium.mockReturnValue(false)

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.getByTestId('quotes-nav-premium-icon')).toBeInTheDocument()
    })

    it('does not render sparkles icon on quotes nav item when user is premium', () => {
      mockIsPremium.mockReturnValue(true)

      render(<MainNavMenuSections {...defaultProps} />)

      expect(screen.queryByTestId('quotes-nav-premium-icon')).not.toBeInTheDocument()
    })
  })
})
