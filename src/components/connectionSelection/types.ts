import { ConnectionCategory } from '~/components/customerConnections/types'
import { ConnectionBehaviorEnum, ConnectionChoiceInput } from '~/generated/graphql'

/** `undefined` means the choice was never made: the category is omitted from the payload */
export type SelectedConnection = ConnectionChoiceInput | null | undefined

export enum ConnectionBehavior {
  INHERIT = 'inherit',
  SPECIFIC = 'specific',
  SKIP = 'skip',
}

export const deriveConnectionBehavior = (value?: SelectedConnection): ConnectionBehavior => {
  // A `code` key with no value yet IS the "specific" branch mid-selection: without it the radio
  // and the published value would disagree, and the schema could never flag the missing code.
  if (typeof value?.code === 'string') return ConnectionBehavior.SPECIFIC
  if (value?.behavior === ConnectionBehaviorEnum.Skip) return ConnectionBehavior.SKIP

  return ConnectionBehavior.INHERIT
}

// `BillingObjectConnections::ValidateService#validate_choice` rejects a choice carrying both
// `code` and `behavior`, and one carrying neither.
export const toConnectionChoice = (
  behavior: ConnectionBehavior,
  code: string,
): ConnectionChoiceInput => {
  if (behavior === ConnectionBehavior.SPECIFIC) return { code }
  if (behavior === ConnectionBehavior.SKIP) return { behavior: ConnectionBehaviorEnum.Skip }

  return { behavior: ConnectionBehaviorEnum.Inherit }
}

// `ConnectionResolvable#fallback_record`: an object with no choice of its own resolves through its
// parent (a wallet for its top-ups and recurring rules) before the customer default.
export type ParentConnections = Record<ConnectionCategory, SelectedConnection>

type InheritedConnection =
  { source: 'customer' } | { source: 'skip' } | { source: 'specific'; code: string }

export const resolveInheritedConnection = (
  parentConnections: ParentConnections | null,
  category: ConnectionCategory,
): InheritedConnection => {
  const parentConnection = parentConnections?.[category]
  const behavior = deriveConnectionBehavior(parentConnection)

  if (behavior === ConnectionBehavior.SKIP) return { source: 'skip' }
  if (behavior === ConnectionBehavior.SPECIFIC && parentConnection?.code) {
    return { source: 'specific', code: parentConnection.code }
  }

  return { source: 'customer' }
}
