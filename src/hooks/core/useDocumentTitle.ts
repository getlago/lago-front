import { useEffect, useRef } from 'react'

let latestTitle = document.title
let mountGeneration = 0

/** The title the last `useDocumentTitle` call set, even mid-print when `document.title` itself holds a temporary filename. */
export const getCurrentDocumentTitle = (): string => latestTitle

export const DOCUMENT_TITLE_SEPARATOR = ' · '

// A hot reload re-evaluates the caller's module after a page title was already set: keep
// only the build title that was there before any page-specific title got appended to it.
export const getBaseDocumentTitle = (currentTitle: string): string =>
  currentTitle.split(DOCUMENT_TITLE_SEPARATOR).at(-1) ?? ''

export const useDocumentTitle = (title: string): void => {
  const baseTitleRef = useRef(latestTitle)

  useEffect(() => {
    document.title = title
    latestTitle = title
  }, [title])

  useEffect(() => {
    const generation = ++mountGeneration
    const baseTitle = baseTitleRef.current

    return () => {
      // Deferred and generation-checked: a sibling mounting in the same commit, or
      // StrictMode's dev-only remount, must not trigger this restore.
      queueMicrotask(() => {
        if (mountGeneration === generation) {
          document.title = baseTitle
          latestTitle = baseTitle
        }
      })
    }
  }, [])
}
