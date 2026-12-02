import { envGlobalVar } from '~/core/apolloClient/reactiveVars/envGlobalVar'
import { isProductionAppEnv } from '~/core/utils/appEnv'
import {
  buildDocumentTitleFromParts,
  getBaseDocumentTitle,
  useDocumentTitle,
} from '~/hooks/core/useDocumentTitle'

import { useCustomerPortalData } from './hooks/useCustomerPortalData'

// Computed once per bundle load, independently from the main app's MainHeader equivalent:
// this route tree is lazy-loaded on its own and may never import that module at all.
const BASE_DOCUMENT_TITLE = getBaseDocumentTitle(document.title)

export const usePortalDocumentTitle = (section?: string): void => {
  const { data } = useCustomerPortalData()
  const organizationName = data?.customerPortalOrganization?.name

  const title = buildDocumentTitleFromParts({
    parts: [section],
    organizationName,
    baseTitle: BASE_DOCUMENT_TITLE,
    isProduction: isProductionAppEnv(envGlobalVar().appEnv),
    allowOwnerOnlyTitle: true,
  })

  useDocumentTitle(title)
}
