import { gql } from '@apollo/client'
import { generatePath, useParams } from 'react-router'

import { useDeleteFeatureDialog } from '~/components/features/DeleteFeatureDialog'
import { FeatureDetailsActivityLogs } from '~/components/features/FeatureDetailsActivityLogs'
import { FeatureDetailsOverview } from '~/components/features/FeatureDetailsOverview'
import { FeatureDetailsOverviewV2 } from '~/components/features/featuresV2/FeatureDetailsOverviewV2'
import { useFeatureDrawer } from '~/components/features/featuresV2/useFeatureDrawer'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  COPY_TO_PRODUCTION_ACTION_TEST_ID,
  useCopyToProduction,
} from '~/components/sandbox/useCopyToProduction'
import { FeatureDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  FEATURE_DETAILS_ROUTE,
  FEATURES_ROUTE,
  UPDATE_FEATURE_ROUTE,
  useNavigate,
} from '~/core/router'
import { FeatureFlags, isFeatureFlagActive } from '~/core/utils/featureFlags'
import {
  CopyToProductionItemTypeEnum,
  FeatureFlagEnum,
  FeatureForDeleteFeatureDialogFragmentDoc,
  FeatureForFeatureDrawerFragmentDoc,
  LagoApiError,
  useGetFeatureForDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { useNotFoundRedirect } from '~/hooks/useNotFoundRedirect'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  query getFeatureForDetails($feature: ID!) {
    feature(id: $feature) {
      id
      name
      code
      ...FeatureForDeleteFeatureDialog
      ...FeatureForFeatureDrawer
    }
  }

  ${FeatureForDeleteFeatureDialogFragmentDoc}
  ${FeatureForFeatureDrawerFragmentDoc}
`

const FeatureDetails = () => {
  const navigate = useNavigate()
  const { hasPermissions } = usePermissions()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { featureId } = useParams()

  const { openDeleteFeatureDialog } = useDeleteFeatureDialog()
  const { openDrawer: openFeatureDrawer } = useFeatureDrawer()
  const { canCopyToProduction, copyToProduction } = useCopyToProduction()
  const { hasFeatureFlag } = useOrganizationInfos()
  const isFeaturesV2Enabled =
    hasFeatureFlag(FeatureFlagEnum.ProductCatalog) &&
    isFeatureFlagActive(FeatureFlags.ENTITLEMENTS_V2)

  const {
    data: featureResult,
    loading: isFeatureLoading,
    error: featureError,
  } = useGetFeatureForDetailsQuery({
    variables: {
      feature: featureId as string,
    },
    skip: !featureId,
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })

  useNotFoundRedirect({
    error: featureError,
    loading: isFeatureLoading,
    redirectTo: FEATURES_ROUTE,
    translateKey: 'text_1777995443788m0uv1vvtz7j',
  })

  const feature = featureResult?.feature

  const actions: MainHeaderAction[] = feature
    ? [
        {
          type: 'dropdown',
          label: translate('text_626162c62f790600f850b6fe'),
          dataTest: 'feature-details-actions',
          items: [
            {
              label: translate('text_1756217474408noiuzsd087w'),
              dataTest: 'feature-details-edit',
              hidden: !hasPermissions(['featuresUpdate']),
              onClick: (closePopper) => {
                if (isFeaturesV2Enabled) {
                  openFeatureDrawer({ feature })
                } else {
                  navigate(generatePath(UPDATE_FEATURE_ROUTE, { featureId: feature.id }))
                }
                closePopper()
              },
            },
            {
              label: translate('text_1752693359315sd2ms0qxvi3'),
              hidden: !hasPermissions(['featuresDelete']),
              onClick: (closePopper) => {
                openDeleteFeatureDialog({
                  feature,
                  callback: () => {
                    navigate(FEATURES_ROUTE)
                  },
                })
                closePopper()
              },
            },
            {
              label: translate('text_1795431906432py065218gdv'),
              dataTest: COPY_TO_PRODUCTION_ACTION_TEST_ID,
              hidden: !canCopyToProduction,
              onClick: (closePopper) => {
                copyToProduction({
                  itemType: CopyToProductionItemTypeEnum.Feature,
                  id: feature.id,
                  code: feature.code,
                })
                closePopper()
              },
            },
          ],
        },
      ]
    : []

  const activeTabContent = useMainHeaderTabContent()

  return (
    <>
      <MainHeader.Configure
        // Only name/code drive `entity`; without this, saving a description-only edit
        // reopens the Edit drawer seeded with the stale description.
        snapshotKey={feature?.description || undefined}
        breadcrumb={[{ label: translate('text_1752692673070k7z0mmf0494'), path: FEATURES_ROUTE }]}
        entity={{
          viewName: feature?.name || '-',
          viewNameLoading: isFeatureLoading,
          metadata: feature?.code || '',
          metadataLoading: isFeatureLoading,
        }}
        actions={{ items: actions, loading: isFeatureLoading }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: generatePath(FEATURE_DETAILS_ROUTE, {
              featureId: featureId as string,
              tab: FeatureDetailsTabsOptionsEnum.overview,
            }),
            content: (
              <DetailsPage.Container className={isFeaturesV2Enabled ? 'pb-0 pt-6' : undefined}>
                {isFeaturesV2Enabled ? <FeatureDetailsOverviewV2 /> : <FeatureDetailsOverview />}
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: generatePath(FEATURE_DETAILS_ROUTE, {
              featureId: featureId as string,
              tab: FeatureDetailsTabsOptionsEnum.activityLogs,
            }),
            content: <FeatureDetailsActivityLogs featureId={featureId as string} />,
            hidden: !isPremium || !hasPermissions(['auditLogsView']),
          },
        ]}
      />

      <>{activeTabContent}</>
    </>
  )
}

export default FeatureDetails
