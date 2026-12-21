import { gql } from '@apollo/client'
import { useMemo } from 'react'

import { buildExternalIdComboboxData } from '~/components/Filters/graphql/filtersElements/externalIdComboboxData'
import { useFilters } from '~/components/Filters/graphql/useFilters'
import {
  filterDataInlineSeparator,
  FiltersFormValues,
} from '~/components/Filters/presentation/types'
import { ComboBox, TextInput } from '~/components/form'
import { useGetSubscriptionsForFilterItemSubscriptionLazyQuery } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { usePermissions } from '~/hooks/usePermissions'

gql`
  query getSubscriptionsForFilterItemSubscription($page: Int, $limit: Int, $searchTerm: String) {
    subscriptions(page: $page, limit: $limit, searchTerm: $searchTerm) {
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

type FiltersItemSubscriptionProps = {
  value: FiltersFormValues['filters'][0]['value']
  setFilterValue: (value: string) => void
}

export const FiltersItemSubscription = ({
  value,
  setFilterValue,
}: FiltersItemSubscriptionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { hasPermissions } = usePermissions()

  // The search reads `subscriptions`, which members without this permission cannot query.
  if (!hasPermissions(['subscriptionsView'])) {
    return (
      <TextInput
        placeholder={translate('text_1741014096283pwl7a5oa69a')}
        value={value?.split(filterDataInlineSeparator)[0]}
        onChange={setFilterValue}
      />
    )
  }

  return <FiltersItemSubscriptionComboBox value={value} setFilterValue={setFilterValue} />
}

const FiltersItemSubscriptionComboBox = ({
  value,
  setFilterValue,
}: FiltersItemSubscriptionProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { displayInDialog } = useFilters()

  const [getSubscriptions, { data, loading }] =
    useGetSubscriptionsForFilterItemSubscriptionLazyQuery({
      variables: { page: 1, limit: 10 },
    })

  const comboboxData = useMemo(
    () => buildExternalIdComboboxData(data?.subscriptions?.collection || [], value),
    [data?.subscriptions?.collection, value],
  )

  return (
    <ComboBox
      PopperProps={{
        displayInDialog,
      }}
      disableClearable
      searchQuery={getSubscriptions}
      loading={loading}
      placeholder={translate('text_1792500580727qzy8yr8g3po')}
      data={comboboxData}
      onChange={setFilterValue}
      value={value}
    />
  )
}
