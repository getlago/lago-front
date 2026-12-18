import {
  AggregationTypeEnum,
  ContractAlertTypeEnum,
  ContractAlertWindowTypeEnum,
  FeatureFlagEnum,
} from '~/generated/graphql'

export const LIFETIME_WINDOW_UNSUPPORTED_ERROR = 'text_1797587648321sexkcstrp5b'

export const WINDOW_TYPE_OPTION_TRANSLATION_KEYS: Record<ContractAlertWindowTypeEnum, string> = {
  [ContractAlertWindowTypeEnum.ContractInterval]: 'text_17975876483216h1xqxm5se4',
  [ContractAlertWindowTypeEnum.Lifetime]: 'text_1797587648321pjkf1w1d9qo',
}

export const WINDOW_TYPE_DETAILS_TRANSLATION_KEYS: Record<ContractAlertWindowTypeEnum, string> = {
  [ContractAlertWindowTypeEnum.ContractInterval]: 'text_17975940400153wqkwm8iqii',
  [ContractAlertWindowTypeEnum.Lifetime]: 'text_1797587648321pjkf1w1d9qo',
}

type BillableMetricForWindow = {
  aggregationType: AggregationTypeEnum
  recurring: boolean
}

// `UsageMonitoring::ContractAlerts::CreateService` refuses a lifetime units alert on these metrics.
export const isLifetimeUnitsUnsupported = ({
  aggregationType,
  recurring,
}: BillableMetricForWindow): boolean =>
  aggregationType === AggregationTypeEnum.CustomAgg ||
  (aggregationType === AggregationTypeEnum.UniqueCountAgg && !recurring)

export const isLifetimeWindowDisabled = (
  alertType: ContractAlertTypeEnum | '' | undefined,
  productCode: string | undefined,
  lifetimeUnsupportedProductCodes: Set<string>,
): boolean =>
  alertType === ContractAlertTypeEnum.UsageUnits &&
  !!productCode &&
  lifetimeUnsupportedProductCodes.has(productCode)

export const isAlertWindowVisible = (
  hasFeatureFlag: (flag: FeatureFlagEnum) => boolean,
  windowType: ContractAlertWindowTypeEnum,
): boolean =>
  hasFeatureFlag(FeatureFlagEnum.ContractLifetimeAlerts) ||
  windowType === ContractAlertWindowTypeEnum.Lifetime
