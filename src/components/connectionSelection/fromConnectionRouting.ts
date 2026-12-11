import { ConnectionCategory } from '~/components/customerConnections/types'
import {
  ConnectionBehaviorEnum,
  ConnectionCategoryEnum,
  ConnectionResolvedBehaviorEnum,
} from '~/generated/graphql'

import { ParentConnections, SelectedConnection } from './types'

type ConnectionRoutingRow = {
  category: ConnectionCategoryEnum
  behavior: ConnectionResolvedBehaviorEnum
  code?: string | null
}

export const findConnectionRouting = <T extends ConnectionRoutingRow>(
  connections: T[] | null | undefined,
  category: ConnectionCategoryEnum,
): T | undefined => connections?.find((routing) => routing.category === category)

/**
 * `inherit` carries the customer default's code, so reading `code` without branching on
 * `behavior` would turn an inherited routing into an explicit override on the next save.
 */
export const toSelectedConnection = (
  routing: ConnectionRoutingRow | undefined,
): SelectedConnection => {
  if (routing?.behavior === ConnectionResolvedBehaviorEnum.Skip) {
    return { behavior: ConnectionBehaviorEnum.Skip }
  }

  if (routing?.behavior === ConnectionResolvedBehaviorEnum.Specific && routing.code) {
    return { code: routing.code }
  }

  return undefined
}

const CATEGORY_ENUM_BY_CATEGORY: Record<ConnectionCategory, ConnectionCategoryEnum> = {
  [ConnectionCategory.Payment]: ConnectionCategoryEnum.Payment,
  [ConnectionCategory.Accounting]: ConnectionCategoryEnum.Accounting,
  [ConnectionCategory.Crm]: ConnectionCategoryEnum.Crm,
  [ConnectionCategory.Tax]: ConnectionCategoryEnum.Tax,
}

export const toParentConnections = (
  connections: ConnectionRoutingRow[] | null | undefined,
): ParentConnections => ({
  [ConnectionCategory.Payment]: toSelectedConnection(
    findConnectionRouting(connections, CATEGORY_ENUM_BY_CATEGORY[ConnectionCategory.Payment]),
  ),
  [ConnectionCategory.Accounting]: toSelectedConnection(
    findConnectionRouting(connections, CATEGORY_ENUM_BY_CATEGORY[ConnectionCategory.Accounting]),
  ),
  [ConnectionCategory.Crm]: toSelectedConnection(
    findConnectionRouting(connections, CATEGORY_ENUM_BY_CATEGORY[ConnectionCategory.Crm]),
  ),
  [ConnectionCategory.Tax]: toSelectedConnection(
    findConnectionRouting(connections, CATEGORY_ENUM_BY_CATEGORY[ConnectionCategory.Tax]),
  ),
})
