import { TypographyColor } from '~/components/designSystem/Typography'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { intlFormatDateTime, TimeFormat, TimezoneFormat } from '~/core/timezone'
import {
  ContractWalletTransaction,
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionStatusEnum,
  CurrencyEnum,
  TimezoneEnum,
} from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

export const TRANSACTION_ID_SEARCH_PARAM = 'transactionId'

export const COLLAPSED_ITEMS_COUNT = 3

export const formatCreditAmount = (
  amountCents: string | number | null | undefined,
  currency: CurrencyEnum,
): string => intlFormatNumber(deserializeAmount(amountCents ?? 0, currency), { currency })

export const formatSignedCreditAmount = ({
  direction,
  creditAmountCents,
  currency,
}: Pick<ContractWalletTransaction, 'direction' | 'creditAmountCents' | 'currency'>): string => {
  const sign = direction === ContractWalletTransactionDirectionEnum.Inbound ? '+' : '-'

  return `${sign}${formatCreditAmount(creditAmountCents, currency)}`
}

export const getCreditAmountColor = ({
  direction,
  status,
}: Pick<ContractWalletTransaction, 'direction' | 'status'>): TypographyColor => {
  if (status !== ContractWalletTransactionStatusEnum.Settled) return 'grey500'
  if (direction === ContractWalletTransactionDirectionEnum.Inbound) return 'success600'

  return 'grey700'
}

type FormatTransactionDateTimeArgs = {
  date: string | null | undefined
  timezone: TimezoneEnum
  translate: TranslateFunc
}

export const formatTransactionDateTime = ({
  date: isoDate,
  timezone,
  translate,
}: FormatTransactionDateTimeArgs): string | undefined => {
  if (!isoDate) return undefined

  const {
    date,
    time,
    timezone: displayedTimezone,
  } = intlFormatDateTime(isoDate, {
    timezone,
    formatTime: TimeFormat.TIME_24_WITH_SECONDS,
    formatTimezone: TimezoneFormat.TIMEZONE_SHORT,
  })

  return translate('text_1798463553730j170tbp2fgh', { date, time, timezone: displayedTimezone })
}
