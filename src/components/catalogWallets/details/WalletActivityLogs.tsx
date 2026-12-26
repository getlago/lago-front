import { gql } from '@apollo/client'

import { ActivityLogsSection } from '~/components/activityLogs/ActivityLogsSection'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import {
  ActivityLogsTableDataFragmentDoc,
  LagoApiError,
  useWalletActivityLogsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

import { WalletOwner } from './types'
import { WALLET_DETAILS_CONFIG } from './walletDetailsConfig'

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
  owner: WalletOwner
  walletId: string
}

export const WalletActivityLogs = ({ owner, walletId }: WalletActivityLogsProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()
  const { isPremium } = useCurrentUser()

  const canViewLogs = isPremium && hasPermissions(['auditLogsView'])

  const { data, loading, error, refetch, fetchMore } = useWalletActivityLogsQuery({
    variables: {
      resourceTypes: [WALLET_DETAILS_CONFIG[owner].activityLogResourceType],
      resourceIds: [walletId],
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
        subtitle={translate('text_1798024002955djoqop50e20')}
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
