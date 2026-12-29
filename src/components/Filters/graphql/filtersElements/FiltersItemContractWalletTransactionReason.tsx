import { getTransactionReasonFilterTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { FiltersFormValues } from '~/components/Filters/presentation/types'
import { ComboBox } from '~/components/form'
import { ContractWalletTransactionReasonEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

type FiltersItemContractWalletTransactionReasonProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemContractWalletTransactionReason = ({
  value,
  setFilterValue,
}: FiltersItemContractWalletTransactionReasonProps): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <ComboBox
      disableClearable
      placeholder={translate('text_66ab42d4ece7e6b7078993b1')}
      data={Object.values(ContractWalletTransactionReasonEnum).map((reason) => ({
        value: reason,
        label: translate(getTransactionReasonFilterTranslationKey(reason)),
      }))}
      onChange={setFilterValue}
      value={value}
    />
  )
}
