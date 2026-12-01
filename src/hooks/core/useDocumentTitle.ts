import { useEffect } from 'react'

export const DOCUMENT_TITLE_SEPARATOR = ' · '

// A hot reload re-evaluates the caller's module after a page title was already set: keep
// only the build title that was there before any page-specific title got appended to it.
export const getBaseDocumentTitle = (currentTitle: string): string =>
  currentTitle.split(DOCUMENT_TITLE_SEPARATOR).at(-1) ?? ''

const BASE_DOCUMENT_TITLE = getBaseDocumentTitle(document.title)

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
