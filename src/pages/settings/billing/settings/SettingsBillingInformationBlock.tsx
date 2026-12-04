import { Button } from '~/components/designSystem/Button'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { formatAddress } from '~/core/formats/formatAddress'
import { TranslateFunc, useInternationalization } from '~/hooks/core/useInternationalization'

import { useBillingInformationDrawer } from './billingInformationDrawer/useBillingInformationDrawer'

import { BillingBlock } from '../common/BillingBlock'
import { useBillingInformation } from '../common/billingQueries'
import { BillingInformation } from '../common/types'

export const BILLING_INFORMATION_BLOCK_TEST_ID = 'billing-information-block'
export const BILLING_INFORMATION_EDIT_BUTTON_TEST_ID = 'billing-information-edit-button'
export const BILLING_INFORMATION_ROW_TEST_ID = 'billing-information-row'
export const BILLING_INFORMATION_LOADING_TEST_ID = 'billing-information-loading'

const LOADING_ROW_COUNT = 4

type InformationRow = { key: string; label: string; value: string | null }

const getInformationRows = (
  information: BillingInformation,
  translate: TranslateFunc,
): InformationRow[] => [
  { key: 'name', label: translate('text_6419c64eace749372fc72b0f'), value: information.name },
  {
    key: 'taxIdentificationNumber',
    label: translate('text_648053ee819b60364c675d05'),
    value: information.taxIdentificationNumber,
  },
  { key: 'email', label: translate('text_6419c64eace749372fc72b27'), value: information.email },
  {
    key: 'billingAddress',
    label: translate('text_626c0c301a16a600ea06148d'),
    value: formatAddress({
      addressLine1: information.addressLine1,
      addressLine2: information.addressLine2,
      zipcode: information.zipcode,
      city: information.city,
      state: information.state,
      country: information.country,
    }),
  },
]

const InformationRows = ({ information }: { information: BillingInformation }): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <div className="flex flex-col gap-3">
      {getInformationRows(information, translate).map(({ key, label, value }) => (
        <div key={key} className="flex gap-4" data-test={BILLING_INFORMATION_ROW_TEST_ID}>
          <Typography variant="caption" color="grey600" className="w-50 shrink-0">
            {label}
          </Typography>
          <Typography variant="body" color={value ? 'grey700' : 'grey500'} forceBreak>
            {value || translate('text_1744030459568c0h1b5p25u6')}
          </Typography>
        </div>
      ))}
    </div>
  )
}

const InformationRowsSkeleton = (): JSX.Element => (
  <div className="flex flex-col gap-3" data-test={BILLING_INFORMATION_LOADING_TEST_ID}>
    {Array.from({ length: LOADING_ROW_COUNT }, (_, index) => (
      <div key={`billing-information-loading-${index}`} className="flex h-6 items-center gap-4">
        <div className="w-50 shrink-0">
          <Skeleton variant="text" className="w-30" />
        </div>
        <Skeleton variant="text" className="w-60" />
      </div>
    ))}
  </div>
)

export const SettingsBillingInformationBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const information = useBillingInformation()
  const { openDrawer } = useBillingInformationDrawer({ onSaved: information.setData })

  return (
    <BillingBlock
      title={translate('text_632b49e2620ea4c6d96c9662')}
      description={translate('text_1796405859947sn7iit14pcd')}
      action={
        <Button
          variant="inline"
          disabled={information.status !== 'success'}
          onClick={() => {
            if (information.status === 'success') openDrawer(information.data)
          }}
          data-test={BILLING_INFORMATION_EDIT_BUTTON_TEST_ID}
        >
          {translate('text_174669693169993cmj3546tp')}
        </Button>
      }
      query={information}
      // Every field has its own placeholder, so the block never shows an empty state.
      isEmpty={() => false}
      emptyState={null}
      loadingState={<InformationRowsSkeleton />}
      data-test={BILLING_INFORMATION_BLOCK_TEST_ID}
    >
      {(data) => <InformationRows information={data} />}
    </BillingBlock>
  )
}
