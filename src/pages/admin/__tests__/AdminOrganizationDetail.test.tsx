import NiceModal from '@ebay/nice-modal-react'
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'

import { ReasonModalProps } from '~/components/admin/ReasonModal'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { addToast, envGlobalVar } from '~/core/apolloClient'
import {
  AdminDeactivationReasonEnum,
  AdminFeatureTypeEnum,
  AdminOrganizationDeletionRequestStatusEnum,
  AdminOrganizationQuery,
  FeatureFlagEnum,
  OrganizationActivationStatusEnum,
  OrganizationEnvironmentEnum,
  PremiumIntegrationTypeEnum,
} from '~/generated/graphql'
import { render } from '~/test-utils'

import AdminOrganizationDetail, {
  ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_DEACTIVATION_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_RETRY_DELETION_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID,
  ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID,
} from '../AdminOrganizationDetail'
import { useLinkSandboxDialog } from '../adminOrganizationDetail/useLinkSandboxDialog'
import { useRequestDeletionDialog } from '../adminOrganizationDetail/useRequestDeletionDialog'
import { useRetryDeletionDialog } from '../adminOrganizationDetail/useRetryDeletionDialog'

type AdminOrganization = NonNullable<AdminOrganizationQuery['adminOrganization']>
type DeletionRequest = NonNullable<AdminOrganization['deletionRequest']>

const mockToggle = jest.fn()
const mockNavigate = jest.fn()
const mockRefetch = jest.fn()
const mockOpenLinkSandboxDialog = jest.fn()
const mockOpenRequestDeletionDialog = jest.fn()
const mockOpenRetryDeletionDialog = jest.fn()
const mockOpenDeactivateOrganizationDialog = jest.fn()
const mockOpenReactivateOrganizationDialog = jest.fn()

type UseLinkSandboxDialogProps = Parameters<typeof useLinkSandboxDialog>[0]
type UseRequestDeletionDialogProps = Parameters<typeof useRequestDeletionDialog>[0]
type UseRetryDeletionDialogProps = Parameters<typeof useRetryDeletionDialog>[0]

const mockLinkSandboxDialogProps: Partial<UseLinkSandboxDialogProps> = {}
const mockRequestDeletionDialogProps: Partial<UseRequestDeletionDialogProps> = {}
const mockRetryDeletionDialogProps: Partial<UseRetryDeletionDialogProps> = {}
const integration = Object.values(PremiumIntegrationTypeEnum)[0]
const flag = Object.values(FeatureFlagEnum)[0]
const mockOrg: AdminOrganization = {
  id: 'org',
  name: 'Acme',
  email: 'owner@example.com',
  createdAt: '2026-01-01T00:00:00Z',
  premiumIntegrations: [integration],
  featureFlags: [flag],
  environment: OrganizationEnvironmentEnum.Production,
  productionOrganization: null,
  sandboxOrganization: null,
  deletionRequest: null,
  activationStatus: OrganizationActivationStatusEnum.Active,
  deactivationReason: null,
  deactivationNote: null,
  deactivatedAt: null,
  deactivatedByEmail: null,
}
const DEACTIVATED: Partial<AdminOrganization> = {
  activationStatus: OrganizationActivationStatusEnum.Deactivated,
  deactivationReason: AdminDeactivationReasonEnum.Fraud,
  deactivationNote: 'Stolen card reported',
  deactivatedAt: '2026-12-15T10:00:00Z',
  deactivatedByEmail: 'cs@getlago.com',
}
const PENDING_DELETION_REQUEST: DeletionRequest = {
  id: 'deletion-request',
  status: AdminOrganizationDeletionRequestStatusEnum.Pending,
  requestedAt: '2026-12-15T10:30:00Z',
  purgeAt: '2027-03-15T10:30:00Z',
  purgedAt: null,
  failedAt: null,
  lastError: null,
}
const PRODUCTION_LINK = { id: 'production-org', name: 'Acme' }
const SANDBOX_LINK = { id: 'sandbox-org', name: 'Acme Sandbox' }
let mockQuery = { data: { adminOrganization: mockOrg }, loading: false, refetch: mockRefetch }

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAdminOrganizationQuery: () => mockQuery,
  useAdminToggleFeatureMutation: () => [mockToggle],
}))
jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))
jest.mock('~/core/apolloClient', () => {
  const actual = jest.requireActual('~/core/apolloClient')

  return {
    ...actual,
    envGlobalVar: jest.fn(() => actual.envGlobalVar()),
    addToast: jest.fn(),
  }
})
jest.mock('../adminOrganizationDetail/useLinkSandboxDialog', () => ({
  useLinkSandboxDialog: (props: UseLinkSandboxDialogProps) => {
    mockLinkSandboxDialogProps.onLinked = props.onLinked

    return { openLinkSandboxDialog: mockOpenLinkSandboxDialog }
  },
}))
jest.mock('../adminOrganizationDetail/useRequestDeletionDialog', () => ({
  useRequestDeletionDialog: (props: UseRequestDeletionDialogProps) => {
    mockRequestDeletionDialogProps.onRequested = props.onRequested

    return { openRequestDeletionDialog: mockOpenRequestDeletionDialog }
  },
}))
jest.mock('../adminOrganizationDetail/useRetryDeletionDialog', () => ({
  useRetryDeletionDialog: (props: UseRetryDeletionDialogProps) => {
    mockRetryDeletionDialogProps.onRetried = props.onRetried

    return { openRetryDeletionDialog: mockOpenRetryDeletionDialog }
  },
}))
jest.mock('../adminOrganizationDetail/useDeactivateOrganizationDialog', () => ({
  useDeactivateOrganizationDialog: () => ({
    openDeactivateOrganizationDialog: mockOpenDeactivateOrganizationDialog,
  }),
}))
jest.mock('../adminOrganizationDetail/useReactivateOrganizationDialog', () => ({
  useReactivateOrganizationDialog: () => ({
    openReactivateOrganizationDialog: mockOpenReactivateOrganizationDialog,
  }),
}))

