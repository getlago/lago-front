import { useStore } from '@tanstack/react-form'
import { useMemo } from 'react'

import { Button } from '~/components/designSystem/Button'
import { BasicComboBoxData } from '~/components/form'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'
import { extractOptionValue } from '~/pages/settings/integrations/common/extractOptionValue'

import { toStripeOption } from './toStripeOption'
import {
  StripeProductsReloadOutcome,
  useStripeIntegrationItemSearch,
} from './useStripeIntegrationItems'
import { stripeMappingDefaultValues } from './validationSchema'

export const STRIPE_MAPPING_RELOAD_BUTTON_TEST_ID = 'stripe-mapping-reload-button'

const NOTHING_LOADED_KEY = 'text_1798734736865cv1hy7dmw1r'
const RELOAD_OUTCOME_KEYS: Record<StripeProductsReloadOutcome, string> = {
  failed: 'text_1798734736866vjo3zp8j89n',
  noProduct: 'text_1798734736866s1udizvk5cl',
}

type StripeIntegrationMapItemFormWrapperProps = {
  billingEntityKey: string
  items: BasicComboBoxData[]
  isLoading: boolean
  reloadOutcome: StripeProductsReloadOutcome | undefined
  integrationId: string | undefined
  onRefresh: () => void
}

const defaultProps: StripeIntegrationMapItemFormWrapperProps = {
  billingEntityKey: '',
  items: [],
  isLoading: false,
  reloadOutcome: undefined,
  integrationId: undefined,
  onRefresh: () => {},
}

// `ComboBox` clears its field when the selected option leaves `data`, so the mapping already
// stored stays in the list even when a search, a reload or the 1000-item cap does not return it.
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
    {
      ...toStripeOption({ externalId: externalId ?? '', externalName }),
      hidden: isSearching,
    },
  ]
}

export const StripeIntegrationMapItemFormWrapper = withForm({
  defaultValues: stripeMappingDefaultValues,
  props: defaultProps,
  render: function StripeIntegrationMapItemFormWrapperRender({
    form,
    billingEntityKey,
    items,
    isLoading,
    reloadOutcome,
    integrationId,
    onRefresh,
  }) {
    const { translate } = useInternationalization()
    const {
      searchResults,
      isSearching,
      isLoading: isSearchLoading,
      search,
    } = useStripeIntegrationItemSearch(integrationId)

    const selectedValue = useStore(
      form.store,
      (state) => state.values[billingEntityKey]?.selectedElementValue,
    )

    const isBusy = isLoading || isSearchLoading
    const comboboxData = useMemo(
      () => withSelectedOption(isSearching ? searchResults : items, selectedValue, isSearching),
      [isSearching, searchResults, items, selectedValue],
    )

    const getHelperText = (): string | undefined => {
      if (isBusy) return undefined
      if (reloadOutcome === 'failed') return translate(RELOAD_OUTCOME_KEYS.failed)
      // Read from the stored list, not from the options shown: a search that finds nothing says
      // nothing about the account.
      if (items.length > 0) return undefined

      return translate(reloadOutcome ? RELOAD_OUTCOME_KEYS[reloadOutcome] : NOTHING_LOADED_KEY)
    }

    return (
      <div className="mb-8 flex flex-row gap-3">
        <div className="flex-1">
          <form.AppField name={`${billingEntityKey}.selectedElementValue`}>
            {(field) => (
              <field.ComboBoxField
                data={comboboxData}
                loading={isBusy}
                label={translate('text_17987347368654b6nkjlm4wd')}
                placeholder={translate('text_1784579021080kajutbc14la')}
                helperText={getHelperText()}
                searchQuery={search}
                fetchOnMount={false}
                PopperProps={{ displayInDialog: true }}
              />
            )}
          </form.AppField>
        </div>
        <Button
          className="mt-8"
          data-test={STRIPE_MAPPING_RELOAD_BUTTON_TEST_ID}
          icon="reload"
          variant="quaternary"
          disabled={isBusy}
          loading={isBusy}
          onClick={onRefresh}
        />
      </div>
    )
  },
})
