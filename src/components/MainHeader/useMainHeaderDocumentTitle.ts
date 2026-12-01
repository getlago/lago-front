import { buildDocumentTitleFromParts, getBaseDocumentTitle } from '~/hooks/core/useDocumentTitle'
import { useAppDocumentTitle } from '~/hooks/useAppDocumentTitle'

import { MainHeaderConfig } from './types'

export { getBaseDocumentTitle }

const getSectionLabel = (breadcrumb: MainHeaderConfig['breadcrumb']): string | undefined =>
  breadcrumb?.filter((item) => !item.loading && item.label).at(-1)?.label

const getEntityName = (config: MainHeaderConfig | null): string | undefined =>
  config?.entity?.viewNameLoading ? undefined : config?.entity?.viewName

type BuildDocumentTitleParams = {
  config: MainHeaderConfig | null
  organizationName?: string
  baseTitle: string
  isProduction: boolean
}

// Kept as a pure function (config in, title out) so its tests don't need a hook-rendering
// harness. `useMainHeaderDocumentTitle` below is the real entry point.
export const buildDocumentTitle = ({
  config,
  organizationName,
  baseTitle,
  isProduction,
}: BuildDocumentTitleParams): string =>
  buildDocumentTitleFromParts({
    parts: [getEntityName(config), getSectionLabel(config?.breadcrumb)],
    organizationName,
    baseTitle,
    isProduction,
  })

export const useMainHeaderDocumentTitle = (config: MainHeaderConfig | null): void => {
  useAppDocumentTitle([getEntityName(config), getSectionLabel(config?.breadcrumb)])
}
