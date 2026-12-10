import { ComponentProps, ReactNode, useEffect } from 'react'

import { Button } from '~/components/designSystem/Button'
import { StatusType } from '~/components/designSystem/Status'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { ManagedInProductionAlert } from '~/components/sandbox/ManagedInProductionAlert'
import { AUTHENTICATION_ROUTE, useNavigate } from '~/core/router'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'

/** Stable test ids for the SSO details page action menu, shared by all providers. */
export const SSO_DETAILS_ACTIONS_TEST_ID = 'sso-details-actions'
export const SSO_DETAILS_EDIT_TEST_ID = 'sso-details-edit'
export const SSO_DETAILS_DELETE_TEST_ID = 'sso-details-delete'
export const SSO_DETAILS_INLINE_EDIT_TEST_ID = 'sso-details-inline-edit'

export type SSOAuthenticationDetailsRow = {
  icon: ComponentProps<typeof IntegrationsPage.DetailsItem>['icon']
  labelKey: string
  value: ComponentProps<typeof IntegrationsPage.DetailsItem>['value']
}

export type SSOAuthenticationDetailsProps<TIntegration extends { id: string }> = {
  integration: TIntegration | null | undefined
  loading: boolean
  refetch: () => void
  hasOtherAuthenticationMethods: boolean
  icon: ReactNode
  viewNameKey: string
  metadataKey: string
  getDetailRows: (integration: TIntegration) => SSOAuthenticationDetailsRow[]
  openAddDialog: (data: {
    integration: TIntegration
    callback: () => void
    deleteCallback: () => void
  }) => void
  openDeleteDialog: (data: { integration: TIntegration; callback: () => void }) => void
}

export const SSOAuthenticationDetails = <TIntegration extends { id: string }>({
  integration,
  loading,
  refetch,
  hasOtherAuthenticationMethods,
  icon,
  viewNameKey,
  metadataKey,
  getDetailRows,
  openAddDialog,
  openDeleteDialog,
}: SSOAuthenticationDetailsProps<TIntegration>) => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const { hasPermissions } = usePermissions()
  const { isSandbox } = useSandbox()
  // A sandbox may set its own login methods, but its production manages the SSO connections.
  const canManageIntegration = hasPermissions(['authenticationMethodsUpdate']) && !isSandbox

  const onDeleteCallback = () => {
    navigate(AUTHENTICATION_ROUTE)
  }

  const onEditCallback = () => {
    refetch()
  }

  // Redirect only once the query has resolved with no integration. Doing this
  // during loading (when `integration` is transiently undefined) bounced users
  // out on deep-link / hard-refresh, and navigating during render also warns.
  useEffect(() => {
    if (!loading && !integration) {
      navigate(AUTHENTICATION_ROUTE)
    }
  }, [loading, integration, navigate])

  if (!loading && !integration) {
    return null
  }

  const openEditDialog = () => {
    if (!integration) {
      return
    }

    openAddDialog({
      integration,
      callback: onEditCallback,
      deleteCallback: onDeleteCallback,
    })
  }

  return (
    <>
      <MainHeader.Configure
        breadcrumb={[
          {
            label: translate('text_664c732c264d7eed1c74fd96'),
            path: AUTHENTICATION_ROUTE,
          },
        ]}
        entity={{
          viewName: translate(viewNameKey),
          viewNameLoading: loading,
          metadata: translate(metadataKey),
          metadataLoading: loading,
          icon,
          badges: [
            {
              label: translate('text_62b1edddbf5f461ab971270d'),
              type: StatusType.default,
            },
          ],
        }}
        actions={{
          items: [
            {
              type: 'dropdown',
              dataTest: SSO_DETAILS_ACTIONS_TEST_ID,
              label: translate('text_626162c62f790600f850b6fe'),
              items: [
                {
                  label: translate('text_664c732c264d7eed1c74fdaa'),
                  dataTest: SSO_DETAILS_EDIT_TEST_ID,
                  hidden: !canManageIntegration,
                  onClick: (closePopper) => {
                    closePopper()
                    openEditDialog()
                  },
                },
                {
                  // Provider-agnostic "Delete connection" label, shared by all SSO details pages.
                  label: translate('text_664c732c264d7eed1c74fdb0'),
                  dataTest: SSO_DETAILS_DELETE_TEST_ID,
                  onClick: (closePopper) => {
                    closePopper()

                    if (!integration) {
                      return
                    }

                    openDeleteDialog({
                      integration,
                      callback: onDeleteCallback,
                    })
                  },
                  disabled: !hasOtherAuthenticationMethods,
                  hidden: !canManageIntegration,
                },
              ],
            },
          ],
          loading,
        }}
      />

      <IntegrationsPage.Container>
        <ManagedInProductionAlert />
        <section>
          <IntegrationsPage.Headline label={translate('text_664c732c264d7eed1c74fdc5')}>
            {canManageIntegration && (
              <Button
                variant="inline"
                data-test={SSO_DETAILS_INLINE_EDIT_TEST_ID}
                disabled={loading}
                onClick={openEditDialog}
              >
                {translate('text_62b1edddbf5f461ab9712787')}
              </Button>
            )}
          </IntegrationsPage.Headline>

          {loading &&
            [0, 1, 2, 3].map((i) => (
              <IntegrationsPage.ItemSkeleton key={`item-skeleton-item-${i}`} />
            ))}

          {!loading &&
            integration &&
            getDetailRows(integration).map((row) => (
              <IntegrationsPage.DetailsItem
                key={`sso-details-item-${row.labelKey}`}
                icon={row.icon}
                label={translate(row.labelKey)}
                value={row.value}
              />
            ))}
        </section>
      </IntegrationsPage.Container>
    </>
  )
}
