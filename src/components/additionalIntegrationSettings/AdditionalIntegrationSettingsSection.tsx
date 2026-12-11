import { integrationAvatarMapping } from '~/components/avatarMappings'
import { ConnectionBehaviorFields } from '~/components/connectionSelection/ConnectionBehaviorFields'
import { CustomerIntegrationConnectionComboBox } from '~/components/connectionSelection/CustomerIntegrationConnectionComboBox'
import {
  ConnectionBehavior,
  ParentConnections,
  resolveInheritedConnection,
  SelectedConnection,
} from '~/components/connectionSelection/types'
import {
  ConnectionCategory,
  IntegrationConnectionCategory,
} from '~/components/customerConnections/types'
import { Alert } from '~/components/designSystem/Alert'
import { Avatar } from '~/components/designSystem/Avatar'
import { Chip } from '~/components/designSystem/Chip'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import { VIEW_TYPE_INHERIT_LABEL_KEYS, ViewTypeEnum } from '~/core/constants/billingObjectViewTypes'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCustomerIntegrationConnections } from '~/hooks/customer/useCustomerIntegrationConnections'

export const getAdditionalIntegrationSectionTestId = (
  category: IntegrationConnectionCategory,
): string => `additional-integration-section-${category}`

export const getAdditionalIntegrationDefaultChipTestId = (
  category: IntegrationConnectionCategory,
): string => `additional-integration-default-chip-${category}`

export const getAdditionalIntegrationNoDefaultChipTestId = (
  category: IntegrationConnectionCategory,
): string => `additional-integration-no-default-chip-${category}`

export const getAdditionalIntegrationNoConnectionChipTestId = (
  category: IntegrationConnectionCategory,
): string => `additional-integration-no-connection-chip-${category}`

export const ADDITIONAL_INTEGRATION_TAX_DISCLAIMER_TEST_ID = 'additional-integration-tax-disclaimer'

const SECTION_TITLE_KEYS: Record<IntegrationConnectionCategory, string> = {
  [ConnectionCategory.Accounting]: 'text_1789484418604g11y3mfz7wg',
  [ConnectionCategory.Crm]: 'text_1789484418604u9jwo53k9x1',
  [ConnectionCategory.Tax]: 'text_1789484418604tf121luenvy',
}

const SECTION_DESCRIPTION_KEYS: Record<IntegrationConnectionCategory, string> = {
  [ConnectionCategory.Accounting]: 'text_17894722527939a63qfcbsq7',
  [ConnectionCategory.Crm]: 'text_1789472252793b2pou5uhlga',
  [ConnectionCategory.Tax]: 'text_17894722527934hwum28uzp9',
}

const SPECIFIC_SUBLABEL_KEYS: Record<IntegrationConnectionCategory, string> = {
  [ConnectionCategory.Accounting]: 'text_17894844186055sp1oza9yto',
  [ConnectionCategory.Crm]: 'text_1789484418605ycq3wm3ui4f',
  [ConnectionCategory.Tax]: 'text_1789484418605umweat8mggj',
}

const SKIP_LABEL_KEYS: Record<IntegrationConnectionCategory, string> = {
  [ConnectionCategory.Accounting]: 'text_1789472252793qsz047zqj1f',
  [ConnectionCategory.Crm]: 'text_1789472252793xhhxu5hrfl6',
  [ConnectionCategory.Tax]: 'text_178947225279302z0avkir6e',
}

const SKIP_SUBLABEL_KEYS: Record<IntegrationConnectionCategory, string> = {
  [ConnectionCategory.Accounting]: 'text_178947225279345ujz3ib50b',
  [ConnectionCategory.Crm]: 'text_1789472252793k206d5rs8u8',
  [ConnectionCategory.Tax]: 'text_1789472252793d7lq6zbrhzm',
}

