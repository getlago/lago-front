import { gql } from '@apollo/client'
import { useCallback, useMemo, useState } from 'react'
import { generatePath } from 'react-router'

import { Avatar } from '~/components/designSystem/Avatar'
import { Icon } from '~/components/designSystem/Icon'
import { PaginatedContent, usePageSearchParam } from '~/components/designSystem/Pagination'
import { Table, TableColumn } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { useDeleteFeatureDialog } from '~/components/features/DeleteFeatureDialog'
import { useFeatureDrawer } from '~/components/features/featuresV2/useFeatureDrawer'
import { formatCountToMetadata } from '~/components/MainHeader/formatCountToMetadata'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  COPY_TO_PRODUCTION_ACTION_TEST_ID,
  useCopyToProduction,
} from '~/components/sandbox/useCopyToProduction'
import { SearchInput } from '~/components/SearchInput'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { FeatureDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import {
  CREATE_FEATURE_ROUTE,
  FEATURE_DETAILS_ROUTE,
  UPDATE_FEATURE_ROUTE,
} from '~/core/router/ObjectsRoutes'
import { DateFormat, intlFormatDateTime } from '~/core/timezone'
import { FeatureFlags, isFeatureFlagActive } from '~/core/utils/featureFlags'
import {
  CopyToProductionItemTypeEnum,
  FeatureFlagEnum,
  FeatureForFeatureDrawerFragmentDoc,
  FeatureForFeaturesListFragment,
  useGetFeaturesListLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { tw } from '~/styles/utils'

gql`
  fragment FeatureForFeaturesList on FeatureObject {
    id
    name
    code
    createdAt
    subscriptionsCount
    privilegesCount
    ...FeatureForFeatureDrawer
  }

  query getFeaturesList($limit: Int, $page: Int, $searchTerm: String) {
    features(limit: $limit, page: $page, searchTerm: $searchTerm) {
      collection {
        ...FeatureForFeaturesList
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  ${FeatureForFeatureDrawerFragmentDoc}
`

const FeaturesList = () => {
  const navigate = useNavigate()
  const { openDeleteFeatureDialog } = useDeleteFeatureDialog()
  const { openDrawer: openFeatureDrawer } = useFeatureDrawer()
  const { hasPermissions } = usePermissions()
  const { translate } = useInternationalization()
  const { hasFeatureFlag } = useOrganizationInfos()
  // The dev-only local flag keeps this behind a harness until the V2 work is ready
  // for every Product Catalog org, not just the ones whose devtools opted in.
  const isFeaturesV2Enabled =
    hasFeatureFlag(FeatureFlagEnum.ProductCatalog) &&
    isFeatureFlagActive(FeatureFlags.ENTITLEMENTS_V2)

  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const { page, goToPage } = usePageSearchParam()

  const [
    getFeatures,
    {
      data: featuresData,
      error: featuresError,
      loading: featuresLoading,
      variables: featuresVariables,
    },
  ] = useGetFeaturesListLazyQuery({
    notifyOnNetworkStatusChange: true,
    variables: {
      limit: pageSize,
      page,
    },
  })

  const { debouncedSearch, isLoading } = useDebouncedSearch(getFeatures, featuresLoading)

  const canUpdateFeatures = hasPermissions(['featuresUpdate'])
  const canDeleteFeatures = hasPermissions(['featuresDelete'])
  const { canCopyToProduction, copyToProduction } = useCopyToProduction()

  const handleCreateFeature = useCallback((): void => {
    if (isFeaturesV2Enabled) {
      openFeatureDrawer()
      return
    }

    navigate(CREATE_FEATURE_ROUTE)
  }, [isFeaturesV2Enabled, openFeatureDrawer, navigate])

  const tablePlaceholder = useMemo(
    () => ({
      errorState: !!featuresVariables?.searchTerm
        ? {
            title: translate('text_623b53fea66c76017eaebb6e'),
            subtitle: translate('text_63bab307a61c62af497e0599'),
          }
        : {
            title: translate('text_63ac86d797f728a87b2f9fea'),
            subtitle: translate('text_63ac86d797f728a87b2f9ff2'),
            buttonTitle: translate('text_63ac86d797f728a87b2f9ffa'),
            buttonAction: () => location.reload(),
            buttonVariant: 'primary' as const,
          },
      emptyState: !!featuresVariables?.searchTerm
        ? {
            title: translate('text_1751969008731sd4e2mssx90'),
            subtitle: translate('text_66ab48ea4ed9cd01084c60be'),
          }
        : {
            title: translate('text_1752692673070vvbkvtj8pbx'),
            subtitle: translate('text_17526926730702mizvc3o8vm'),
            ...(hasPermissions(['featuresCreate']) && {
              buttonTitle: translate('text_17526926730703ysbxa2g5fj'),
              buttonAction: handleCreateFeature,
              buttonVariant: 'primary' as const,
            }),
          },
    }),
    [featuresVariables?.searchTerm, translate, hasPermissions, handleCreateFeature],
  )

  const featuresTotalCount = featuresData?.features?.metadata?.totalCount

  const countColumn: TableColumn<FeatureForFeaturesListFragment> = isFeaturesV2Enabled
    ? {
        key: 'privilegesCount',
        minWidth: 140,
        textAlign: 'right',
        title: translate('text_179640945105641z8uv6s9li'),
        content: ({ privilegesCount }) => (
          <Typography color="grey600" variant="body">
            {privilegesCount}
          </Typography>
        ),
      }
    : {
        key: 'subscriptionsCount',
        minWidth: 140,
        textAlign: 'right',
        title: translate('text_62d95e42c1e1dfe7376fdf35'),
        content: ({ subscriptionsCount }) => (
          <Typography color="grey600" variant="body">
            {subscriptionsCount}
          </Typography>
        ),
      }

  const columns: TableColumn<FeatureForFeaturesListFragment>[] = [
    {
      key: 'name',
      title: translate('text_6419c64eace749372fc72b0f'),
      maxSpace: true,
      minWidth: 200,
      content: (feature) => (
        <div className="flex items-center gap-3">
          <Avatar size="big" variant="connector">
            <Icon name="switch" color="dark" />
          </Avatar>
          <div>
            <Typography variant="bodyHl" color="grey700">
              {feature.name || '-'}
            </Typography>
            <TypographyWithCopy compact variant="caption" color="grey600">
              {feature.code}
            </TypographyWithCopy>
          </div>
        </div>
      ),
    },
    countColumn,
    {
      key: 'createdAt',
      minWidth: 140,
      title: translate('text_62442e40cea25600b0b6d858'),
      content: ({ createdAt }) => (
        <Typography color="grey600" variant="body">
          {intlFormatDateTime(createdAt, { formatDate: DateFormat.DATE_MED }).date}
        </Typography>
      ),
    },
  ]

  return (
    <>
      <MainHeader.Configure
        entity={{
          viewName: translate('text_1752692673070k7z0mmf0494'),
          metadata: formatCountToMetadata(featuresTotalCount, translate),
          metadataLoading: isLoading && featuresTotalCount === undefined,
        }}
        actions={{
          items: [
            {
              type: 'action',
              label: translate('text_1752693359315fi592i0bpyz'),
              variant: 'primary',
              hidden: !hasPermissions(['featuresCreate']),
              onClick: handleCreateFeature,
            },
          ],
        }}
        filtersSection={
          <SearchInput
            onChange={(value) => {
              goToPage(1)
              debouncedSearch?.(value)
            }}
            placeholder={translate('text_1752692673070xf4wtgsrsum')}
          />
        }
      />

      <PaginatedContent
        insetPager
        metadata={featuresData?.features?.metadata}
        loading={isLoading}
        pageSize={pageSize}
        onPageChange={goToPage}
        onPageSizeChange={(size) => {
          setPageSize(size)
          goToPage(1)
        }}
      >
        <Table
          name="features-list"
          isLoading={isLoading}
          hasError={!!featuresError}
          data={featuresData?.features?.collection ?? []}
          loadingRowCount={pageSize}
          containerSize={{
            default: 16,
            md: 48,
          }}
          containerClassName={tw('-mb-px h-auto shrink-0 border-t border-grey-300')}
          rowSize={72}
          onRowActionLink={(feature) =>
            generatePath(FEATURE_DETAILS_ROUTE, {
              featureId: feature.id,
              tab: FeatureDetailsTabsOptionsEnum.overview,
            })
          }
          placeholder={tablePlaceholder}
          actionColumnTooltip={
            canUpdateFeatures && canDeleteFeatures
              ? () => translate('text_626162c62f790600f850b7b6')
              : undefined
          }
          columns={columns}
          actionColumn={(feature) => {
            const actions: ActionItem<typeof feature>[] = []

            if (canUpdateFeatures && isFeaturesV2Enabled) {
              actions.push({
                title: translate('text_63e51ef4985f0ebd75c212fc'),
                startIcon: 'pen',
                onAction: () => openFeatureDrawer({ feature }),
              })
            } else if (canUpdateFeatures) {
              actions.push({
                title: translate('text_63e51ef4985f0ebd75c212fc'),
                startIcon: 'pen',
                link: ({ id }) => generatePath(UPDATE_FEATURE_ROUTE, { featureId: id }),
              })
            }

            if (canDeleteFeatures) {
              actions.push({
                title: translate('text_63ea0f84f400488553caa786'),
                startIcon: 'trash',
                onAction: async () => {
                  openDeleteFeatureDialog({
                    feature: { id: feature.id },
                  })
                },
              })
            }

            if (canCopyToProduction) {
              actions.push({
                title: translate('text_1795431906432py065218gdv'),
                dataTest: COPY_TO_PRODUCTION_ACTION_TEST_ID,
                startIcon: 'outside',
                onAction: () =>
                  copyToProduction({
                    itemType: CopyToProductionItemTypeEnum.Feature,
                    id: feature.id,
                    code: feature.code,
                  }),
              })
            }

            return actions
          }}
        />
      </PaginatedContent>
    </>
  )
}

export default FeaturesList
