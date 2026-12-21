import { useEffect, useRef } from 'react'

import {
  ConnectionBehavior,
  deriveConnectionBehavior,
  ParentConnections,
  SelectedConnection,
} from '~/components/connectionSelection/types'
import { Button } from '~/components/designSystem/Button'
import { Selector } from '~/components/designSystem/Selector'
import { SelectedPaymentMethod } from '~/components/paymentMethodSelection/types'
import { VIEW_TYPE_INHERIT_LABEL_KEYS, ViewTypeEnum } from '~/core/constants/billingObjectViewTypes'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { ConnectionPaymentSettingsValues } from './connectionPaymentSettingsSchema'
import { seedConnection } from './seedConnection'
import { useConnectionPaymentSettingsDrawer } from './useConnectionPaymentSettingsDrawer'

export const CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID = 'connection-payment-settings-selector'

export const CONNECTION_SUMMARY_KEY_BY_BEHAVIOR: Record<
  Exclude<ConnectionBehavior, ConnectionBehavior.INHERIT>,
  string
> = {
  [ConnectionBehavior.SPECIFIC]: 'text_17893745905100lz4yq92hs3',
  [ConnectionBehavior.SKIP]: 'text_1789374590510hii2b0bdqhl',
}

interface ConnectionPaymentSettingsSelectorProps {
  viewType: ViewTypeEnum
  customerId: string
  parentConnections: ParentConnections | null
  connection: SelectedConnection
  paymentMethod: SelectedPaymentMethod
  paymentMethodSummary?: string
  onChange: (values: ConnectionPaymentSettingsValues) => void
  autoOpen?: boolean
  'data-test'?: string
}

export const ConnectionPaymentSettingsSelector = ({
  viewType,
  customerId,
  parentConnections,
  connection,
  paymentMethod,
  paymentMethodSummary,
  onChange,
  autoOpen = false,
  'data-test': dataTest = CONNECTION_PAYMENT_SETTINGS_SELECTOR_TEST_ID,
}: ConnectionPaymentSettingsSelectorProps) => {
  const { translate } = useInternationalization()
  const { openDrawer } = useConnectionPaymentSettingsDrawer({
    viewType,
    customerId,
    parentConnections,
    onSave: onChange,
  })

  const seededConnection = seedConnection(connection, paymentMethod)

  const hasAutoOpened = useRef(false)

  useEffect(() => {
    if (!autoOpen || hasAutoOpened.current) return

    hasAutoOpened.current = true
    openDrawer({ connection: seededConnection, paymentMethod })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen])

  const getConnectionSummaryKey = (): string => {
    const behavior = deriveConnectionBehavior(seededConnection)

    if (behavior === ConnectionBehavior.INHERIT) {
      return VIEW_TYPE_INHERIT_LABEL_KEYS[viewType].paymentSummary
    }

    return CONNECTION_SUMMARY_KEY_BY_BEHAVIOR[behavior]
  }

  return (
    <Selector
      icon="coin-dollar"
      title={translate('text_17828013737948943pe3k8nc')}
      subtitle={[translate(getConnectionSummaryKey()), paymentMethodSummary]
        .filter(Boolean)
        .join(' • ')}
      endContent={<Button icon="chevron-right-filled" variant="quaternary" tabIndex={-1} />}
      onClick={() => openDrawer({ connection: seededConnection, paymentMethod })}
      data-test={dataTest}
    />
  )
}
