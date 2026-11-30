import { useDocumentTitle } from '~/hooks/core/useDocumentTitle'

import { useCustomerPortalData } from './hooks/useCustomerPortalData'

const DOCUMENT_TITLE_SEPARATOR = ' · '

// Computed once per bundle load, independently from the main app's MainHeader equivalent:
// this route tree is lazy-loaded on its own and may never import that module at all.
const BASE_DOCUMENT_TITLE = document.title.split(DOCUMENT_TITLE_SEPARATOR).at(-1) ?? ''

export const usePortalDocumentTitle = (section?: string): void => {
  const { data } = useCustomerPortalData()
  const organizationName = data?.customerPortalOrganization?.name

  const title = organizationName
    ? [section, organizationName].filter(Boolean).join(DOCUMENT_TITLE_SEPARATOR)
    : BASE_DOCUMENT_TITLE

  useDocumentTitle(title)
}
