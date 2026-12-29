import { getTransactionDirectionTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { FiltersFormValues } from '~/components/Filters/presentation/types'
import { ComboBox } from '~/components/form'
import { ContractWalletTransactionDirectionEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

type FiltersItemContractWalletTransactionDirectionProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemContractWalletTransactionDirection = ({
  value,
  setFilterValue,
}: FiltersItemContractWalletTransactionDirectionProps): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <ComboBox
      disableClearable
      placeholder={translate('text_66ab42d4ece7e6b7078993b1')}
      data={Object.values(ContractWalletTransactionDirectionEnum).map((direction) => ({
        value: direction,
        label: translate(getTransactionDirectionTranslationKey(direction)),
      }))}
      onChange={setFilterValue}
      value={value}
    />
  )
}
