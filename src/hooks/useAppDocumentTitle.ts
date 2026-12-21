import { envGlobalVar } from '~/core/apolloClient/reactiveVars/envGlobalVar'
import { isProductionAppEnv } from '~/core/utils/appEnv'
import {
  BASE_DOCUMENT_TITLE,
  buildDocumentTitleFromParts,
  useDocumentTitle,
} from '~/hooks/core/useDocumentTitle'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

type UseAppDocumentTitleOptions = {
  includeOrganization?: boolean
}

export const useAppDocumentTitle = (
  parts: Array<string | undefined>,
  { includeOrganization = true }: UseAppDocumentTitleOptions = {},
): void => {
  const { organization } = useOrganizationInfos()

  // `includeOrganization: false`: `parts` already names a different org (e.g. an invite),
  // so appending the current session's org too would be misleading.
  const title = buildDocumentTitleFromParts({
    parts,
    organizationName: includeOrganization ? organization?.name : undefined,
    baseTitle: BASE_DOCUMENT_TITLE,
    isProduction: isProductionAppEnv(envGlobalVar().appEnv),
  })

  useDocumentTitle(title)
}
