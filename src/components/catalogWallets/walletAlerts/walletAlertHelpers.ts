import { AlertThreshold, WalletAlertTypeEnum } from '~/generated/graphql'

export const WALLET_ALERT_TYPE_TRANSLATION_KEYS: Record<WalletAlertTypeEnum, string> = {
  [WalletAlertTypeEnum.Balance]: 'text_65ae73ebe3a66bec2b91d747',
  [WalletAlertTypeEnum.OngoingBalance]: 'text_65ae73ebe3a66bec2b91d75f',
}

export const splitThresholdsHighestFirst = <T extends Pick<AlertThreshold, 'recurring' | 'value'>>(
  thresholds: T[],
): { oneTime: T[]; recurring: T[] } => ({
  oneTime: thresholds
    .filter(({ recurring }) => !recurring)
    .sort((a, b) => Number(b.value) - Number(a.value)),
  recurring: thresholds.filter(({ recurring }) => recurring),
})
