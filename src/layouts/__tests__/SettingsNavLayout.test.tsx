import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { EventsStoreEnum, FeatureFlagEnum, GetBillingEntitiesDocument } from '~/generated/graphql'
import { BillingPageGate } from '~/hooks/useBillingPageGate'
import { TMembershipPermissions } from '~/hooks/usePermissions'
import { render } from '~/test-utils'

import SettingsNavLayout, { SETTINGS_NAV_BACK_BUTTON_TEST_ID } from '../SettingsNavLayout'

const mockPermissions = new Set<keyof TMembershipPermissions>()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: (permissions: Array<keyof TMembershipPermissions>) =>
      permissions.every((permission) => mockPermissions.has(permission)),
  }),
}))

const mockFeatureFlags = new Set<FeatureFlagEnum>()
let mockEventsStore = EventsStoreEnum.Clickhouse

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: { canCreateBillingEntity: false, eventsStore: mockEventsStore },
    hasFeatureFlag: (flag: FeatureFlagEnum) => mockFeatureFlags.has(flag),
  }),
}))

let mockBillingPageGate: BillingPageGate = { status: 'refused', reason: 'organization' }

jest.mock('~/hooks/useBillingPageGate', () => ({
  useBillingPageGate: () => mockBillingPageGate,
}))

jest.mock('~/hooks/core/useLocationHistory', () => ({
  useLocationHistory: () => ({ goBack: jest.fn() }),
}))

jest.mock('~/components/dialogs/PremiumWarningDialog', () => ({
  usePremiumWarningDialog: () => ({ open: jest.fn() }),
}))

const renderSettings = () =>
  render(<SettingsNavLayout />, {
    useParams: { organizationSlug: 'acme' },
    mocks: [
      {
        request: { query: GetBillingEntitiesDocument, variables: {} },
        result: { data: { billingEntities: { collection: [] } } },
      },
    ],
  })

describe('SettingsNavLayout', () => {
  const originalScrollTo = HTMLElement.prototype.scrollTo

  beforeAll(() => {
    HTMLElement.prototype.scrollTo = jest.fn()
  })

  afterAll(() => {
    HTMLElement.prototype.scrollTo = originalScrollTo
  })

  beforeEach(() => {
    mockPermissions.clear()
    mockFeatureFlags.clear()
    mockBillingPageGate = { status: 'refused', reason: 'organization' }
    window.history.replaceState({}, '', '/acme/settings/general')
  })

  it('renders the settings navigation without links for restricted sections', () => {
    renderSettings()

    expect(screen.getByTestId(SETTINGS_NAV_BACK_BUTTON_TEST_ID)).toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it.each<{ permission: keyof TMembershipPermissions; name: string; path: string }>([
    { permission: 'organizationView', name: 'General', path: '/settings/general' },
    {
      permission: 'organizationIntegrationsView',
      name: 'Integrations',
      path: '/settings/integrations/lago',
    },
    {
      permission: 'organizationInvoicesView',
      name: 'Invoices',
      path: '/settings/invoice-sections',
    },
    {
      permission: 'dunningCampaignsView',
      name: 'Dunning',
      path: '/settings/dunnings',
    },
    { permission: 'organizationTaxesView', name: 'Taxes', path: '/settings/taxes' },
  ])('shows only $name when $permission is granted', ({ permission, name, path }) => {
    mockPermissions.add(permission)
    renderSettings()

    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', `/acme${path}`)
  })

  it.each<keyof TMembershipPermissions>([
    'organizationMembersView',
    'rolesView',
    'authenticationMethodsView',
    'securityLogsView',
  ])('shows Team & Security with only %s access', (permission) => {
    mockPermissions.add(permission)
    renderSettings()

    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Team & Security' })).toHaveAttribute(
      'href',
      '/acme/settings/team-and-security',
    )
  })

  it('shows Governance when the account tree flag and the view permission are granted', () => {
    mockFeatureFlags.add(FeatureFlagEnum.AccountTree)
    mockPermissions.add('usageAttributionTypesView')
    renderSettings()

    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Governance' })).toHaveAttribute(
      'href',
      '/acme/settings/governance',
    )
  })

  it('hides Governance when the account tree flag is missing', () => {
    mockPermissions.add('usageAttributionTypesView')
    renderSettings()

    expect(screen.queryByRole('link', { name: 'Governance' })).not.toBeInTheDocument()
  })

  it('hides Governance when the organization events are stored in Postgres', () => {
    mockFeatureFlags.add(FeatureFlagEnum.AccountTree)
    mockPermissions.add('usageAttributionTypesView')
    mockEventsStore = EventsStoreEnum.Postgres
    renderSettings()

    expect(screen.queryByRole('link', { name: 'Governance' })).not.toBeInTheDocument()

    mockEventsStore = EventsStoreEnum.Clickhouse
  })

  it('hides Governance when the view permission is missing', () => {
    mockFeatureFlags.add(FeatureFlagEnum.AccountTree)
    renderSettings()

    expect(screen.queryByRole('link', { name: 'Governance' })).not.toBeInTheDocument()
  })

  it('shows Dunning when the product catalog flag is off and the view permission is granted', () => {
    mockPermissions.add('dunningCampaignsView')
    renderSettings()

    expect(screen.getByRole('link', { name: 'Dunning' })).toBeInTheDocument()
  })

  it('hides Dunning when the product catalog flag is on', () => {
    mockFeatureFlags.add(FeatureFlagEnum.ProductCatalog)
    mockPermissions.add('dunningCampaignsView')
    renderSettings()

    expect(screen.queryByRole('link', { name: 'Dunning' })).not.toBeInTheDocument()
  })

  it('keeps the other sections visible when the product catalog flag is on', () => {
    mockFeatureFlags.add(FeatureFlagEnum.ProductCatalog)
    mockPermissions.add('dunningCampaignsView')
    mockPermissions.add('organizationTaxesView')
    renderSettings()

    expect(screen.getByRole('link', { name: 'Taxes' })).toBeInTheDocument()
  })

  it.each<BillingPageGate>([{ status: 'allowed' }, { status: 'unavailable', retry: jest.fn() }])(
    'shows Billing when the billing page gate is $status',
    (gate) => {
      mockBillingPageGate = gate
      renderSettings()

      expect(screen.getAllByRole('link')).toHaveLength(1)
      expect(screen.getByRole('link', { name: 'Billing' })).toHaveAttribute(
        'href',
        '/acme/settings/billing/plan',
      )
    },
  )

  it.each<BillingPageGate>([{ status: 'loading' }, { status: 'refused', reason: 'organization' }])(
    'hides Billing when the billing page gate is $status',
    (gate) => {
      mockBillingPageGate = gate
      renderSettings()

      expect(screen.queryByRole('link', { name: 'Billing' })).not.toBeInTheDocument()
    },
  )

  it('navigates to taxes in the organization from the URL', async () => {
    mockPermissions.add('organizationTaxesView')
    renderSettings()

    await userEvent.click(screen.getByRole('link', { name: 'Taxes' }))

    expect(window.location.pathname).toBe('/acme/settings/taxes')
  })
})
