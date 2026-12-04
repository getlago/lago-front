import { SettingsListItem, SettingsListItemHeader } from '~/components/layouts/Settings'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { BillingEmptyState } from '../common/BillingEmptyState'

export const BILLING_USAGE_DETAILS_BLOCK_TEST_ID = 'billing-usage-details-block'
export const BILLING_USAGE_DETAILS_EMPTY_STATE_TEST_ID = 'billing-usage-details-empty-state'

// The daily usage charts have no data source yet: the block keeps its place and loads nothing.
export const UsageDetailsBlock = (): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <SettingsListItem data-test={BILLING_USAGE_DETAILS_BLOCK_TEST_ID}>
      <SettingsListItemHeader label={translate('text_1741943835752ac5uwdgkvfj')} />

      <BillingEmptyState
        title={translate('text_17964050314545jb0m5zqpmz')}
        subtitle={translate('text_1796405031454wsm8u0sewjw')}
        data-test={BILLING_USAGE_DETAILS_EMPTY_STATE_TEST_ID}
      />
    </SettingsListItem>
  )
}
