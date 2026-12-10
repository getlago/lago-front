import { gql } from '@apollo/client'
import { ReactNode } from 'react'
import { generatePath } from 'react-router'

import { ConditionalWrapper } from '~/components/ConditionalWrapper'
import { Avatar } from '~/components/designSystem/Avatar'
import { Button } from '~/components/designSystem/Button'
import { Chip } from '~/components/designSystem/Chip'
import { Icon } from '~/components/designSystem/Icon'
import { Popper } from '~/components/designSystem/Popper'
import { Selector } from '~/components/designSystem/Selector'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { usePremiumWarningDialog } from '~/components/dialogs/PremiumWarningDialog'
import {
  SettingsListItem,
  SettingsListItemHeader,
  SettingsListItemLoadingSkeleton,
  SettingsListWrapper,
  SettingsWithTabsPaddedContainer,
} from '~/components/layouts/Settings'
import { ManagedInProductionAlert } from '~/components/sandbox/ManagedInProductionAlert'
import {
  ENTRA_ID_AUTHENTICATION_ROUTE,
  OKTA_AUTHENTICATION_ROUTE,
  useNavigate,
} from '~/core/router'
import {
  AddEntraIdIntegrationDialogFragmentDoc,
  AddOktaIntegrationDialogFragmentDoc,
  AuthenticationMethodsEnum,
  DeleteEntraIdIntegrationDialogFragmentDoc,
  DeleteOktaIntegrationDialogFragmentDoc,
  EntraIdIntegration,
  OktaIntegration,
  PremiumIntegrationTypeEnum,
  useGetAuthIntegrationsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'
import MicrosoftEntraId from '~/public/images/microsoft-entra-id.svg'
import Okta from '~/public/images/okta.svg'
import { MenuPopper } from '~/styles'

import { useAddEntraIdDialog } from './dialogs/AddEntraIdDialog'
import { useAddOktaDialog } from './dialogs/AddOktaDialog'
import { useDeleteEntraIdIntegrationDialog } from './dialogs/DeleteEntraIdIntegrationDialog'
import { useDeleteOktaIntegrationDialog } from './dialogs/DeleteOktaIntegrationDialog'
import { useUpdateLoginMethodDialog } from './dialogs/UpdateLoginMethodDialog'

gql`
  query GetAuthIntegrations($limit: Int!) {
    integrations(limit: $limit) {
      collection {
        ... on OktaIntegration {
          id
          ...AddOktaIntegrationDialog
          ...DeleteOktaIntegrationDialog
        }
        ... on EntraIdIntegration {
          id
          ...AddEntraIdIntegrationDialog
          ...DeleteEntraIdIntegrationDialog
        }
      }
    }

    ${AddOktaIntegrationDialogFragmentDoc}
    ${DeleteOktaIntegrationDialogFragmentDoc}
    ${AddEntraIdIntegrationDialogFragmentDoc}
    ${DeleteEntraIdIntegrationDialogFragmentDoc}
  }
`

/** Stable test ids for the SSO selector cards and their action menus. */
export const getSSOSelectorTestId = (method: AuthenticationMethodsEnum) => `sso-selector-${method}`
export const getSSOSelectorDotsTestId = (method: AuthenticationMethodsEnum) =>
  `sso-selector-dots-${method}`
export const getSSOSelectorEditTestId = (method: AuthenticationMethodsEnum) =>
  `sso-selector-edit-${method}`
export const getSSOSelectorConnectTestId = (method: AuthenticationMethodsEnum) =>
  `sso-selector-connect-${method}`

/**
 * Provider-specific configuration shared by the Okta and Entra ID SSO cards.
 *
 * Each entry binds its own (correctly-typed) integration into the dialog
 * openers, so the array element type stays uniform and provider-agnostic. That
 * keeps each entry internally consistent without casting an Okta opener to an
 * Entra one (or handing the wrong integration to a dialog).
 */
type SSOProviderConfig = {
  method: AuthenticationMethodsEnum
  titleKey: string
  subtitleKey: string
  editLabelKey: string
  deleteLabelKey: string
  route: string
  icon: ReactNode
  shouldSee: boolean
  integrationId: string | undefined
  openAddDialog: (callback?: (id: string) => void) => void
  openDeleteDialog: (callback?: () => void) => void
}

const Authentication = () => {
  const { isPremium } = useCurrentUser()
  const { translate } = useInternationalization()
  const {
    organization: { premiumIntegrations, authenticationMethods } = {},
    loading: organizationLoading,
    refetchOrganizationInfos,
  } = useOrganizationInfos()
  const navigate = useNavigate()
  const { hasPermissions } = usePermissions()
  const canUpdateAuthenticationMethods = hasPermissions(['authenticationMethodsUpdate'])
  const { isSandbox } = useSandbox()
  // A sandbox sets its own login methods but has no Okta or Entra ID connection of its own: it
  // accepts the SSO sign-ins of its production, which manages those connections.
  const canManageSSOIntegrations = canUpdateAuthenticationMethods && !isSandbox

  const premiumWarningDialog = usePremiumWarningDialog()
  const { openAddOktaDialog } = useAddOktaDialog()
  const { openDeleteOktaIntegrationDialog } = useDeleteOktaIntegrationDialog()
  const { openAddEntraIdDialog } = useAddEntraIdDialog()
  const { openDeleteEntraIdIntegrationDialog } = useDeleteEntraIdIntegrationDialog()
  const { openUpdateLoginMethodDialog } = useUpdateLoginMethodDialog()

  const { data: authIntegrationsData, loading: authIntegrationsLoading } =
    useGetAuthIntegrationsQuery({ variables: { limit: 10 } })

  const hasAccessToOktaPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.Okta,
  )

  const hasAccessToEntraIdPremiumIntegration = !!premiumIntegrations?.includes(
    PremiumIntegrationTypeEnum.EntraId,
  )

  const oktaIntegration = authIntegrationsData?.integrations?.collection.find(
    (integration) => integration.__typename === 'OktaIntegration',
  ) as OktaIntegration | undefined

  const entraIdIntegration = authIntegrationsData?.integrations?.collection.find(
    (integration) => integration.__typename === 'EntraIdIntegration',
  ) as EntraIdIntegration | undefined

  const shouldSeeOktaIntegration = hasAccessToOktaPremiumIntegration && isPremium

  const shouldSeeEntraIdIntegration = hasAccessToEntraIdPremiumIntegration && isPremium

  const ssoProviders: SSOProviderConfig[] = [
    {
      method: AuthenticationMethodsEnum.EntraId,
      titleKey: 'text_17843073442548zt904xoinv',
      subtitleKey: 'text_1784307344254qdygzl3hxxa',
      editLabelKey: 'text_664c732c264d7eed1c74fdaa',
      deleteLabelKey: 'text_664c732c264d7eed1c74fdb0',
      route: ENTRA_ID_AUTHENTICATION_ROUTE,
      icon: <MicrosoftEntraId />,
      shouldSee: shouldSeeEntraIdIntegration,
      integrationId: entraIdIntegration?.id,
      openAddDialog: (callback) =>
        openAddEntraIdDialog({ integration: entraIdIntegration, callback }),
      openDeleteDialog: (callback) =>
        openDeleteEntraIdIntegrationDialog({ integration: entraIdIntegration, callback }),
    },
    {
      method: AuthenticationMethodsEnum.Okta,
      titleKey: 'text_664c732c264d7eed1c74fda2',
      subtitleKey: 'text_664c732c264d7eed1c74fda8',
      editLabelKey: 'text_664c8fa719b5e7ad81c86018',
      deleteLabelKey: 'text_17522481192202remk2eytrr',
      route: OKTA_AUTHENTICATION_ROUTE,
      icon: <Okta />,
      shouldSee: shouldSeeOktaIntegration,
      integrationId: oktaIntegration?.id,
      openAddDialog: (callback) => openAddOktaDialog({ integration: oktaIntegration, callback }),
      openDeleteDialog: (callback) =>
        openDeleteOktaIntegrationDialog({ integration: oktaIntegration, callback }),
    },
  ]

  const getSSOProviderConfig = (method: AuthenticationMethodsEnum) =>
    ssoProviders.find((provider) => provider.method === method)

  const getSSOSelectorClickHandler = (
    provider: (typeof ssoProviders)[number],
  ): (() => unknown) | undefined => {
    if (!canManageSSOIntegrations && !provider.integrationId) return undefined

    return () => {
      if (!provider.shouldSee) {
        return premiumWarningDialog.open()
      }

      if (provider.integrationId) {
        return navigate(
          generatePath(provider.route, {
            integrationId: provider.integrationId,
          }),
        )
      }

      return provider.openAddDialog((id) =>
        navigate(generatePath(provider.route, { integrationId: id })),
      )
    }
  }

  const getEndContent = ({
    type,
    method,
  }: {
    type: 'enabled' | 'disabled'
    method: AuthenticationMethodsEnum
  }) => {
    let isPopperVisible = true
    let icon = undefined
    const isUniqueAuthenticationMethodEnabled =
      authenticationMethods?.length === 1 && authenticationMethods?.includes(method)

    const providerConfig = getSSOProviderConfig(method)

    if (providerConfig && !providerConfig.shouldSee) {
      isPopperVisible = false
      icon = <Icon name="sparkles" size="medium" />
    } else if (providerConfig && !providerConfig.integrationId && canManageSSOIntegrations) {
      isPopperVisible = false
      icon = undefined
    } else if (type === 'enabled') {
      icon = (
        <Chip
          icon="validate-filled"
          iconSize="medium"
          iconColor="success"
          label={translate('text_1752158016615j1gk6ew4q3t')}
        />
      )
    } else if (type === 'disabled') {
      icon = (
        <Chip
          icon="close-circle-filled"
          iconSize="medium"
          iconColor="disabled"
          label={translate('text_1752157864305e5ihvtb7dys')}
        />
      )
    }

    return (
      <ConditionalWrapper
        condition={isUniqueAuthenticationMethodEnabled && !providerConfig}
        validWrapper={(children) => (
          <Tooltip title={translate('text_1752158016615ah5wceoz1ed')} placement="top">
            {children}
          </Tooltip>
        )}
        invalidWrapper={(children) => <>{children}</>}
      >
        <div className="flex items-center gap-2">
          {icon}

          {canManageSSOIntegrations &&
            providerConfig &&
            providerConfig.shouldSee &&
            !providerConfig.integrationId && (
              <Button
                size="small"
                startIcon="link"
                variant="primary"
                data-test={getSSOSelectorConnectTestId(providerConfig.method)}
                loading={authIntegrationsLoading}
                onClick={() => {
                  if (!providerConfig.shouldSee) {
                    return premiumWarningDialog.open()
                  }

                  return providerConfig.openAddDialog((id) =>
                    navigate(generatePath(providerConfig.route, { integrationId: id })),
                  )
                }}
              >
                {translate('text_657078c28394d6b1ae1b9789')}
              </Button>
            )}

          {isPopperVisible && canUpdateAuthenticationMethods && (
            <Popper
              PopperProps={{ placement: 'bottom-end' }}
              opener={({ onClick }) => (
                <Button
                  icon="dots-horizontal"
                  variant="quaternary"
                  data-test={getSSOSelectorDotsTestId(method)}
                  onClick={(e) => {
                    e.stopPropagation()
                    onClick()
                  }}
                />
              )}
            >
              {({ closePopper }) => (
                <MenuPopper>
                  {type === 'disabled' && (
                    <Button
                      disabled={isUniqueAuthenticationMethodEnabled}
                      startIcon="plus"
                      variant="quaternary"
                      align="left"
                      onClick={(e) => {
                        e.stopPropagation()

                        openUpdateLoginMethodDialog({
                          method,
                          type: 'enable',
                        })
                        closePopper()
                      }}
                    >
                      {translate('text_17521580166155fkdg2u0m2o')}
                    </Button>
                  )}
                  {type === 'enabled' && (
                    <Button
                      disabled={isUniqueAuthenticationMethodEnabled}
                      startIcon="eye-hidden"
                      variant="quaternary"
                      align="left"
                      onClick={(e) => {
                        e.stopPropagation()

                        openUpdateLoginMethodDialog({
                          method,
                          type: 'disable',
                        })
                        closePopper()
                      }}
                    >
                      {translate('text_1752158016616mbk432yu9oz')}
                    </Button>
                  )}
                  {canManageSSOIntegrations && providerConfig?.integrationId && (
                    <>
                      <Button
                        startIcon="pen"
                        variant="quaternary"
                        align="left"
                        data-test={getSSOSelectorEditTestId(providerConfig.method)}
                        loading={authIntegrationsLoading}
                        onClick={(e) => {
                          e.stopPropagation()

                          providerConfig.openAddDialog(() => {
                            refetchOrganizationInfos()
                          })
                        }}
                      >
                        {translate(providerConfig.editLabelKey)}
                      </Button>
                      <ConditionalWrapper
                        condition={isUniqueAuthenticationMethodEnabled}
                        validWrapper={(children) => (
                          <Tooltip
                            title={translate('text_1752158016615ah5wceoz1ed')}
                            placement="bottom"
                          >
                            {children}
                          </Tooltip>
                        )}
                        invalidWrapper={(children) => <>{children}</>}
                      >
                        <Button
                          startIcon="trash"
                          variant="quaternary"
                          align="left"
                          loading={authIntegrationsLoading}
                          disabled={isUniqueAuthenticationMethodEnabled}
                          onClick={(e) => {
                            e.stopPropagation()

                            providerConfig.openDeleteDialog(() => {
                              refetchOrganizationInfos()
                            })
                          }}
                        >
                          {translate(providerConfig.deleteLabelKey)}
                        </Button>
                      </ConditionalWrapper>
                    </>
                  )}
                </MenuPopper>
              )}
            </Popper>
          )}
        </div>
      </ConditionalWrapper>
    )
  }

  return (
    <SettingsWithTabsPaddedContainer>
      <SettingsListWrapper>
        <ManagedInProductionAlert message={translate('text_1796918053753bz27zw3d8xq')} />
        <SettingsListItemHeader
          label={translate('text_664c732c264d7eed1c74fd96')}
          sublabel={translate('text_664c732c264d7eed1c74fd9c')}
        />
        {organizationLoading ? (
          <SettingsListItemLoadingSkeleton count={3} />
        ) : (
          <SettingsListItem className="gap-4">
            <Selector
              title={translate('text_1752157864304mscddgsda6b')}
              subtitle={translate('text_1752157864305xgsua4ux0s7')}
              icon={
                <Avatar size="big" variant="connector">
                  <Icon name="key" color="black" />
                </Avatar>
              }
              endContent={getEndContent({
                type: authenticationMethods?.includes(AuthenticationMethodsEnum.EmailPassword)
                  ? 'enabled'
                  : 'disabled',
                method: AuthenticationMethodsEnum.EmailPassword,
              })}
            />

            <Selector
              title={translate('text_17521578643056ojd79f7ilq')}
              subtitle={translate('text_1752157864305y1yi854blva')}
              icon={
                <Avatar size="big" variant="connector">
                  <Icon name="google" size="medium" />
                </Avatar>
              }
              endContent={getEndContent({
                type: authenticationMethods?.includes(AuthenticationMethodsEnum.GoogleOauth)
                  ? 'enabled'
                  : 'disabled',
                method: AuthenticationMethodsEnum.GoogleOauth,
              })}
            />

            {ssoProviders.map((provider) => (
              <Selector
                key={provider.method}
                data-test={getSSOSelectorTestId(provider.method)}
                title={translate(provider.titleKey)}
                subtitle={translate(provider.subtitleKey)}
                icon={
                  <Avatar size="big" variant="connector-full">
                    {provider.icon}
                  </Avatar>
                }
                onClick={getSSOSelectorClickHandler(provider)}
                endContent={getEndContent({
                  method: provider.method,
                  type: authenticationMethods?.includes(provider.method) ? 'enabled' : 'disabled',
                })}
              />
            ))}
          </SettingsListItem>
        )}
      </SettingsListWrapper>
    </SettingsWithTabsPaddedContainer>
  )
}

export default Authentication
