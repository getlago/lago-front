import { act, render as rtlRender, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderProvider } from '~/components/MainHeader/MainHeaderContext'
import {
  ACTIONS_BLOCK_TEST_ID,
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { MANAGED_IN_PRODUCTION_ALERT_TEST_ID } from '~/components/sandbox/ManagedInProductionAlert'
import { AllTheProviders } from '~/test-utils'

import RoleDetails, {
  ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID,
  ROLE_DETAILS_DELETE_ACTION_TEST_ID,
  ROLE_DETAILS_DUPLICATE_ACTION_TEST_ID,
  ROLE_DETAILS_EDIT_ACTION_TEST_ID,
} from '../RoleDetails'

const MEMBERS_COUNT_TEST_VALUE = 3

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

const mockHasOrganizationPremiumAddon = jest.fn()
const mockUseSandbox = jest.fn()
// useRoleDetails derives these from the rolesCreate, rolesUpdate and rolesDelete permissions
let mockRolePermissions = { canBeDuplicated: true, canBeEdited: true, canBeDeleted: true }
let mockDeniedPermissions: string[] = []

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: (permissions: string[]) =>
      !permissions.some((permission) => mockDeniedPermissions.includes(permission)),
  }),
}))

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => mockUseSandbox(),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasOrganizationPremiumAddon: mockHasOrganizationPremiumAddon,
  }),
}))

const RoleDetailsWithHeader = () => (
  <>
    <MainHeader />
    <RoleDetails />
  </>
)

const render = (ui: React.ReactElement, useParams: Record<string, string> = { roleId: '1' }) =>
  rtlRender(ui, {
    wrapper: ({ children }) => (
      <AllTheProviders useParams={useParams}>
        <MainHeaderProvider>{children}</MainHeaderProvider>
      </AllTheProviders>
    ),
  })

const mockMemberships = Array.from({ length: MEMBERS_COUNT_TEST_VALUE }, (_, i) => ({
  id: `member-${i}`,
}))

jest.mock('../../hooks/useRolePermissionsGroups', () => ({
  useRolePermissionsGroups: () => ({ groups: [], displayedPermissions: [], isLoading: false }),
}))

jest.mock('../../hooks/useRoleDetails', () => ({
  useRoleDetails: () => ({
    role: {
      id: '1',
      name: 'custom-role',
      code: 'custom-role-code',
      description: 'A custom role description',
      admin: false,
      grantable: true,
      memberships: mockMemberships,
      permissions: ['PlansView'],
    },
    isLoadingRole: false,
    isSystem: false,
    ...mockRolePermissions,
  }),
}))

jest.mock('~/hooks/useRoleDisplayInformation', () => ({
  useRoleDisplayInformation: () => ({
    getDisplayName: (role: { name: string } | undefined) => role?.name || '',
    getDisplayDescription: (role: { description: string } | undefined) => role?.description || '',
  }),
}))

jest.mock('../../hooks/useRoleActions', () => ({
  useRoleActions: () => ({
    navigateToDuplicate: jest.fn(),
    navigateToEdit: jest.fn(),
  }),
}))

jest.mock(
  '~/pages/settings/teamAndSecurity/roles/common/rolePermissionsForm/RolePermissionsForm',
  () => ({
    __esModule: true,
    default: function MockRolePermissionsForm() {
      return <div data-testid="role-permissions-form">Permissions Form</div>
    },
  }),
)

