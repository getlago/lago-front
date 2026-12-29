import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { Alert } from '~/components/designSystem/Alert'
import { Button } from '~/components/designSystem/Button'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { IntegrationsPage } from '~/components/layouts/Integrations'
import { addToast } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import {
  FONOA_INTEGRATION_DETAILS_ROUTE,
  FONOA_INTEGRATION_ROUTE,
  INTEGRATIONS_ROUTE,
} from '~/core/router/SettingRoutes'
import {
  AddFonoaIntegrationDialogFragmentDoc,
  DeleteFonoaIntegrationDialogFragmentDoc,
  FonoaEnvironmentEnum,
  GetFonoaIntegrationSettingsQuery,
  IntegrationTypeEnum,
  useGetFonoaIntegrationSettingsQuery,
  useRetryAllFonoaInvoicesMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'
import { FonoaIntegrationDetailsTabs } from '~/pages/settings/FonoaIntegrationDetails'

import { useAddFonoaDialog } from './AddFonoaDialog'

const PROVIDER_CONNECTION_LIMIT = 2

gql`
  fragment FonoaIntegrationSettings on FonoaIntegration {
    id
    apiKey
    code
    environment
    failedInvoicesCount
    hasMappingsConfigured
    lookupEnabled
    name
  }

  query getFonoaIntegrationSettings(
    $id: ID!
    $limit: Int
    $integrationsType: [IntegrationTypeEnum!]
  ) {
    integration(id: $id) {
      ... on FonoaIntegration {
        id
        ...FonoaIntegrationSettings
        ...DeleteFonoaIntegrationDialog
        ...AddFonoaIntegrationDialog
      }
    }

    integrations(limit: $limit, types: $integrationsType) {
      collection {
        ... on FonoaIntegration {
          id
        }
      }
    }
  }

  mutation retryAllFonoaInvoices($input: RetryAllInvoicesInput!) {
    retryAllInvoices(input: $input) {
      metadata {
        totalCount
      }
    }
  }

  ${DeleteFonoaIntegrationDialogFragmentDoc}
  ${AddFonoaIntegrationDialogFragmentDoc}
`

type FonoaIntegrationSettingsData = Extract<
  GetFonoaIntegrationSettingsQuery['integration'],
  { __typename?: 'FonoaIntegration' }
>

const getFonoaIntegration = (
  integration: GetFonoaIntegrationSettingsQuery['integration'],
): FonoaIntegrationSettingsData | undefined =>
  integration?.__typename === 'FonoaIntegration' ? integration : undefined

const FonoaIntegrationSettings = () => {
  const navigate = useNavigate()
  const { integrationId = '' } = useParams()
  const { openAddFonoaDialog } = useAddFonoaDialog()
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const canEditIntegration = hasPermissions(['organizationIntegrationsUpdate'])

  const [retryAllFonoaInvoices] = useRetryAllFonoaInvoicesMutation({
    onCompleted(result) {
      if (!!result?.retryAllInvoices?.metadata?.totalCount) {
        addToast({
          severity: 'info',
          message: translate('text_66ba5a76e614f000a738c97f'),
        })
      }
    },
    refetchQueries: ['getFonoaIntegrationSettings'],
  })

  const { data, loading: queryLoading } = useGetFonoaIntegrationSettingsQuery({
    variables: {
      id: integrationId,
      limit: PROVIDER_CONNECTION_LIMIT,
      integrationsType: [IntegrationTypeEnum.Fonoa],
    },
    skip: !integrationId,
  })
  const loading = queryLoading && !data

  const fonoaIntegration = getFonoaIntegration(data?.integration)
  const deleteDialogCallback = () => {
    if ((data?.integrations?.collection.length || 0) >= PROVIDER_CONNECTION_LIMIT) {
      navigate(
        generatePath(FONOA_INTEGRATION_ROUTE, {
          integrationGroup: IntegrationsTabsOptionsEnum.Lago,
        }),
      )
    } else {
      navigate(
        generatePath(INTEGRATIONS_ROUTE, { integrationGroup: IntegrationsTabsOptionsEnum.Lago }),
      )
    }
  }

  return (
    <IntegrationsPage.Container className="my-4 md:my-8">
      {!!fonoaIntegration && !fonoaIntegration?.hasMappingsConfigured && (
        <Alert
          type="warning"
          ButtonProps={{
            label: translate('text_661ff6e56ef7e1b7c542b20a'),
            onClick: () => {
              navigate(
                generatePath(FONOA_INTEGRATION_DETAILS_ROUTE, {
                  integrationId,
                  tab: FonoaIntegrationDetailsTabs.Items,
                  integrationGroup: IntegrationsTabsOptionsEnum.Lago,
                }),
              )
            },
          }}
        >
          {translate('text_179788946061533522wavv2m')}
        </Alert>
      )}

      <section>
        <IntegrationsPage.Headline label={translate('text_661ff6e56ef7e1b7c542b232')}>
          {!!fonoaIntegration && canEditIntegration && (
            <Button
              variant="inline"
              disabled={loading}
              onClick={() => {
                openAddFonoaDialog({
                  integration: fonoaIntegration,
                  deleteDialogCallback,
                })
              }}
            >
              {translate('text_62b1edddbf5f461ab9712787')}
            </Button>
          )}
        </IntegrationsPage.Headline>

        {loading &&
          [0, 1, 2].map((i) => <IntegrationsPage.ItemSkeleton key={`item-skeleton-item-${i}`} />)}
        {!loading && (
          <>
            <IntegrationsPage.DetailsItem
              icon="text"
              label={translate('text_626162c62f790600f850b76a')}
              value={fonoaIntegration?.name}
            />
            <IntegrationsPage.DetailsItem
              icon="id"
              label={translate('text_62876e85e32e0300e1803127')}
              value={fonoaIntegration?.code}
            />
            <IntegrationsPage.DetailsItem
              icon="key"
              label={translate('text_645d071272418a14c1c76a77')}
              value={fonoaIntegration?.apiKey}
            />
            <IntegrationsPage.DetailsItem
              icon="globe"
              label={translate('text_1795434241689u9e37d7nlyt')}
              value={
                fonoaIntegration?.environment === FonoaEnvironmentEnum.Production
                  ? translate('text_17954342416893m90kxj9h0j')
                  : translate('text_1797889460615hapjqhgk82s')
              }
            />
            <IntegrationsPage.DetailsItem
              icon="checkmark"
              label={translate('text_1797889460615gv0vhtrqxdh')}
              value={
                fonoaIntegration?.lookupEnabled
                  ? translate('text_1752158016615j1gk6ew4q3t')
                  : translate('text_1752157864305e5ihvtb7dys')
              }
            />
          </>
        )}
      </section>

      <div className="flex flex-row items-baseline justify-between gap-4 pb-6 shadow-b">
        <div className="flex-1">
          <Typography variant="bodyHl" color="grey700">
            {translate('text_66ba5a76e614f000a738c97a')}
          </Typography>
          {loading && <Skeleton className="mb-1 mt-2" variant="text" />}
          {!loading && !!fonoaIntegration?.failedInvoicesCount && (
            <Typography variant="caption" color="grey600">
              {translate(
                'text_1746004262383fhhy4jl1g6o',
                {
                  failedInvoicesCount: fonoaIntegration?.failedInvoicesCount,
                },
                fonoaIntegration?.failedInvoicesCount,
              )}
            </Typography>
          )}
          {!loading && !fonoaIntegration?.failedInvoicesCount && (
            <Typography variant="caption" color="grey600">
              {translate('text_66ba5ca33713b600c4e8fcf2')}
            </Typography>
          )}
        </div>

        <Button
          variant="inline"
          disabled={!fonoaIntegration?.failedInvoicesCount}
          onClick={async () => await retryAllFonoaInvoices({ variables: { input: {} } })}
        >
          {translate('text_66ba5a76e614f000a738c97e')}
        </Button>
      </div>
    </IntegrationsPage.Container>
  )
}

export default FonoaIntegrationSettings
