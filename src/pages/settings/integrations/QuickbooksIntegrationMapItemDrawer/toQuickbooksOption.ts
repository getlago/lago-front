import { BasicComboBoxData } from '~/components/form'
import { IntegrationItemTypeEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

type QuickbooksOptionSource = {
  externalId: string
  externalName?: string | null
  itemType?: IntegrationItemTypeEnum
  taxRate?: number | null
}

// QuickBooks items and accounts synced by Nango carry no account code, unlike Xero's.
export const toQuickbooksOption = (
  { externalId, externalName, itemType, taxRate }: QuickbooksOptionSource,
  translate?: TranslateFunc,
): BasicComboBoxData => {
  const option: BasicComboBoxData = {
    label: externalName || externalId,
    description: externalId,
    value: stringifyOptionValue({
      externalId,
      externalName: externalName || '',
      externalAccountCode: '',
    }),
  }

  if (itemType !== IntegrationItemTypeEnum.Tax || !translate) return option

  // Only a 0% code stops QuickBooks adding its own tax on top of Lago's.
  return {
    ...option,
    description:
      taxRate === null || taxRate === undefined
        ? translate('text_17960588547648gb89bd34xt')
        : translate('text_1796058854764y2c8zoz5qjy', { taxRate }),
    disabled: taxRate !== 0,
  }
}
