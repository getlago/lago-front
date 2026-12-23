import { gql } from '@apollo/client'
import NiceModal from '@ebay/nice-modal-react'
import { useEffect, useMemo, useState } from 'react'
import { generatePath, useParams } from 'react-router'

import { REASON_MODAL_NAME } from '~/components/admin/const'
import { ReasonModalProps } from '~/components/admin/ReasonModal'
import { Alert } from '~/components/designSystem/Alert'
import { Button } from '~/components/designSystem/Button'
import { Spinner } from '~/components/designSystem/Spinner'
import { Status, StatusType } from '~/components/designSystem/Status'
import { Typography } from '~/components/designSystem/Typography'
import { Switch } from '~/components/form/Switch/Switch'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { addToast, envGlobalVar } from '~/core/apolloClient'
import {
  ADMIN_ORGANIZATION_DETAIL_ROUTE,
  ADMIN_ORGANIZATIONS_ROUTE,
  useNavigate,
} from '~/core/router'
import { DateFormat, intlFormatDateTime } from '~/core/timezone'
import {
  AdminFeatureTypeEnum,
  AdminOrganizationActivationFragmentDoc,
  AdminOrganizationDeletionRequestStatusEnum,
  FeatureFlagEnum,
  OrganizationActivationStatusEnum,
  OrganizationEnvironmentEnum,
  PremiumIntegrationTypeEnum,
  useAdminOrganizationQuery,
  useAdminToggleFeatureMutation,
} from '~/generated/graphql'

import { DEACTIVATION_REASONS } from './adminOrganizationDetail/deactivationReasons'
import { useDeactivateOrganizationDialog } from './adminOrganizationDetail/useDeactivateOrganizationDialog'
import { useLinkSandboxDialog } from './adminOrganizationDetail/useLinkSandboxDialog'
import { useReactivateOrganizationDialog } from './adminOrganizationDetail/useReactivateOrganizationDialog'
import { useRequestDeletionDialog } from './adminOrganizationDetail/useRequestDeletionDialog'
import { useRetryDeletionDialog } from './adminOrganizationDetail/useRetryDeletionDialog'

gql`
  query AdminOrganization($organizationId: ID!) {
    adminOrganization(organizationId: $organizationId) {
      id
      name
      email
      createdAt
      premiumIntegrations
      featureFlags
      environment
      productionOrganization {
        id
        name
      }
      sandboxOrganization {
        id
        name
      }
      deletionRequest {
        id
        status
        requestedAt
        purgeAt
        purgedAt
        failedAt
        lastError
      }
      ...AdminOrganizationActivation
    }
  }

  mutation AdminToggleFeature($input: AdminToggleFeatureInput!) {
    adminToggleFeature(input: $input) {
      id
    }
  }

  ${AdminOrganizationActivationFragmentDoc}
`

const KNOWN_PREMIUM_INTEGRATIONS = Object.values(PremiumIntegrationTypeEnum)
const KNOWN_FEATURE_FLAGS = Object.values(FeatureFlagEnum)

export const ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID = 'admin-organization-detail-environment'
export const ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID =
  'admin-organization-detail-counterpart-link'
export const ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID =
  'admin-organization-detail-managed-by-production'
export const ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID =
  'admin-organization-detail-link-sandbox-button'
export const ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID = 'admin-organization-detail-save-button'
export const ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID = 'admin-organization-detail-status'
export const ADMIN_ORGANIZATION_DETAIL_DEACTIVATION_TEST_ID =
  'admin-organization-detail-deactivation'
const ORGANIZATION_ACTIVATION_ACTIONS_ENABLED = false

export const ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID =
  'admin-organization-detail-deactivate-button'
export const ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID =
  'admin-organization-detail-reactivate-button'

const ACTIVATION_STATUSES: Record<
  OrganizationActivationStatusEnum,
  { label: string; type: StatusType }
> = {
  [OrganizationActivationStatusEnum.Active]: { label: 'Active', type: StatusType.success },
  [OrganizationActivationStatusEnum.PendingPaymentMethod]: {
    label: 'Waiting for payment method',
    type: StatusType.default,
  },
  [OrganizationActivationStatusEnum.Deactivated]: {
    label: 'Deactivated',
    type: StatusType.danger,
  },
}