interface AdditionalIntegrationSettingsSectionProps {
  category: IntegrationConnectionCategory
  customerId: string
  viewType: ViewTypeEnum
  parentConnections: ParentConnections | null
  value: SelectedConnection
  onChange: (value: SelectedConnection) => void
  error?: string
}

export const AdditionalIntegrationSettingsSection = ({
  category,
  customerId,
  viewType,
  parentConnections,
  value,
  onChange,
  error,
}: AdditionalIntegrationSettingsSectionProps) => {
  const { translate } = useInternationalization()
  const { connections, defaultConnection, loading } = useCustomerIntegrationConnections({
    customerId,
    category,
  })

  const inheritedConnection = resolveInheritedConnection(parentConnections, category)

  const getInheritedConnection = () => {
    if (inheritedConnection.source === 'specific') {
      return connections.find((item) => item.code === inheritedConnection.code)
    }

    return defaultConnection
  }

  const renderBadge = (optionBehavior: ConnectionBehavior) => {
    if (optionBehavior !== ConnectionBehavior.INHERIT) return null
    if (loading) return null

    if (inheritedConnection.source === 'skip') {
      return (
        <Chip
          color="grey600"
          label={translate('text_1789472252793x3dxbqu3x10')}
          data-test={getAdditionalIntegrationNoConnectionChipTestId(category)}
        />
      )
    }

    const badgeConnection = getInheritedConnection()

    if (!badgeConnection) {
      return (
        <Chip
          color="grey600"
          label={translate('text_1789382180711vi1jj3immjw')}
          data-test={getAdditionalIntegrationNoDefaultChipTestId(category)}
        />
      )
    }

    return (
      <Chip
        label={
          <span className="flex items-center gap-2">
            {!!integrationAvatarMapping[badgeConnection.integrationType] && (
              <Avatar size="small" variant="connector-full">
                {integrationAvatarMapping[badgeConnection.integrationType]}
              </Avatar>
            )}
            {badgeConnection.code}
          </span>
        }
        data-test={getAdditionalIntegrationDefaultChipTestId(category)}
      />
    )
  }

  const renderChoiceContent = ({
    behavior,
    code,
    onCodeChange,
  }: {
    behavior: ConnectionBehavior
    code: string
    onCodeChange: (value: string) => void
  }) => {
    if (behavior !== ConnectionBehavior.SPECIFIC) return null

    return (
      <CustomerIntegrationConnectionComboBox
        customerId={customerId}
        category={category}
        value={code}
        onChange={onCodeChange}
        error={error}
        PopperProps={{ displayInDialog: true }}
      />
    )
  }

  return (
    <CenteredPage.PageSection>
      <CenteredPage.PageSectionTitle
        title={translate(SECTION_TITLE_KEYS[category])}
        description={translate(SECTION_DESCRIPTION_KEYS[category])}
      />
      <div data-test={getAdditionalIntegrationSectionTestId(category)}>
        <ConnectionBehaviorFields
          name={`${category}ConnectionBehavior`}
          value={value}
          onChange={onChange}
          labels={{
            [ConnectionBehavior.INHERIT]: {
              label: translate(VIEW_TYPE_INHERIT_LABEL_KEYS[viewType].integrationOption),
            },
            [ConnectionBehavior.SPECIFIC]: {
              label: translate('text_1789374590509lq5ubwjbszf'),
              sublabel: translate(SPECIFIC_SUBLABEL_KEYS[category]),
            },
            [ConnectionBehavior.SKIP]: {
              label: translate(SKIP_LABEL_KEYS[category]),
              sublabel: translate(SKIP_SUBLABEL_KEYS[category]),
            },
          }}
          renderBadge={renderBadge}
          renderChoiceContent={renderChoiceContent}
        />
      </div>
      {category === ConnectionCategory.Tax && (
        <Alert type="info" data-test={ADDITIONAL_INTEGRATION_TAX_DISCLAIMER_TEST_ID}>
          {translate('text_1789484418605toonu3phjvh')}
        </Alert>
      )}
    </CenteredPage.PageSection>
  )
}