const setSelfServeEnabled = (selfServeEnabled: boolean): void => {
  const actualEnv = jest.requireActual('~/core/apolloClient').envGlobalVar()

  jest.mocked(envGlobalVar).mockReturnValue({ ...actualEnv, selfServeEnabled })
}

const toggle = (name: string): void => {
  fireEvent.click(screen.getByRole('checkbox', { name }))
}

const renderWithOrganization = (overrides: Partial<AdminOrganization>): void => {
  mockQuery = {
    data: { adminOrganization: { ...mockOrg, ...overrides } },
    loading: false,
    refetch: mockRefetch,
  }
  render(
    <>
      <MainHeader />
      <AdminOrganizationDetail />
    </>,
    { useParams: { organizationId: 'org' } },
  )
}

describe('AdminOrganizationDetail', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockQuery = { data: { adminOrganization: mockOrg }, loading: false, refetch: mockRefetch }
    setSelfServeEnabled(true)
    mockToggle.mockResolvedValue({ data: { adminToggleFeature: { id: 'change' } } })
    jest.spyOn(NiceModal, 'show').mockResolvedValue(undefined)
  })
  afterEach(() => jest.restoreAllMocks())

  it('resets unsaved changes without sending mutations', async () => {
    render(<AdminOrganizationDetail />, {
      useParams: { organizationId: 'org' },
    })
    expect(screen.getByText('Save changes')).toBeDisabled()
    toggle(integration)
    expect(screen.getByText('Save changes')).toBeEnabled()
    fireEvent.click(screen.getByText('Reset'))
    await waitFor(() => expect(screen.getByText('Save changes')).toBeDisabled())
    expect(mockToggle).not.toHaveBeenCalled()
  })

  it('saves explicit enable and disable states for integrations and flags', async () => {
    render(<AdminOrganizationDetail />, {
      useParams: { organizationId: 'org' },
    })
    const newIntegration = Object.values(PremiumIntegrationTypeEnum)[1]
    const newFlag = Object.values(FeatureFlagEnum)[1]

    for (const key of [integration, newIntegration, `flag-${flag}`, `flag-${newFlag}`]) toggle(key)
    fireEvent.click(screen.getByText('Save changes'))
    const props = jest.mocked(NiceModal.show).mock.calls[0][1] as ReasonModalProps

    await act(() => props.onConfirm('Customer requested upgrade', true))

    expect(mockToggle).toHaveBeenCalledTimes(4)
    for (const [featureKey, enabled, featureType] of [
      [integration, false, AdminFeatureTypeEnum.PremiumIntegration],
      [newIntegration, true, AdminFeatureTypeEnum.PremiumIntegration],
      [flag, false, AdminFeatureTypeEnum.FeatureFlag],
      [newFlag, true, AdminFeatureTypeEnum.FeatureFlag],
    ]) {
      expect(mockToggle).toHaveBeenCalledWith({
        variables: {
          input: {
            organizationId: 'org',
            featureKey,
            enabled,
            featureType,
            reason: 'Customer requested upgrade',
            notifyOrgAdmin: true,
          },
        },
      })
    }
    expect(mockRefetch).toHaveBeenCalledTimes(1)
  })

  it('reports partial failures and refreshes the actual server state', async () => {
    mockToggle.mockRejectedValueOnce(new Error('Failed'))
    render(<AdminOrganizationDetail />, {
      useParams: { organizationId: 'org' },
    })
    toggle(integration)
    toggle(`flag-${flag}`)
    fireEvent.click(screen.getByText('Save changes'))
    const props = jest.mocked(NiceModal.show).mock.calls[0][1] as ReasonModalProps

    await act(() => props.onConfirm('Customer requested upgrade', false))
    expect(mockToggle).toHaveBeenCalledTimes(2)
    expect(addToast).toHaveBeenCalledWith({ severity: 'danger', message: '1 of 2 updates failed.' })
    expect(mockRefetch).toHaveBeenCalledTimes(1)
    expect(screen.getByText('Save changes')).toBeEnabled()
  })
  describe('GIVEN a deployment that does not run self-serve', () => {
    describe('WHEN the page renders', () => {
      it('THEN should not display the environment row', () => {
        setSelfServeEnabled(false)
        renderWithOrganization({})

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a production organization without a sandbox', () => {
    describe('WHEN the page renders', () => {
      beforeEach(() => {
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Production,
          productionOrganization: null,
          sandboxOrganization: null,
        })
      })

      it('THEN should display the production environment', () => {
        expect(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID)).toHaveTextContent(
          'Production',
        )
      })

      it.each([
        ['counterpart link', ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID],
        ['managed by production alert', ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID],
      ])('THEN should not display the %s', (_, testId) => {
        expect(screen.queryByTestId(testId)).not.toBeInTheDocument()
      })

      it('THEN should keep the switches enabled and the save button rendered', () => {
        for (const checkbox of screen.getAllByRole('checkbox')) expect(checkbox).toBeEnabled()
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID),
        ).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a production organization linked to a sandbox', () => {
    beforeEach(() => {
      renderWithOrganization({
        environment: OrganizationEnvironmentEnum.Production,
        productionOrganization: null,
        sandboxOrganization: SANDBOX_LINK,
      })
    })

    describe('WHEN the page renders', () => {
      it('THEN should display the sandbox as the counterpart', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID),
        ).toHaveTextContent(SANDBOX_LINK.name)
      })

      it('THEN should keep the production editing controls', () => {
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID),
        ).not.toBeInTheDocument()
        for (const checkbox of screen.getAllByRole('checkbox')) expect(checkbox).toBeEnabled()
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID),
        ).toBeInTheDocument()
      })
    })

    describe('WHEN clicking the counterpart link', () => {
      it('THEN should open the sandbox admin detail without prepending the org slug', () => {
        fireEvent.click(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID))

        expect(mockNavigate).toHaveBeenCalledWith(`/admin/organizations/${SANDBOX_LINK.id}`, {
          skipSlugPrepend: true,
        })
      })
    })

    describe('WHEN a switch has an unsaved change', () => {
      it('THEN should disable the counterpart link', () => {
        const link = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID)

        expect(link).toBeEnabled()
        toggle(integration)
        expect(link).toBeDisabled()
      })
    })
  })

  describe('GIVEN a sandbox organization linked to its production', () => {
    beforeEach(() => {
      renderWithOrganization({
        environment: OrganizationEnvironmentEnum.Sandbox,
        productionOrganization: PRODUCTION_LINK,
        sandboxOrganization: null,
      })
    })

    describe('WHEN the page renders', () => {
      it('THEN should display the sandbox environment', () => {
        expect(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID)).toHaveTextContent(
          'Sandbox',
        )
      })

      it('THEN should display the production as the counterpart', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID),
        ).toHaveTextContent(PRODUCTION_LINK.name)
      })

      it('THEN should display the managed by production alert', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID),
        ).toBeInTheDocument()
      })

      it('THEN should disable every switch', () => {
        const checkboxes = screen.getAllByRole('checkbox')

        expect(checkboxes).not.toHaveLength(0)
        for (const checkbox of checkboxes) expect(checkbox).toBeDisabled()
      })

      it('THEN should not render the save footer', () => {
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    it('THEN should display the alert without its own button', () => {
      const alert = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID)

      expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
    })

    describe('WHEN clicking the counterpart link', () => {
      it('THEN should open the production admin detail without prepending the org slug', () => {
        fireEvent.click(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID))

        expect(mockNavigate).toHaveBeenCalledWith(`/admin/organizations/${PRODUCTION_LINK.id}`, {
          skipSlugPrepend: true,
        })
      })
    })
  })

  describe('GIVEN a sandbox organization without a linked production', () => {
    describe('WHEN the page renders', () => {
      it('THEN should display the alert without a button and no counterpart link', () => {
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Sandbox,
          productionOrganization: null,
          sandboxOrganization: null,
        })

        const alert = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID)

        expect(within(alert).queryByRole('button')).not.toBeInTheDocument()
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the link a sandbox header action', () => {
    describe('WHEN self-serve is enabled AND the production organization has no counterpart', () => {
      beforeEach(() => {
        setSelfServeEnabled(true)
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Production,
          productionOrganization: null,
          sandboxOrganization: null,
        })
      })

      it('THEN should display the action', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID),
        ).toBeInTheDocument()
      })

      it('THEN should open the link sandbox dialog for this organization on click', () => {
        fireEvent.click(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID))

        expect(mockOpenLinkSandboxDialog).toHaveBeenCalledWith({ id: 'org', name: 'Acme' })
      })

      it('THEN should refetch the organization once the sandbox is linked', () => {
        act(() => mockLinkSandboxDialogProps.onLinked?.())

        expect(mockRefetch).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN self-serve is disabled', () => {
      it('THEN should hide the action', () => {
        setSelfServeEnabled(false)
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Production,
          productionOrganization: null,
          sandboxOrganization: null,
        })

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the organization is already linked', () => {
      it.each([
        [
          'a production organization with a sandbox',
          {
            environment: OrganizationEnvironmentEnum.Production,
            productionOrganization: null,
            sandboxOrganization: SANDBOX_LINK,
          },
        ],
        [
          'a sandbox organization with a production',
          {
            environment: OrganizationEnvironmentEnum.Sandbox,
            productionOrganization: PRODUCTION_LINK,
            sandboxOrganization: null,
          },
        ],
        [
          'a sandbox organization whose production is not returned',
          {
            environment: OrganizationEnvironmentEnum.Sandbox,
            productionOrganization: null,
            sandboxOrganization: null,
          },
        ],
        [
          'a production organization pending deletion',
          {
            environment: OrganizationEnvironmentEnum.Production,
            productionOrganization: null,
            sandboxOrganization: null,
            deletionRequest: PENDING_DELETION_REQUEST,
          },
        ],
      ])('THEN should hide the action for %s', (_, overrides) => {
        setSelfServeEnabled(true)
        renderWithOrganization(overrides)

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the request deletion header action', () => {
    describe('WHEN the production organization has no deletion request', () => {
      it.each([
        ['without a sandbox', null, false],
        ['with a sandbox', SANDBOX_LINK, true],
      ])(
        'THEN should open the request deletion dialog for this organization %s',
        (_, sandboxOrganization, hasSandbox) => {
          renderWithOrganization({
            environment: OrganizationEnvironmentEnum.Production,
            sandboxOrganization,
          })

          const action = screen.getByTestId(
            ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID,
          )

          expect(action).toBeEnabled()
          fireEvent.click(action)
          expect(mockOpenRequestDeletionDialog).toHaveBeenCalledWith({
            id: 'org',
            name: 'Acme',
            hasSandbox,
          })
        },
      )

      it('THEN should refetch the organization once the deletion is requested', () => {
        renderWithOrganization({})

        act(() => mockRequestDeletionDialogProps.onRequested?.())

        expect(mockRefetch).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the production organization already has a deletion request', () => {
      it('THEN should disable the action', () => {
        renderWithOrganization({ deletionRequest: PENDING_DELETION_REQUEST })

        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID),
        ).toBeDisabled()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN should hide the action', () => {
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Sandbox,
          productionOrganization: PRODUCTION_LINK,
        })

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the deletion request block', () => {
    describe('WHEN the organization has no deletion request', () => {
      it('THEN should not display the block', () => {
        renderWithOrganization({})

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the deletion request is pending', () => {
      beforeEach(() => {
        renderWithOrganization({ deletionRequest: PENDING_DELETION_REQUEST })
      })

      it('THEN should display the status, the request date and the purge date', () => {
        const block = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID)

        expect(block).toHaveTextContent('Pending')
        expect(block).toHaveTextContent('Requested onDec 15, 2026 10:30 AM')
        expect(block).toHaveTextContent('Purge scheduled forMar 15, 2027 10:30 AM')
      })

      it('THEN should not display the purged or failed dates nor an error', () => {
        const block = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID)

        expect(block).not.toHaveTextContent('Purged on')
        expect(block).not.toHaveTextContent('Failed on')
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID),
        ).not.toBeInTheDocument()
      })

      it('THEN should not say the request belongs to the production organization', () => {
        expect(
          screen.queryByText(
            'Requested on the production organization: the sandbox is deleted with it.',
          ),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the organization was purged', () => {
      it('THEN should display the purged status and date', () => {
        renderWithOrganization({
          deletionRequest: {
            ...PENDING_DELETION_REQUEST,
            status: AdminOrganizationDeletionRequestStatusEnum.Purged,
            purgedAt: '2027-03-15T11:00:00Z',
          },
        })

        const block = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID)

        expect(block).toHaveTextContent('Purged')
        expect(block).toHaveTextContent('Purged onMar 15, 2027 11:00 AM')
      })
    })

    describe('WHEN the purge failed', () => {
      it('THEN should display the failed status, date and the last error', () => {
        renderWithOrganization({
          deletionRequest: {
            ...PENDING_DELETION_REQUEST,
            status: AdminOrganizationDeletionRequestStatusEnum.Failed,
            failedAt: '2027-03-15T11:00:00Z',
            lastError: { error: 'ActiveRecord::StatementInvalid', message: 'timeout' },
          },
        })

        const block = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID)

        expect(block).toHaveTextContent('Failed')
        expect(block).toHaveTextContent('Failed onMar 15, 2027 11:00 AM')
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID),
        ).toHaveTextContent('"error": "ActiveRecord::StatementInvalid"')
      })

      it('THEN should not display an error block when the API sent no error', () => {
        renderWithOrganization({
          deletionRequest: {
            ...PENDING_DELETION_REQUEST,
            status: AdminOrganizationDeletionRequestStatusEnum.Failed,
            failedAt: '2027-03-15T11:00:00Z',
            lastError: null,
          },
        })

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the purge failed AND the admin retries it', () => {
      beforeEach(() => {
        renderWithOrganization({
          deletionRequest: {
            ...PENDING_DELETION_REQUEST,
            status: AdminOrganizationDeletionRequestStatusEnum.Failed,
            failedAt: '2027-03-15T11:00:00Z',
          },
        })
      })

      it('THEN should open the retry dialog for this deletion request', () => {
        fireEvent.click(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_RETRY_DELETION_BUTTON_TEST_ID))

        expect(mockOpenRetryDeletionDialog).toHaveBeenCalledWith(PENDING_DELETION_REQUEST.id)
      })

      it('THEN should refetch the organization once the deletion is retried', () => {
        act(() => mockRetryDeletionDialogProps.onRetried?.())

        expect(mockRefetch).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the deletion request has not failed', () => {
      it.each([
        AdminOrganizationDeletionRequestStatusEnum.Pending,
        AdminOrganizationDeletionRequestStatusEnum.Purging,
        AdminOrganizationDeletionRequestStatusEnum.Purged,
      ])('THEN should not offer to retry a %s request', (status) => {
        renderWithOrganization({ deletionRequest: { ...PENDING_DELETION_REQUEST, status } })

        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_RETRY_DELETION_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the API sends a status this page does not know yet', () => {
      it('THEN should still render the page with the raw status', () => {
        renderWithOrganization({
          deletionRequest: {
            ...PENDING_DELETION_REQUEST,
            status: 'archived' as AdminOrganizationDeletionRequestStatusEnum,
          },
        })

        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID),
        ).toHaveTextContent('archived')
      })
    })

    describe('WHEN a sandbox returns the deletion request of its production', () => {
      it('THEN should display the request and say it belongs to the production organization', () => {
        renderWithOrganization({
          environment: OrganizationEnvironmentEnum.Sandbox,
          productionOrganization: PRODUCTION_LINK,
          deletionRequest: PENDING_DELETION_REQUEST,
        })

        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID),
        ).toBeInTheDocument()
        expect(
          screen.getByText(
            'Requested on the production organization: the sandbox is deleted with it.',
          ),
        ).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN an active production organization', () => {
    beforeEach(() => renderWithOrganization({}))

    describe('WHEN the page renders', () => {
      it('THEN should show the Active status and no deactivation details', () => {
        expect(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID)).toHaveTextContent(
          'Active',
        )
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATION_TEST_ID),
        ).not.toBeInTheDocument()
      })

      it('THEN should offer Deactivate and not Reactivate', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID),
        ).toBeInTheDocument()
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN clicking Deactivate', () => {
      it('THEN should not open the dialog while the action is turned off', () => {
        const button = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID)

        expect(button).toBeDisabled()

        fireEvent.click(button)

        expect(mockOpenDeactivateOrganizationDialog).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a deactivated production organization', () => {
    beforeEach(() => renderWithOrganization(DEACTIVATED))

    describe('WHEN the page renders', () => {
      it('THEN should show the Deactivated status with the reason, note and author', () => {
        expect(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID)).toHaveTextContent(
          'Deactivated',
        )

        const details = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATION_TEST_ID)

        expect(details).toHaveTextContent('Fraud')
        expect(details).toHaveTextContent('Stolen card reported')
        expect(details).toHaveTextContent('cs@getlago.com')
      })

      it('THEN should offer Reactivate and not Deactivate', () => {
        expect(
          screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID),
        ).toBeInTheDocument()
        expect(
          screen.queryByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN clicking Reactivate', () => {
      it('THEN should not open the dialog while the action is turned off', () => {
        const button = screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID)

        expect(button).toBeDisabled()

        fireEvent.click(button)

        expect(mockOpenReactivateOrganizationDialog).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN an organization waiting for a payment method', () => {
    it('THEN should show that status and offer Deactivate', () => {
      renderWithOrganization({
        activationStatus: OrganizationActivationStatusEnum.PendingPaymentMethod,
      })

      expect(screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID)).toHaveTextContent(
        'Waiting for payment method',
      )
      expect(
        screen.getByTestId(ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID),
      ).toBeInTheDocument()
    })
  })

  describe('GIVEN the activation controls on other organizations', () => {
    it.each([
      [
        'a sandbox',
        () =>
          renderWithOrganization({
            environment: OrganizationEnvironmentEnum.Sandbox,
            productionOrganization: PRODUCTION_LINK,
          }),
      ],
      [
        'a deployment without self-serve',
        () => {
          setSelfServeEnabled(false)
          renderWithOrganization({})
        },
      ],
    ])('THEN should show no status and no activation button on %s', (_, renderPage) => {
      renderPage()

      for (const testId of [
        ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID,
        ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID,
        ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID,
      ]) {
        expect(screen.queryByTestId(testId)).not.toBeInTheDocument()
      }
    })
  })
})