export const ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID =
  'admin-organization-detail-request-deletion-button'
export const ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID =
  'admin-organization-detail-deletion-request'
export const ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID =
  'admin-organization-detail-deletion-error'
export const ADMIN_ORGANIZATION_DETAIL_RETRY_DELETION_BUTTON_TEST_ID =
  'admin-organization-detail-retry-deletion-button'

const DELETION_STATUSES: Record<
  AdminOrganizationDeletionRequestStatusEnum,
  { label: string; type: StatusType }
> = {
  [AdminOrganizationDeletionRequestStatusEnum.Pending]: {
    label: 'Pending',
    type: StatusType.default,
  },
  [AdminOrganizationDeletionRequestStatusEnum.Purging]: {
    label: 'Purging',
    type: StatusType.warning,
  },
  [AdminOrganizationDeletionRequestStatusEnum.Purged]: {
    label: 'Purged',
    type: StatusType.disabled,
  },
  [AdminOrganizationDeletionRequestStatusEnum.Failed]: { label: 'Failed', type: StatusType.danger },
}

const formatDeletionDate = (date: string): string => {
  const formatted = intlFormatDateTime(date, { formatDate: DateFormat.DATE_MED })

  return `${formatted.date} ${formatted.time}`
}

const AdminOrganizationDetail = () => {
  const { organizationId } = useParams<{ organizationId: string }>()
  const navigate = useNavigate()
  const { selfServeEnabled } = envGlobalVar()

  const { data, loading, refetch } = useAdminOrganizationQuery({
    variables: { organizationId: organizationId ?? '' },
    skip: !organizationId,
  })

  const { openLinkSandboxDialog } = useLinkSandboxDialog({
    onLinked: () => {
      void refetch()
    },
  })

  const { openDeactivateOrganizationDialog } = useDeactivateOrganizationDialog({
    onOutdated: refetch,
  })
  const { openReactivateOrganizationDialog } = useReactivateOrganizationDialog({
    onOutdated: refetch,
  })

  const { openRequestDeletionDialog } = useRequestDeletionDialog({
    onRequested: () => {
      void refetch()
    },
  })

  const { openRetryDeletionDialog } = useRetryDeletionDialog({
    onRetried: () => {
      void refetch()
    },
  })

  const [toggleFeature] = useAdminToggleFeatureMutation()
  const [isSaving, setIsSaving] = useState(false)

  const org = data?.adminOrganization
  const serverIntegrations: string[] = useMemo(
    () => org?.premiumIntegrations ?? [],
    [org?.premiumIntegrations],
  )

  const serverFeatureFlags: string[] = useMemo(() => org?.featureFlags ?? [], [org?.featureFlags])

  // Local state for batch editing
  const [localIntegrations, setLocalIntegrations] = useState<Set<string>>(new Set())
  const [localFeatureFlags, setLocalFeatureFlags] = useState<Set<string>>(new Set())

  // Sync local state when server data changes
  useEffect(() => {
    setLocalIntegrations(new Set(serverIntegrations))
    setLocalFeatureFlags(new Set(serverFeatureFlags))
  }, [serverIntegrations, serverFeatureFlags])

  const isDirty = useMemo(() => {
    const integrationsDirty =
      serverIntegrations.length !== localIntegrations.size ||
      serverIntegrations.some((key) => !localIntegrations.has(key))

    const flagsDirty =
      serverFeatureFlags.length !== localFeatureFlags.size ||
      serverFeatureFlags.some((key) => !localFeatureFlags.has(key))

    return integrationsDirty || flagsDirty
  }, [serverIntegrations, localIntegrations, serverFeatureFlags, localFeatureFlags])

  const handleToggleLocal = (key: string) => {
    setLocalIntegrations((prev) => {
      const next = new Set(prev)

      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }

      return next
    })
  }

  const handleToggleFlag = (key: string) => {
    setLocalFeatureFlags((prev) => {
      const next = new Set(prev)

      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }

      return next
    })
  }

  const handleSave = () => {
    const toEnableIntegrations = KNOWN_PREMIUM_INTEGRATIONS.filter(
      (key) => localIntegrations.has(key) && !serverIntegrations.includes(key),
    )
    const toDisableIntegrations = KNOWN_PREMIUM_INTEGRATIONS.filter(
      (key) => !localIntegrations.has(key) && serverIntegrations.includes(key),
    )
    const toEnableFlags = KNOWN_FEATURE_FLAGS.filter(
      (key) => localFeatureFlags.has(key) && !serverFeatureFlags.includes(key),
    )
    const toDisableFlags = KNOWN_FEATURE_FLAGS.filter(
      (key) => !localFeatureFlags.has(key) && serverFeatureFlags.includes(key),
    )

    const changes = [
      ...toEnableIntegrations.map((key) => ({
        featureKey: key,
        enabled: true,
        featureType: AdminFeatureTypeEnum.PremiumIntegration,
      })),
      ...toDisableIntegrations.map((key) => ({
        featureKey: key,
        enabled: false,
        featureType: AdminFeatureTypeEnum.PremiumIntegration,
      })),
      ...toEnableFlags.map((key) => ({
        featureKey: key,
        enabled: true,
        featureType: AdminFeatureTypeEnum.FeatureFlag,
      })),
      ...toDisableFlags.map((key) => ({
        featureKey: key,
        enabled: false,
        featureType: AdminFeatureTypeEnum.FeatureFlag,
      })),
    ]

    if (changes.length === 0) return

    NiceModal.show<void, ReasonModalProps>(REASON_MODAL_NAME, {
      title: `Update ${changes.length} feature${changes.length > 1 ? 's' : ''}`,
      description: `Please provide a reason for updating features.`,
      onConfirm: async (reason: string, notifyOrgAdmin: boolean) => {
        setIsSaving(true)
        let failedCount = 0

        try {
          for (const change of changes) {
            try {
              await toggleFeature({
                variables: {
                  input: {
                    organizationId: organizationId ?? '',
                    featureKey: change.featureKey,
                    featureType: change.featureType,
                    enabled: change.enabled,
                    reason,
                    notifyOrgAdmin,
                  },
                },
              })
            } catch {
              failedCount++
            }
          }

          if (failedCount > 0) {
            addToast({
              severity: 'danger',
              message: `${failedCount} of ${changes.length} updates failed.`,
            })
          }

          await refetch()
        } finally {
          setIsSaving(false)
        }
      },
    })
  }

  const handleReset = () => {
    setLocalIntegrations(new Set(serverIntegrations))
    setLocalFeatureFlags(new Set(serverFeatureFlags))
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12">
        <Spinner />
      </div>
    )
  }

  if (!org) {
    return (
      <div className="p-4 md:p-12">
        <Typography variant="body" color="grey600">
          Organization not found.
        </Typography>
      </div>
    )
  }

  const isSandbox = org.environment === OrganizationEnvironmentEnum.Sandbox
  const isDeactivated = org.activationStatus === OrganizationActivationStatusEnum.Deactivated
  const activationStatus = ACTIVATION_STATUSES[org.activationStatus]
  const counterpart = isSandbox ? org.productionOrganization : org.sandboxOrganization
  const { deletionRequest } = org
  const deletionDates = deletionRequest
    ? [
        { label: 'Requested on', date: deletionRequest.requestedAt },
        { label: 'Purge scheduled for', date: deletionRequest.purgeAt },
        { label: 'Purged on', date: deletionRequest.purgedAt },
        { label: 'Failed on', date: deletionRequest.failedAt },
      ]
    : []

  const openOrganization = (id: string): void => {
    navigate(generatePath(ADMIN_ORGANIZATION_DETAIL_ROUTE, { organizationId: id }), {
      skipSlugPrepend: true,
    })
  }

  const renderDeactivation = (): JSX.Element | null => {
    if (!isDeactivated) return null

    const deactivatedAt = org.deactivatedAt
      ? intlFormatDateTime(org.deactivatedAt, { formatDate: DateFormat.DATE_MED })
      : null
    const rows = [
      {
        label: 'Reason',
        value: org.deactivationReason ? DEACTIVATION_REASONS[org.deactivationReason].label : '-',
      },
      { label: 'Note', value: org.deactivationNote || '-' },
      {
        label: 'Deactivated on',
        value: deactivatedAt ? `${deactivatedAt.date} ${deactivatedAt.time}` : '-',
      },
      { label: 'Deactivated by', value: org.deactivatedByEmail ?? '-' },
    ]

    return (
      <div data-test={ADMIN_ORGANIZATION_DETAIL_DEACTIVATION_TEST_ID}>
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="flex items-center justify-between gap-4 border-b border-grey-300 py-3"
          >
            <Typography variant="body">{label}</Typography>
            <Typography variant="body" color="grey700" className="text-right">
              {value}
            </Typography>
          </div>
        ))}
      </div>
    )
  }

  const getEntityMetadata = () => {
    if (org.email) {
      return `${org.id} - ${org.email}`
    }

    return org.id
  }

  return (
    <>
      <MainHeader.Configure
        snapshotKey={JSON.stringify(org)}
        breadcrumb={[
          {
            label: 'Organizations',
            path: ADMIN_ORGANIZATIONS_ROUTE,
          },
        ]}
        entity={{
          viewName: org.name,
          metadata: getEntityMetadata(),
        }}
        actions={{
          items: [
            {
              type: 'action',
              label: 'Deactivate organization',
              variant: 'secondary',
              dataTest: ADMIN_ORGANIZATION_DETAIL_DEACTIVATE_BUTTON_TEST_ID,
              hidden: !selfServeEnabled || isSandbox || isDeactivated,
              disabled: !ORGANIZATION_ACTIVATION_ACTIONS_ENABLED,
              onClick: () => openDeactivateOrganizationDialog({ id: org.id, name: org.name }),
            },
            {
              type: 'action',
              label: 'Reactivate organization',
              variant: 'secondary',
              dataTest: ADMIN_ORGANIZATION_DETAIL_REACTIVATE_BUTTON_TEST_ID,
              hidden: !selfServeEnabled || isSandbox || !isDeactivated,
              disabled: !ORGANIZATION_ACTIVATION_ACTIONS_ENABLED,
              onClick: () => openReactivateOrganizationDialog({ id: org.id, name: org.name }),
            },
            {
              type: 'action',
              label: 'Link a sandbox',
              dataTest: ADMIN_ORGANIZATION_DETAIL_LINK_SANDBOX_BUTTON_TEST_ID,
              hidden: !selfServeEnabled || isSandbox || !!counterpart || !!deletionRequest,
              onClick: () => openLinkSandboxDialog({ id: org.id, name: org.name }),
            },
            {
              type: 'action',
              label: 'Request deletion',
              dataTest: ADMIN_ORGANIZATION_DETAIL_REQUEST_DELETION_BUTTON_TEST_ID,
              hidden: isSandbox,
              disabled: !!deletionRequest,
              onClick: () =>
                openRequestDeletionDialog({
                  id: org.id,
                  name: org.name,
                  hasSandbox: !!org.sandboxOrganization,
                }),
            },
          ],
        }}
      />

      <div className="max-w-200 mx-auto w-full p-4 md:p-12">
        <div className="mb-8 flex flex-col gap-2">
          {selfServeEnabled && (
            <div className="flex items-center justify-between border-b border-grey-300 py-3">
              <Typography variant="body">Environment</Typography>
              <Typography
                variant="body"
                color="grey700"
                data-test={ADMIN_ORGANIZATION_DETAIL_ENVIRONMENT_TEST_ID}
              >
                {isSandbox ? 'Sandbox' : 'Production'}
              </Typography>
            </div>
          )}
          {selfServeEnabled && !isSandbox && (
            <div className="flex items-center justify-between border-b border-grey-300 py-3">
              <Typography variant="body">Status</Typography>
              <Status
                type={activationStatus.type}
                label={activationStatus.label}
                data-test={ADMIN_ORGANIZATION_DETAIL_STATUS_TEST_ID}
              />
            </div>
          )}
          {renderDeactivation()}
          {!!counterpart && (
            <div className="flex items-center justify-between border-b border-grey-300 py-3">
              <Typography variant="body">
                {isSandbox ? 'Production organization' : 'Sandbox organization'}
              </Typography>
              <Button
                variant="inline"
                data-test={ADMIN_ORGANIZATION_DETAIL_COUNTERPART_LINK_TEST_ID}
                disabled={isDirty}
                onClick={() => openOrganization(counterpart.id)}
              >
                {counterpart.name}
              </Button>
            </div>
          )}
        </div>

        {!!deletionRequest && (
          <div className="mb-8" data-test={ADMIN_ORGANIZATION_DETAIL_DELETION_REQUEST_TEST_ID}>
            <Typography variant="subhead1" className="mb-4">
              Deletion request
            </Typography>
            {isSandbox && (
              <Typography variant="caption" color="grey600" className="mb-2">
                Requested on the production organization: the sandbox is deleted with it.
              </Typography>
            )}
            <div className="flex items-center justify-between border-b border-grey-300 py-3">
              <Typography variant="body">Status</Typography>
              <Status
                {...(DELETION_STATUSES[deletionRequest.status] ?? {
                  label: deletionRequest.status,
                  type: StatusType.default,
                })}
              />
            </div>
            {deletionDates.map(
              ({ label, date }) =>
                !!date && (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-grey-300 py-3"
                  >
                    <Typography variant="body">{label}</Typography>
                    <Typography variant="body" color="grey700">
                      {formatDeletionDate(date)}
                    </Typography>
                  </div>
                ),
            )}
            {deletionRequest.status === AdminOrganizationDeletionRequestStatusEnum.Failed &&
              !!deletionRequest.lastError && (
                <Alert
                  type="danger"
                  className="mt-4"
                  data-test={ADMIN_ORGANIZATION_DETAIL_DELETION_ERROR_TEST_ID}
                >
                  <Typography variant="body" color="inherit" className="whitespace-pre-wrap">
                    {JSON.stringify(deletionRequest.lastError, null, 2)}
                  </Typography>
                </Alert>
              )}
            {deletionRequest.status === AdminOrganizationDeletionRequestStatusEnum.Failed && (
              <div className="mt-4 flex justify-end">
                <Button
                  variant="secondary"
                  data-test={ADMIN_ORGANIZATION_DETAIL_RETRY_DELETION_BUTTON_TEST_ID}
                  onClick={() => openRetryDeletionDialog(deletionRequest.id)}
                >
                  Retry deletion
                </Button>
              </div>
            )}
          </div>
        )}

        {isSandbox && (
          <Alert
            type="info"
            className="mb-8"
            data-test={ADMIN_ORGANIZATION_DETAIL_MANAGED_BY_PRODUCTION_TEST_ID}
          >
            Features are managed by the production organization and mirrored to this sandbox.
          </Alert>
        )}

        <div>
          <Typography variant="subhead1" className="mb-4">
            Premium Integrations
          </Typography>
          {KNOWN_PREMIUM_INTEGRATIONS.map((key) => (
            <div
              key={key}
              className="flex items-center justify-between border-b border-grey-300 py-3"
            >
              <Typography variant="body">{key}</Typography>
              <Switch
                name={key}
                checked={localIntegrations.has(key)}
                disabled={isSandbox}
                onChange={() => handleToggleLocal(key)}
              />
            </div>
          ))}
        </div>

        <div className="mt-8">
          <Typography variant="subhead1" className="mb-4">
            Feature Flags
          </Typography>
          {KNOWN_FEATURE_FLAGS.map((key) => (
            <div
              key={key}
              className="flex items-center justify-between border-b border-grey-300 py-3"
            >
              <Typography variant="body">{key}</Typography>
              <Switch
                name={`flag-${key}`}
                checked={localFeatureFlags.has(key)}
                disabled={isSandbox}
                onChange={() => handleToggleFlag(key)}
              />
            </div>
          ))}
        </div>
      </div>

      {!isSandbox && (
        <footer className="sticky bottom-0 z-navBar w-full bg-white shadow-t">
          <div className="max-w-200 mx-auto flex min-h-footer w-full flex-wrap-reverse items-center justify-end gap-3 px-4 md:px-12">
            <Button variant="quaternary" disabled={!isDirty} onClick={handleReset}>
              Reset
            </Button>
            <Button
              disabled={!isDirty || isSaving}
              data-test={ADMIN_ORGANIZATION_DETAIL_SAVE_BUTTON_TEST_ID}
              onClick={handleSave}
            >
              Save changes
            </Button>
          </div>
        </footer>
      )}
    </>
  )
}

export default AdminOrganizationDetail
