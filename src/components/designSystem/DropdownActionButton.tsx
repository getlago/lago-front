import { forwardRef, useImperativeHandle, useRef } from 'react'

import { Button } from '~/components/designSystem/Button'
import { IconName } from '~/components/designSystem/Icon'
import { Popper } from '~/components/designSystem/Popper'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { MenuPopper } from '~/styles'

export interface DropdownActionButtonItem {
  label: string
  onClick: (closePopper: () => void) => void | Promise<void>
  disabled?: boolean
  hidden?: boolean
  danger?: boolean
  dataTest?: string
  startIcon?: IconName
  endIcon?: IconName
  tooltip?: string
}

export interface DropdownActionButtonProps {
  label: string
  items: DropdownActionButtonItem[]
  dataTest?: string
  placement?: 'bottom-end' | 'top-end'
  endIcon?: IconName
  disabled?: boolean
  loading?: boolean
}

export interface DropdownActionButtonRef {
  openPopper: () => void
  closePopper: () => void
}

export const DropdownActionButton = forwardRef<DropdownActionButtonRef, DropdownActionButtonProps>(
  (
    {
      label,
      items,
      dataTest,
      placement = 'bottom-end',
      endIcon = 'chevron-down',
      disabled,
      loading,
    },
    ref,
  ) => {
    const popperRef = useRef<DropdownActionButtonRef>(null)

    useImperativeHandle(ref, () => ({
      openPopper: () => popperRef.current?.openPopper(),
      closePopper: () => popperRef.current?.closePopper(),
    }))

    const visibleItems = items.filter((item) => !item.hidden)

    return (
      <Popper
        ref={popperRef}
        PopperProps={{ placement }}
        opener={
          <Button endIcon={endIcon} disabled={disabled} loading={loading} data-test={dataTest}>
            {label}
          </Button>
        }
      >
        {({ closePopper }) => (
          <MenuPopper>
            {visibleItems.map((item) => {
              const button = (
                <Button
                  key={item.label}
                  variant="quaternary"
                  align="left"
                  disabled={item.disabled}
                  danger={item.danger}
                  startIcon={item.startIcon}
                  endIcon={item.endIcon}
                  onClick={() => item.onClick(closePopper)}
                  data-test={item.dataTest}
                >
                  {item.label}
                </Button>
              )

              if (item.tooltip) {
                return (
                  <Tooltip key={item.label} placement="left" title={item.tooltip}>
                    {button}
                  </Tooltip>
                )
              }

              return button
            })}
          </MenuPopper>
        )}
      </Popper>
    )
  },
)

DropdownActionButton.displayName = 'DropdownActionButton'
