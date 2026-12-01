import { useAppDocumentTitle } from '~/hooks/useAppDocumentTitle'

import { MainHeaderConfig } from './types'

const getSectionLabel = (breadcrumb: MainHeaderConfig['breadcrumb']): string | undefined =>
  breadcrumb?.filter((item) => !item.loading && item.label).at(-1)?.label

const getEntityName = (config: MainHeaderConfig | null): string | undefined =>
  config?.entity?.viewNameLoading ? undefined : config?.entity?.viewName

export const useMainHeaderDocumentTitle = (config: MainHeaderConfig | null): void => {
  useAppDocumentTitle([getEntityName(config), getSectionLabel(config?.breadcrumb)])
}
