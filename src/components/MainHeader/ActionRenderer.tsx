import { FC } from 'react'

import { Button } from '~/components/designSystem/Button'
import { DropdownActionButton } from '~/components/designSystem/DropdownActionButton'
import { Skeleton } from '~/components/designSystem/Skeleton'

import { ACTIONS_BLOCK_TEST_ID } from './mainHeaderTestIds'
import { MainHeaderAction, MainHeaderActionsConfig } from './types'

/** Returns true when a top-level action should be rendered. */
const isVisible = (action: MainHeaderAction): boolean => {
  if (action.type === 'action' || action.type === 'custom') return !action.hidden
  if (action.type === 'dropdown') return action.items.some((item) => !item.hidden)

  return true
}

/**
 * Renders the full actions block: skeleton during loading, action buttons otherwise.
 */
export const ActionsBlock: FC<{
  actions?: MainHeaderActionsConfig
  dataTest?: string
}> = ({ actions, dataTest }) => {
  if (actions?.loading) return <Skeleton variant="text" className="w-30" />

  const visibleActions = actions?.items.filter(isVisible)

  if (!visibleActions || visibleActions.length === 0) return null

  return (
    <div
      className="flex shrink-0 items-center justify-center gap-4"
      data-test={dataTest ?? ACTIONS_BLOCK_TEST_ID}
    >
      {visibleActions.map((action) => (
        <ActionItem key={action.label} action={action} />
      ))}
    </div>
  )
}

/** Renders a single action based on its type. */
const ActionItem: FC<{ action: MainHeaderAction }> = ({ action }) => {
  switch (action.type) {
    case 'dropdown':
      return (
        <DropdownActionButton
          label={action.label}
          items={action.items}
          dataTest={action.dataTest}
        />
      )

    case 'action':
      return (
        <Button
          variant={action.variant ?? 'secondary'}
          startIcon={action.startIcon}
          endIcon={action.endIcon}
          disabled={action.disabled}
          onClick={action.onClick}
          data-test={action.dataTest}
        >
          {action.label}
        </Button>
      )

    case 'custom':
      return <>{action.content}</>
  }
}
