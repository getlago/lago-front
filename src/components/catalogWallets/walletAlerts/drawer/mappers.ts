import { setResolved, withTriggered } from '~/components/alerts/utils'
import { splitThresholdsHighestFirst } from '~/components/catalogWallets/walletAlerts/walletAlertHelpers'
import { deserializeAmount, serializeAmount } from '~/core/serializers/serializeAmount'
import {
  CurrencyEnum,
  ThresholdInput,
  UpdatePlanWalletAlertInput,
  WalletAlertForDrawerFragment,
} from '~/generated/graphql'

import { WalletAlertFormValues } from './validationSchema'

export const mapFromApiToForm = (
  alert: WalletAlertForDrawerFragment,
  currency: CurrencyEnum,
): WalletAlertFormValues => {
  const { oneTime, recurring } = splitThresholdsHighestFirst(alert.thresholds)

  return {
    name: alert.name ?? '',
    code: alert.code,
    alertType: alert.alertType,
    thresholds: [...oneTime, ...recurring].map((threshold) => ({
      code: threshold.code,
      recurring: threshold.recurring,
      value: String(deserializeAmount(threshold.value, currency)),
      notifyOn: threshold.recurring
        ? setResolved(threshold.notifyOn, false)
        : withTriggered(threshold.notifyOn),
    })),
  }
}

export const mapFromFormToApi = (
  { name, thresholds }: WalletAlertFormValues,
  currency: CurrencyEnum,
): Pick<UpdatePlanWalletAlertInput, 'name'> & { thresholds: ThresholdInput[] } => ({
  name: name.trim() || null,
  thresholds: thresholds.map(({ code, recurring, value, notifyOn }) => ({
    code,
    recurring,
    value: String(serializeAmount(value, currency)),
    notifyOn: recurring ? setResolved(notifyOn, false) : withTriggered(notifyOn),
  })),
})
