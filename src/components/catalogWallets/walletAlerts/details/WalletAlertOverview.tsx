import {
  splitThresholdsHighestFirst,
  WALLET_ALERT_TYPE_TRANSLATION_KEYS,
} from '~/components/catalogWallets/walletAlerts/walletAlertHelpers'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { CurrencyEnum, NotifyOnEnum, WalletAlertForDrawerFragment } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

export const WALLET_ALERT_OVERVIEW_EDIT_TEST_ID = 'wallet-alert-overview-edit'
export const WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID = 'wallet-alert-overview-thresholds'
export const WALLET_ALERT_OVERVIEW_RECURRING_TEST_ID = 'wallet-alert-overview-recurring'

type WalletAlertOverviewProps = {
  alert: WalletAlertForDrawerFragment
  currency: CurrencyEnum
  onEdit?: () => void
}

export const WalletAlertOverview = ({
  alert,
  currency,
  onEdit,
}: WalletAlertOverviewProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { oneTime, recurring } = splitThresholdsHighestFirst(alert.thresholds)

  const toRow = (
    label: string,
    { code, value, notifyOn }: WalletAlertForDrawerFragment['thresholds'][number],
  ): string[] => [
    label,
    intlFormatNumber(deserializeAmount(value, currency), { currency }),
    code || '-',
    translate(
      notifyOn.includes(NotifyOnEnum.Resolved)
        ? 'text_65251f46339c650084ce0d57'
        : 'text_65251f4cd55aeb004e5aa5ef',
    ),
  ]

  const header = [
    '',
    translate('text_1724179887723eh12a0kqbdw'),
    translate('text_1748334091887k4p2p41jdou'),
    translate('text_1792439710542ctc2yq2zptb'),
  ]

  return (
    <section className="flex flex-col gap-6">
      <SectionHeader
        title={translate('text_628cf761cbe6820138b8f2e4')}
        description={translate('text_1798639779908oxngoetma1i')}
        contentClassName="gap-2"
        action={
          onEdit && {
            label: translate('text_1746546924392wfvshvfrjos'),
            dataTest: WALLET_ALERT_OVERVIEW_EDIT_TEST_ID,
            onClick: onEdit,
          }
        }
      />

      <div className="flex flex-col gap-4">
        <DetailsPage.InfoGrid
          grid={[
            { label: translate('text_1773051593208t1k4f2qw7z9'), value: alert.name || '-' },
            {
              label: translate('text_1773051593209lul0ssht3rk'),
              value: (
                <TypographyWithCopy compact variant="body" color="grey700">
                  {alert.code}
                </TypographyWithCopy>
              ),
            },
          ]}
        />
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_6560809c38fb9de88d8a52fb'),
              value: translate(WALLET_ALERT_TYPE_TRANSLATION_KEYS[alert.alertType]),
            },
          ]}
        />

        {oneTime.length > 0 && (
          <div data-test={WALLET_ALERT_OVERVIEW_THRESHOLDS_TEST_ID}>
            <DetailsPage.TableDisplay
              name="wallet-alert-thresholds"
              className="table-fixed"
              header={header}
              body={oneTime.map((threshold, index) =>
                toRow(
                  translate(
                    index === 0 ? 'text_17913640764735guuliakuv6' : 'text_1724179887723917j8ezkd9v',
                  ),
                  threshold,
                ),
              )}
            />
          </div>
        )}

        {recurring.length > 0 && (
          <div data-test={WALLET_ALERT_OVERVIEW_RECURRING_TEST_ID}>
            <DetailsPage.TableDisplay
              name="wallet-alert-recurring-threshold"
              className="table-fixed"
              header={oneTime.length ? undefined : header}
              body={recurring.map((threshold) =>
                toRow(translate('text_1791364076473tj13xy14d28'), threshold),
              )}
            />
          </div>
        )}
      </div>
    </section>
  )
}
