import { FiltersFormValues } from '~/components/Filters/presentation/types'
import { TextInput } from '~/components/form'
import { useInternationalization } from '~/hooks/core/useInternationalization'

type FiltersItemContractWalletTransactionAllocationCodeProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemContractWalletTransactionAllocationCode = ({
  value,
  setFilterValue,
}: FiltersItemContractWalletTransactionAllocationCodeProps): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <TextInput
      placeholder={translate('text_645bb193927b375079d28b02')}
      value={value}
      onChange={(val) => setFilterValue(val)}
    />
  )
}
