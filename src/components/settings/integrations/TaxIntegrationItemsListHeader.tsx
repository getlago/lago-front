import { Button } from '~/components/designSystem/Button'
import { Popper } from '~/components/designSystem/Popper'
import { Typography } from '~/components/designSystem/Typography'
import { SearchInput } from '~/components/SearchInput'
import { MappableTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { MenuPopper } from '~/styles'

import { TaxIntegrationItemsListSearch } from './useTaxIntegrationItemsListFetch'
import {
  SelectedItemTypeEnum,
  SelectedItemTypeEnumTranslation,
  useIntegrationItemsListSelection,
} from './useIntegrationItemsListSelection'

type TaxIntegrationItemsListHeaderProps = ReturnType<typeof useIntegrationItemsListSelection> &
  Pick<
    TaxIntegrationItemsListSearch,
    'debouncedSearchAddons' | 'debouncedSearchBillableMetrics' | 'debouncedSearchProducts'
  >

const TaxIntegrationItemsListHeader = ({
  selectedItemType,
  setSelectedItemType,
  canViewProducts,
  canViewLegacyMappingTypes,
  debouncedSearchAddons,
  debouncedSearchBillableMetrics,
  debouncedSearchProducts,
}: TaxIntegrationItemsListHeaderProps) => {
  const { translate } = useInternationalization()

  return (
    <div className="flex h-nav items-center justify-between px-12 shadow-b">
      <div className="flex items-center gap-3">
        <Typography variant="body" color="grey600">
          {translate('text_6630e3210c13c500cd398e95')}
        </Typography>
        <Popper
          PopperProps={{ placement: 'bottom-end' }}
          opener={
            <Button endIcon="chevron-down" variant="secondary">
              {translate(SelectedItemTypeEnumTranslation[selectedItemType])}
            </Button>
          }
        >
          {({ closePopper }) => (
            <MenuPopper>
              <Button
                variant="quaternary"
                fullWidth
                align="left"
                onClick={() => {
                  setSelectedItemType(SelectedItemTypeEnum.Default)
                  closePopper()
                }}
              >
                {translate('text_65281f686a80b400c8e2f6d1')}
              </Button>
              {canViewLegacyMappingTypes && (
                <>
                  <Button
                    variant="quaternary"
                    align="left"
                    fullWidth
                    onClick={() => {
                      setSelectedItemType(MappableTypeEnum.AddOn)
                      closePopper()
                    }}
                  >
                    {translate('text_629728388c4d2300e2d3801a')}
                  </Button>
                  <Button
                    variant="quaternary"
                    align="left"
                    fullWidth
                    onClick={() => {
                      setSelectedItemType(MappableTypeEnum.BillableMetric)
                      closePopper()
                    }}
                  >
                    {translate('text_623b497ad05b960101be3438')}
                  </Button>
                </>
              )}
              {canViewProducts && (
                <Button
                  variant="quaternary"
                  align="left"
                  fullWidth
                  onClick={() => {
                    setSelectedItemType(MappableTypeEnum.Product)
                    closePopper()
                  }}
                >
                  {translate('text_17831042398250iwa2xp8pba')}
                </Button>
              )}
            </MenuPopper>
          )}
        </Popper>
      </div>

      {selectedItemType === MappableTypeEnum.AddOn && canViewLegacyMappingTypes && (
        <SearchInput
          onChange={debouncedSearchAddons}
          placeholder={translate('text_63bee4e10e2d53912bfe4db8')}
        />
      )}
      {selectedItemType === MappableTypeEnum.BillableMetric && canViewLegacyMappingTypes && (
        <SearchInput
          onChange={debouncedSearchBillableMetrics}
          placeholder={translate('text_63ba9ee977a67c9693f50aea')}
        />
      )}
      {selectedItemType === MappableTypeEnum.Product && canViewProducts && (
        <SearchInput
          onChange={debouncedSearchProducts}
          placeholder={translate('text_1783980718114714izppxdwq')}
        />
      )}
    </div>
  )
}

export default TaxIntegrationItemsListHeader
