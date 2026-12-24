import { TranslateFunc } from '~/hooks/core/useInternationalization'

type ProductScopeChipInput = {
  productName: string
  filterNames: string[]
  withProductFilters: boolean
}

export const getProductScopeChipLabels = (
  { productName, filterNames, withProductFilters }: ProductScopeChipInput,
  translate: TranslateFunc,
): string[] => {
  if (filterNames.length) {
    return filterNames.map((filterName) =>
      translate('text_17957887619522gmmevjwqbp', { filterName, productName }),
    )
  }

  if (withProductFilters) return [translate('text_1795788761952xv920y6zhgk', { productName })]

  return [translate('text_1795788761952z950mwwnvax', { productName })]
}
