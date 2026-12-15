import { gql } from '@apollo/client'
import { useMemo } from 'react'

import { buildExternalIdComboboxData } from '~/components/Filters/graphql/filtersElements/externalIdComboboxData'
import { useFilters } from '~/components/Filters/graphql/useFilters'
import {
  filterDataInlineSeparator,
  FiltersFormValues,
} from '~/components/Filters/presentation/types'
import { ComboBox, TextInput } from '~/components/form'
import { useGetContractsForFilterItemContractLazyQuery } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  query getContractsForFilterItemContract($page: Int, $limit: Int, $searchTerm: String) {
    contracts(page: $page, limit: $limit, searchTerm: $searchTerm) {
      metadata {
        currentPage
        totalPages
      }
      collection {
        id
        externalId
        customer {
          id
          displayName
        }
      }
    }
  }
`

type FiltersItemContractProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemContract = ({
  value,
  setFilterValue,
}: FiltersItemContractProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()

  // The search reads `contracts`, which members without this permission cannot query.
  if (!hasPermissions(['contractsView'])) {
    return (
      <TextInput
        placeholder={translate('text_1741014096283pwl7a5oa69a')}
        value={value?.split(filterDataInlineSeparator)[0]}
        onChange={setFilterValue}
      />
    )
  }

  return <FiltersItemContractComboBox value={value} setFilterValue={setFilterValue} />
}

const FiltersItemContractComboBox = ({
  value,
  setFilterValue,
}: FiltersItemContractProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { displayInDialog } = useFilters()

  const [getContracts, { data, loading }] = useGetContractsForFilterItemContractLazyQuery({
    variables: { page: 1, limit: 10 },
  })

  const comboboxData = useMemo(
    () => buildExternalIdComboboxData(data?.contracts?.collection || [], value),
    [data?.contracts?.collection, value],
  )

  return (
    <ComboBox
      PopperProps={{
        displayInDialog,
      }}
      disableClearable
      searchQuery={getContracts}
      loading={loading}
      placeholder={translate('text_1789489416655gvo52mdwtur')}
      data={comboboxData}
      onChange={setFilterValue}
      value={value}
    />
  )
}
