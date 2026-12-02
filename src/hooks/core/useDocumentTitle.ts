import { useEffect } from 'react'

export const DOCUMENT_TITLE_SEPARATOR = ' · '

const EMPTY_VALUE_PLACEHOLDER = '-'

const SENSITIVE_TITLE_PATTERNS = [/:\/\//, /[\w-]{32,}/]

// A regex shaped like an email (two quantified segments either side of the `@`) reliably
// trips static backtracking-complexity checks, so this one check stays a plain substring test.
const looksLikeEmail = (part: string): boolean => part.includes('@') && part.includes('.')

const isSafeTitlePart = (part: string): boolean =>
  part !== EMPTY_VALUE_PLACEHOLDER &&
  !looksLikeEmail(part) &&
  !SENSITIVE_TITLE_PATTERNS.some((pattern) => pattern.test(part))

// A hot reload re-evaluates the caller's module after a page title was already set: keep
// only the build title that was there before any page-specific title got appended to it.
export const getBaseDocumentTitle = (currentTitle: string): string =>
  currentTitle.split(DOCUMENT_TITLE_SEPARATOR).at(-1) ?? ''

type BuildDocumentTitleFromPartsParams = {
  parts: Array<string | undefined>
  organizationName?: string
  baseTitle: string
  isProduction: boolean
  allowOwnerOnlyTitle?: boolean
}

export const buildDocumentTitleFromParts = ({
  parts,
  organizationName,
  baseTitle,
  isProduction,
  allowOwnerOnlyTitle = false,
}: BuildDocumentTitleFromPartsParams): string => {
  const safeParts = parts
    .map((part) => part?.trim())
    .filter((part): part is string => !!part && isSafeTitlePart(part))
    .filter((part, index, list) => part !== list[index - 1])

  // The portal root page is titled by the owner alone (no section); every other
  // surface falls back to the base title when nothing else resolved.
  if (!safeParts.length && !allowOwnerOnlyTitle) return baseTitle

  const organizationPart = organizationName?.trim()
  const withOrganization =
    organizationPart && isSafeTitlePart(organizationPart) && !safeParts.includes(organizationPart)
      ? [...safeParts, organizationPart]
      : safeParts

  if (!withOrganization.length) return baseTitle

  const suffix = isProduction ? [] : [baseTitle]

  return [...withOrganization, ...suffix].join(DOCUMENT_TITLE_SEPARATOR)
}

export const BASE_DOCUMENT_TITLE = getBaseDocumentTitle(document.title)

let latestTitle = document.title

/** The title the last `useDocumentTitle` call set, even mid-print when `document.title` itself holds a temporary filename. */
export const getCurrentDocumentTitle = (): string => latestTitle

const setDocumentTitle = (title: string): void => {
  document.title = title
  latestTitle = title
}

export const useDocumentTitle = (title: string): void => {
  useEffect(() => {
    setDocumentTitle(title)

    return () => setDocumentTitle(BASE_DOCUMENT_TITLE)
  }, [title])
}
