import { getTransactionStatusTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { FiltersFormValues } from '~/components/Filters/presentation/types'
import { ComboBox } from '~/components/form'
import { ContractWalletTransactionStatusEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

type FiltersItemContractWalletTransactionStatusProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemContractWalletTransactionStatus = ({
  value,
  setFilterValue,
}: FiltersItemContractWalletTransactionStatusProps): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <ComboBox
      disableClearable
      placeholder={translate('text_66ab42d4ece7e6b7078993b1')}
      data={Object.values(ContractWalletTransactionStatusEnum).map((status) => ({
        value: status,
        label: translate(getTransactionStatusTranslationKey(status)),
      }))}
      onChange={setFilterValue}
      value={value}
    />
  )
}
