import { gql } from '@apollo/client'

import { ActivityLogsSection } from '~/components/activityLogs/ActivityLogsSection'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  ActivityLogsTableDataFragmentDoc,
  LagoApiError,
  ResourceTypeEnum,
  useWalletActivityLogsQuery,
} from '~/generated/graphql'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  query WalletActivityLogs(
    $page: Int
    $limit: Int
    $resourceTypes: [ResourceTypeEnum!]
    $resourceIds: [String!]
  ) {
    activityLogs(
      page: $page
      limit: $limit
      resourceTypes: $resourceTypes
      resourceIds: $resourceIds
    ) {
      collection {
        ...ActivityLogsTableData
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }

  ${ActivityLogsTableDataFragmentDoc}
`

type WalletActivityLogsProps = {
  resourceType: ResourceTypeEnum
  resourceId: string
  subtitle: string
}

export const WalletActivityLogs = ({
  resourceType,
  resourceId,
  subtitle,
}: WalletActivityLogsProps): JSX.Element => {
  const { hasPermissions } = usePermissions()
  const { isPremium } = useCurrentUser()

  const canViewLogs = isPremium && hasPermissions(['auditLogsView'])

  const { data, loading, error, refetch, fetchMore } = useWalletActivityLogsQuery({
    variables: {
      resourceTypes: [resourceType],
      resourceIds: [resourceId],
      limit: DEFAULT_PAGE_SIZE,
    },
    notifyOnNetworkStatusChange: true,
    context: {
      silentErrorCodes: [LagoApiError.FeatureUnavailable],
    },
    skip: !canViewLogs,
  })

  return (
    <section className="flex flex-1 flex-col">
      <ActivityLogsSection
        subtitle={subtitle}
        activityLogs={data?.activityLogs}
        loading={loading}
        error={error}
        refetch={refetch}
        fetchMore={fetchMore}
        sticky
        containerClassName="-mb-px h-auto shrink-0 border-t border-grey-300"
      />
    </section>
  )
}
