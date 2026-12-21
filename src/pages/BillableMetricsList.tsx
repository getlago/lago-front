import { gql } from '@apollo/client'
import { useState } from 'react'
import { generatePath } from 'react-router'

import { useDeleteBillableMetricDialog } from '~/components/billableMetrics/DeleteBillableMetricDialog'
import { Avatar } from '~/components/designSystem/Avatar'
import { Icon } from '~/components/designSystem/Icon'
import { PaginatedContent, usePageSearchParam } from '~/components/designSystem/Pagination'
import { Table, TableColumn, TablePlaceholder } from '~/components/designSystem/Table/Table'
import { ActionItem } from '~/components/designSystem/Table/types'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { formatCountToMetadata } from '~/components/MainHeader/formatCountToMetadata'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  COPY_TO_PRODUCTION_ACTION_TEST_ID,
  useCopyToProduction,
} from '~/components/sandbox/useCopyToProduction'
import { SearchInput } from '~/components/SearchInput'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { BillableMetricDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import {
  BILLABLE_METRIC_DETAILS_ROUTE,
  CREATE_BILLABLE_METRIC_ROUTE,
  DUPLICATE_BILLABLE_METRIC_ROUTE,
  UPDATE_BILLABLE_METRIC_ROUTE,
  useNavigate,
} from '~/core/router'
import {
  BillableMetricItemFragment,
  CopyToProductionItemTypeEnum,
  useBillableMetricsLazyQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useDebouncedSearch } from '~/hooks/useDebouncedSearch'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { usePermissions } from '~/hooks/usePermissions'
import { tw } from '~/styles/utils'

gql`
  fragment BillableMetricItem on BillableMetric {
    id
    name
    code
    createdAt
  }

  query billableMetrics($page: Int, $limit: Int, $searchTerm: String) {
    billableMetrics(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
        totalCount
      }
      collection {
        ...BillableMetricItem
      }
    }
  }
`

const BillableMetricsList = () => {
  const { translate, locale } = useInternationalization()
  const navigate = useNavigate()
  const { hasPermissions } = usePermissions()
  const { intlFormatDateTimeOrgaTZ } = useOrganizationInfos()
  const { openDeleteBillableMetricDialog } = useDeleteBillableMetricDialog()
  const { canCopyToProduction, copyToProduction } = useCopyToProduction()
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE)
  const { page, goToPage } = usePageSearchParam()
  const [getBillableMetrics, { data, error, loading, variables }] = useBillableMetricsLazyQuery({
    variables: { limit: pageSize, page },
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'network-only',
    nextFetchPolicy: 'network-only',
  })
  const { debouncedSearch, isLoading } = useDebouncedSearch(getBillableMetrics, loading)

  const canUpdateBillableMetrics = hasPermissions(['billableMetricsUpdate'])
  const canDeleteBillableMetrics = hasPermissions(['billableMetricsDelete'])
  const canCreateBillableMetrics = hasPermissions(['billableMetricsCreate'])

  const getActions = ({
    id,
    code,
    name,
  }: BillableMetricItemFragment): ActionItem<{ id: string }>[] => {
    const actions: ActionItem<{ id: string }>[] = []

    if (canUpdateBillableMetrics) {
      actions.push({
        startIcon: 'pen',
        title: translate('text_6256de3bba111e00b3bfa531'),
        link: () =>
          generatePath(UPDATE_BILLABLE_METRIC_ROUTE, {
            billableMetricId: id,
          }),
      })
    }

    if (canCreateBillableMetrics) {
      actions.push({
        startIcon: 'duplicate',
        title: translate('text_64fa170e02f348164797a6af'),
        link: () =>
          generatePath(DUPLICATE_BILLABLE_METRIC_ROUTE, {
            billableMetricId: id,
          }),
      })
    }

    if (canDeleteBillableMetrics) {
      actions.push({
        startIcon: 'trash',
        title: translate('text_6256de3bba111e00b3bfa533'),
        onAction: () => {
          openDeleteBillableMetricDialog({ billableMetric: { id, name } })
        },
      })
    }

    if (canCopyToProduction) {
      actions.push({
        startIcon: 'outside',
        title: translate('text_1795431906432py065218gdv'),
        dataTest: COPY_TO_PRODUCTION_ACTION_TEST_ID,
        onAction: () =>
          copyToProduction({
            itemType: CopyToProductionItemTypeEnum.BillableMetric,
            id,
            code,
          }),
      })
    }

    return actions
  }

  const billableMetricsTotalCount = data?.billableMetrics?.metadata?.totalCount

  const getRowLink = ({ id }: BillableMetricItemFragment) =>
    generatePath(BILLABLE_METRIC_DETAILS_ROUTE, {
      billableMetricId: id,
      tab: BillableMetricDetailsTabsOptionsEnum.overview,
    })

  const columns: TableColumn<BillableMetricItemFragment>[] = [
    {
      key: 'name',
      title: translate('text_623b497ad05b960101be343e'),
      minWidth: 200,
      maxSpace: true,
      content: ({ name, code }) => (
        <div className="flex items-center gap-3">
          <Avatar size="big" variant="connector">
            <Icon name="pulse" color="dark" />
          </Avatar>
          <div>
            <Typography color="textSecondary" variant="bodyHl" noWrap>
              {name}
            </Typography>
            <TypographyWithCopy compact noWrap variant="caption">
              {code}
            </TypographyWithCopy>
          </div>
        </div>
      ),
    },
    {
      key: 'createdAt',
      title: translate('text_623b497ad05b960101be3440'),
      minWidth: 140,
      content: ({ createdAt }) => (
        <Typography variant="body" color="grey600">
          {intlFormatDateTimeOrgaTZ(createdAt).date}
        </Typography>
      ),
    },
  ]

  const getActionColumnTooltip = (billableMetric: BillableMetricItemFragment) => {
    const actions = getActions(billableMetric)

    if (!actions.length) return ''

    const listLocale = locale === 'en' ? 'en-GB' : locale

    return new Intl.ListFormat(listLocale, { type: 'disjunction' }).format(
      actions.map((a) => String(a.title)),
    )
  }

  const placeholder: TablePlaceholder = {
    errorState: !!variables?.searchTerm
      ? {
          title: translate('text_623b53fea66c76017eaebb6e'),
          subtitle: translate('text_63bab307a61c62af497e0599'),
        }
      : {
          title: translate('text_623b53fea66c76017eaebb6e'),
          subtitle: translate('text_623b53fea66c76017eaebb76'),
          buttonTitle: translate('text_623b53fea66c76017eaebb7a'),
          buttonAction: () => location.reload(),
          buttonVariant: 'primary',
        },
    emptyState: !!variables?.searchTerm
      ? {
          title: translate('text_63bab307a61c62af497e05a2'),
          subtitle: translate('text_63bab307a61c62af497e05a4'),
        }
      : {
          title: translate('text_623b53fea66c76017eaebb70'),
          subtitle: translate('text_623b53fea66c76017eaebb78'),
          ...(canCreateBillableMetrics && {
            buttonTitle: translate('text_623b53fea66c76017eaebb7c'),
            buttonAction: () => navigate(CREATE_BILLABLE_METRIC_ROUTE),
            buttonVariant: 'primary',
          }),
        },
  }

  return (
    <>
      <MainHeader.Configure
        entity={{
          viewName: translate('text_623b497ad05b960101be3438'),
          metadata: formatCountToMetadata(billableMetricsTotalCount, translate),
          metadataLoading: isLoading && billableMetricsTotalCount === undefined,
        }}
        actions={{
          items: [
            {
              type: 'action',
              label: translate('text_623b497ad05b960101be343a'),
              variant: 'primary',
              hidden: !hasPermissions(['billableMetricsCreate']),
              onClick: () => navigate(CREATE_BILLABLE_METRIC_ROUTE),
              dataTest: 'create-bm',
            },
          ],
        }}
        filtersSection={
          <SearchInput
            onChange={(value) => {
              goToPage(1)
              debouncedSearch?.(value)
            }}
            placeholder={translate('text_63ba9ee977a67c9693f50aea')}
          />
        }
      />

      <PaginatedContent
        insetPager
        metadata={data?.billableMetrics?.metadata}
        loading={isLoading}
        pageSize={pageSize}
        onPageChange={goToPage}
        onPageSizeChange={(size) => {
          setPageSize(size)
          goToPage(1)
        }}
      >
        <Table
          name="billable-metrics-list"
          data={data?.billableMetrics?.collection ?? []}
          loadingRowCount={pageSize}
          containerSize={{
            default: 16,
            md: 48,
          }}
          containerClassName={tw('-mb-px h-auto shrink-0 border-t border-grey-300')}
          rowSize={72}
          isLoading={isLoading}
          hasError={!!error}
          onRowActionLink={getRowLink}
          columns={columns}
          actionColumnTooltip={getActionColumnTooltip}
          actionColumn={getActions}
          placeholder={placeholder}
        />
      </PaginatedContent>
    </>
  )
}

export default BillableMetricsList
