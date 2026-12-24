export type ScopeEntryFormValues = {
  type?: string
  productCode?: string
  productFilterCodes: string[]
  feeTypes: string[]
  withProductFilters: boolean
  isFilterAdded?: boolean
}

export const EMPTY_SCOPE_ENTRY: ScopeEntryFormValues = {
  type: '',
  productCode: '',
  productFilterCodes: [],
  feeTypes: [],
  withProductFilters: false,
  isFilterAdded: false,
}
