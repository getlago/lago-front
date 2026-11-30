import { useEffect } from 'react'

import { envGlobalVar } from '~/core/apolloClient/reactiveVars/envGlobalVar'
import { isProductionAppEnv } from '~/core/utils/appEnv'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { MainHeaderConfig } from './types'

const DOCUMENT_TITLE_SEPARATOR = ' · '

const BASE_DOCUMENT_TITLE = document.title

const EMPTY_VALUE_PLACEHOLDER = '-'

const SENSITIVE_TITLE_PATTERNS = [/:\/\//, /\S+@\S+\.\S+/, /[\w-]{32,}/]

const isSafeTitlePart = (part: string): boolean =>
  part !== EMPTY_VALUE_PLACEHOLDER &&
  !SENSITIVE_TITLE_PATTERNS.some((pattern) => pattern.test(part))

const getSectionLabel = (breadcrumb: MainHeaderConfig['breadcrumb']): string | undefined =>
  breadcrumb?.filter((item) => !item.loading && item.label).at(-1)?.label

type BuildDocumentTitleParams = {
  config: MainHeaderConfig | null
  organizationName?: string
  baseTitle: string
  isProduction: boolean
}

export const buildDocumentTitle = ({
  config,
  organizationName,
  baseTitle,
  isProduction,
}: BuildDocumentTitleParams): string => {
  if (!config) return baseTitle

  const entityName = config.entity?.viewNameLoading ? undefined : config.entity?.viewName

  const parts = [entityName, getSectionLabel(config.breadcrumb)]
    .map((part) => part?.trim())
    .filter((part): part is string => !!part && isSafeTitlePart(part))
    .filter((part, index, list) => part !== list[index - 1])

  if (!parts.length) return baseTitle

  const organizationPart = organizationName?.trim()
  const suffix = isProduction ? [] : [baseTitle]

  return [...parts, ...(organizationPart ? [organizationPart] : []), ...suffix].join(
    DOCUMENT_TITLE_SEPARATOR,
  )
}

export const useMainHeaderDocumentTitle = (config: MainHeaderConfig | null): void => {
  const { organization } = useOrganizationInfos()

  const title = buildDocumentTitle({
    config,
    organizationName: organization?.name,
    baseTitle: BASE_DOCUMENT_TITLE,
    isProduction: isProductionAppEnv(envGlobalVar().appEnv),
  })

  useEffect(() => {
    document.title = title
  }, [title])

  useEffect(() => {
    return () => {
      document.title = BASE_DOCUMENT_TITLE
    }
  }, [])
}
