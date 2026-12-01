import { envGlobalVar } from '~/core/apolloClient/reactiveVars/envGlobalVar'
import { isProductionAppEnv } from '~/core/utils/appEnv'
import {
  buildDocumentTitleFromParts,
  getBaseDocumentTitle,
  useDocumentTitle,
} from '~/hooks/core/useDocumentTitle'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

const BASE_DOCUMENT_TITLE = getBaseDocumentTitle(document.title)

export const useAppDocumentTitle = (parts: Array<string | undefined>): void => {
  const { organization } = useOrganizationInfos()

  const title = buildDocumentTitleFromParts({
    parts,
    organizationName: organization?.name,
    baseTitle: BASE_DOCUMENT_TITLE,
    isProduction: isProductionAppEnv(envGlobalVar().appEnv),
  })

  useDocumentTitle(title)
}
