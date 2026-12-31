import { gql } from '@apollo/client'

import { ActivityLogsSection } from '~/components/activityLogs/ActivityLogsSection'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  ActivityLogsTableDataFragmentDoc,
  LagoApiError,
  ResourceTypeEnum,
  useContractActivityLogsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  query ContractActivityLogs(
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

type ContractActivityLogsProps = {
  contractId: string
}

export const ContractActivityLogs = ({ contractId }: ContractActivityLogsProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { isPremium } = useCurrentUser()

  const canViewLogs = isPremium && hasPermissions(['auditLogsView'])

  const { data, loading, error, refetch, fetchMore } = useContractActivityLogsQuery({
    variables: {
      resourceTypes: [ResourceTypeEnum.Contract],
      resourceIds: [contractId],
      limit: DEFAULT_PAGE_SIZE,
    },
    notifyOnNetworkStatusChange: true,
    context: { silentErrorCodes: [LagoApiError.FeatureUnavailable] },
    skip: !canViewLogs,
  })

  return (
    <section className="flex flex-1 flex-col">
      <ActivityLogsSection
        subtitle={translate('text_1798645100193670b7khcy7o')}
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
