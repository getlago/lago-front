import { useStore } from '@tanstack/react-form'
import { useMemo } from 'react'

import { BasicComboBoxData } from '~/components/form'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'
import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'

import { toFonoaOption } from './toFonoaOption'
import { useFonoaIntegrationItemSearch } from './useFonoaIntegrationItems'
import { fonoaMappingDefaultValues } from './validationSchema'

type FonoaIntegrationMapItemFormWrapperProps = {
  billingEntityKey: string
  items: BasicComboBoxData[]
  isLoading: boolean
  integrationId: string | undefined
}

const defaultProps: FonoaIntegrationMapItemFormWrapperProps = {
  billingEntityKey: '',
  items: [],
  isLoading: false,
  integrationId: undefined,
}

// `ComboBox` clears its field when the selected option leaves `data`, so the mapping already
// stored stays in the list even when a search, or the 1000-item cap, does not return it.
const withSelectedOption = (
  comboboxData: BasicComboBoxData[],
  selectedValue: string | undefined,
  isSearching: boolean,
): BasicComboBoxData[] => {
  if (!selectedValue || comboboxData.some(({ value }) => value === selectedValue)) {
    return comboboxData
  }

  const { externalId, externalName } = extractOptionValue(selectedValue)

  return [
    ...comboboxData,
    { ...toFonoaOption({ externalId: externalId ?? '', externalName }), hidden: isSearching },
  ]
}

export const FonoaIntegrationMapItemFormWrapper = withForm({
  defaultValues: fonoaMappingDefaultValues,
  props: defaultProps,
  render: function FonoaIntegrationMapItemFormWrapperRender({
    form,
    billingEntityKey,
    items,
    isLoading,
    integrationId,
  }) {
    const { translate } = useInternationalization()
    const {
      searchResults,
      isSearching,
      isLoading: isSearchLoading,
      search,
    } = useFonoaIntegrationItemSearch(integrationId)

    const selectedValue = useStore(
      form.store,
      (state) => state.values[billingEntityKey]?.selectedElementValue,
    )

    const isBusy = isLoading || isSearchLoading
    const comboboxData = useMemo(
      () => withSelectedOption(isSearching ? searchResults : items, selectedValue, isSearching),
      [isSearching, searchResults, items, selectedValue],
    )
    const hasListedOption = comboboxData.some(({ hidden }) => !hidden)

    return (
      <div className="mb-8">
        <form.AppField name={`${billingEntityKey}.selectedElementValue`}>
          {(field) => (
            <field.ComboBoxField
              data={comboboxData}
              loading={isBusy}
              label={translate('text_179788946061537zf5iv6jrl')}
              placeholder={translate('text_1797889460615rmj2wl1984r')}
              helperText={
                !isBusy && !hasListedOption ? translate('text_6630ec823adac97d3bf0fb4b') : undefined
              }
              searchQuery={search}
              fetchOnMount={false}
              PopperProps={{ displayInDialog: true }}
            />
          )}
        </form.AppField>
      </div>
    )
  },
})