describe('RoleDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasOrganizationPremiumAddon.mockReturnValue(true)
    mockUseSandbox.mockReturnValue({ isSandbox: false, productionPath: null })
    mockRolePermissions = { canBeDuplicated: true, canBeEdited: true, canBeDeleted: true }
    mockDeniedPermissions = []
  })

  describe('GIVEN the role details page is rendered', () => {
    describe('WHEN the role data is loaded', () => {
      it('THEN should display the role name in the header', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        const viewName = screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)

        expect(viewName.length).toBeGreaterThan(0)
        expect(viewName[0]).toHaveTextContent('custom-role')
      })

      it('THEN should display the role code as metadata', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        const metadata = screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)

        expect(metadata.length).toBeGreaterThan(0)
        expect(metadata[0]).toHaveTextContent('custom-role-code')
      })

      it('THEN should display the role description', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        expect(screen.getByText('A custom role description')).toBeInTheDocument()
      })

      it('THEN should display the actions block', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        const actionsBlock = screen.getAllByTestId(ACTIONS_BLOCK_TEST_ID)

        expect(actionsBlock.length).toBeGreaterThan(0)
      })
    })
  })

  describe('GIVEN the user has premium addon', () => {
    beforeEach(() => {
      mockHasOrganizationPremiumAddon.mockReturnValue(true)
    })

    describe('WHEN clicking the actions dropdown', () => {
      it('THEN should show duplicate, edit, and delete actions', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        const dropdownButton = screen.getAllByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)[0]

        await userEvent.click(dropdownButton)

        expect(screen.getByTestId(ROLE_DETAILS_DUPLICATE_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(ROLE_DETAILS_EDIT_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.getByTestId(ROLE_DETAILS_DELETE_ACTION_TEST_ID)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the roleId is missing from params', () => {
    it('THEN should display "Role ID is missing"', async () => {
      await act(() => render(<RoleDetailsWithHeader />, {}))

      expect(screen.getByText('Role ID is missing')).toBeInTheDocument()
    })
  })

  describe('GIVEN the role has members', () => {
    it('THEN should render members count with link', async () => {
      await act(() => render(<RoleDetailsWithHeader />))

      expect(screen.getByText(String(MEMBERS_COUNT_TEST_VALUE))).toBeInTheDocument()
    })
  })

  describe('GIVEN the user does not have premium addon', () => {
    beforeEach(() => {
      mockHasOrganizationPremiumAddon.mockReturnValue(false)
    })

    describe('WHEN clicking the actions dropdown', () => {
      it('THEN should show only the duplicate action', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        const dropdownButton = screen.getAllByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)[0]

        await userEvent.click(dropdownButton)

        expect(screen.getByTestId(ROLE_DETAILS_DUPLICATE_ACTION_TEST_ID)).toBeInTheDocument()
        expect(screen.queryByTestId(ROLE_DETAILS_EDIT_ACTION_TEST_ID)).not.toBeInTheDocument()
        expect(screen.queryByTestId(ROLE_DETAILS_DELETE_ACTION_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the member does not have the rolesCreate permission', () => {
      beforeEach(() => {
        mockRolePermissions = { canBeDuplicated: false, canBeEdited: false, canBeDeleted: false }
      })

      it('THEN should show no actions dropdown, as the duplicate upsell is its only item', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        expect(screen.queryByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the user has premium addon', () => {
    const ROLE_ACTIONS = [
      ['duplicate', ROLE_DETAILS_DUPLICATE_ACTION_TEST_ID],
      ['edit', ROLE_DETAILS_EDIT_ACTION_TEST_ID],
      ['delete', ROLE_DETAILS_DELETE_ACTION_TEST_ID],
    ]

    beforeEach(() => {
      mockHasOrganizationPremiumAddon.mockReturnValue(true)
    })

    describe('WHEN the member has the rolesCreate, rolesUpdate and rolesDelete permissions', () => {
      it.each(ROLE_ACTIONS)('THEN should enable the %s action', async (_, testId) => {
        await act(() => render(<RoleDetailsWithHeader />))

        await userEvent.click(screen.getAllByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)[0])

        expect(screen.getByTestId(testId)).toBeEnabled()
      })
    })

    describe('WHEN the member has none of the rolesCreate, rolesUpdate and rolesDelete permissions', () => {
      beforeEach(() => {
        mockRolePermissions = { canBeDuplicated: false, canBeEdited: false, canBeDeleted: false }
        mockDeniedPermissions = ['rolesCreate', 'rolesUpdate', 'rolesDelete']
      })

      it('THEN should show no actions dropdown', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        expect(screen.queryByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the member can delete roles but the role is still assigned', () => {
      beforeEach(() => {
        mockRolePermissions = { canBeDuplicated: true, canBeEdited: true, canBeDeleted: false }
      })

      it('THEN should keep the delete action, disabled', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        await userEvent.click(screen.getAllByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)[0])

        expect(screen.getByTestId(ROLE_DETAILS_DELETE_ACTION_TEST_ID)).toBeDisabled()
      })
    })
  })

  describe('GIVEN the organization is a sandbox', () => {
    beforeEach(() => {
      mockUseSandbox.mockReturnValue({ isSandbox: true, productionPath: '/acme/' })
      mockHasOrganizationPremiumAddon.mockReturnValue(true)
    })

    describe('WHEN the member has the rolesCreate, rolesUpdate and rolesDelete permissions', () => {
      it.each([
        ['duplicate', ROLE_DETAILS_DUPLICATE_ACTION_TEST_ID],
        ['edit', ROLE_DETAILS_EDIT_ACTION_TEST_ID],
        ['delete', ROLE_DETAILS_DELETE_ACTION_TEST_ID],
      ])('THEN should enable the %s action', async (_, testId) => {
        await act(() => render(<RoleDetailsWithHeader />))

        await userEvent.click(screen.getAllByTestId(ROLE_DETAILS_ACTIONS_DROPDOWN_TEST_ID)[0])

        expect(screen.getByTestId(testId)).toBeEnabled()
      })

      it('THEN should not display the managed in production alert', async () => {
        await act(() => render(<RoleDetailsWithHeader />))

        expect(screen.queryByTestId(MANAGED_IN_PRODUCTION_ALERT_TEST_ID)).not.toBeInTheDocument()
      })
    })
  })
})
