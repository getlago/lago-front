import { useEffect, useRef } from 'react'

let latestTitle = document.title

/** The title the last `useDocumentTitle` call set, even mid-print when `document.title` itself holds a temporary filename. */
export const getCurrentDocumentTitle = (): string => latestTitle

export const useDocumentTitle = (title: string): void => {
  const baseTitleRef = useRef(latestTitle)
  const titleRef = useRef(title)

  titleRef.current = title

  useEffect(() => {
    document.title = title
    latestTitle = title
  }, [title])

  useEffect(() => {
    return () => {
      const finalTitle = titleRef.current
      const baseTitle = baseTitleRef.current

      // Deferred: a sibling layout's header can mount in the same commit and claim
      // the title before this microtask runs, so re-check instead of restoring blind
      // and flashing the base title between the two.
      queueMicrotask(() => {
        if (latestTitle === finalTitle) {
          document.title = baseTitle
          latestTitle = baseTitle
        }
      })
    }
  }, [])
}
