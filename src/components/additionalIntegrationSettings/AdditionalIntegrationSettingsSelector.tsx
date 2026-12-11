import { useEffect, useRef } from 'react'

import {
  ConnectionBehavior,
  deriveConnectionBehavior,
  ParentConnections,
} from '~/components/connectionSelection/types'
import { CONNECTION_CATEGORY_SHORT_LABEL_KEYS } from '~/components/customerConnections/types'
import { Button } from '~/components/designSystem/Button'
import { Selector } from '~/components/designSystem/Selector'
import { VIEW_TYPE_INHERIT_LABEL_KEYS, ViewTypeEnum } from '~/core/constants/billingObjectViewTypes'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import {
  ADDITIONAL_INTEGRATION_CATEGORIES,
  AdditionalIntegrationSettingsValues,
} from './additionalIntegrationSettingsSchema'
import { useAdditionalIntegrationSettingsDrawer } from './useAdditionalIntegrationSettingsDrawer'

export const ADDITIONAL_INTEGRATION_SETTINGS_SELECTOR_TEST_ID =
  'additional-integration-settings-selector'

export const ADDITIONAL_INTEGRATION_SUMMARY_KEY_BY_BEHAVIOR: Record<
  Exclude<ConnectionBehavior, ConnectionBehavior.INHERIT>,
  string
> = {
  [ConnectionBehavior.SPECIFIC]: 'text_17893745905100lz4yq92hs3',
  [ConnectionBehavior.SKIP]: 'text_1789472252793x3dxbqu3x10',
}

interface AdditionalIntegrationSettingsSelectorProps {
  customerId: string
  viewType: ViewTypeEnum
  parentConnections: ParentConnections | null
  values: AdditionalIntegrationSettingsValues
  onChange: (values: AdditionalIntegrationSettingsValues) => void
  autoOpen?: boolean
  'data-test'?: string
}

export const AdditionalIntegrationSettingsSelector = ({
  customerId,
  viewType,
  parentConnections,
  values,
  onChange,
  autoOpen = false,
  'data-test': dataTest = ADDITIONAL_INTEGRATION_SETTINGS_SELECTOR_TEST_ID,
}: AdditionalIntegrationSettingsSelectorProps) => {
  const { translate } = useInternationalization()
  const { openDrawer } = useAdditionalIntegrationSettingsDrawer({
    customerId,
    viewType,
    parentConnections,
    onSave: onChange,
  })

  const hasAutoOpened = useRef(false)

  useEffect(() => {
    if (!autoOpen || hasAutoOpened.current) return

    hasAutoOpened.current = true
    openDrawer(values)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen])

  const getSubtitle = (): string => {
    const segments = ADDITIONAL_INTEGRATION_CATEGORIES.reduce<string[]>((acc, category) => {
      const behavior = deriveConnectionBehavior(values[category])

      if (behavior === ConnectionBehavior.INHERIT) return acc

      return [
        ...acc,
        `${translate(CONNECTION_CATEGORY_SHORT_LABEL_KEYS[category])}: ${translate(ADDITIONAL_INTEGRATION_SUMMARY_KEY_BY_BEHAVIOR[behavior])}`,
      ]
    }, [])

    if (!segments.length) {
      return translate(VIEW_TYPE_INHERIT_LABEL_KEYS[viewType].integrationSummary)
    }

    return segments.join(' • ')
  }

  return (
    <Selector
      icon="plug"
      title={translate('text_1789484166778dwpk49ynwbz')}
      subtitle={getSubtitle()}
      endContent={<Button icon="chevron-right-filled" variant="quaternary" tabIndex={-1} />}
      onClick={() => openDrawer(values)}
      data-test={dataTest}
    />
  )
}
