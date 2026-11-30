import { FC, StrictMode } from 'react'

import { render } from '~/test-utils'

import { getCurrentDocumentTitle, useDocumentTitle } from '../useDocumentTitle'

const flushMicrotasks = (): Promise<void> => Promise.resolve()

const TitleHost: FC<{ title: string }> = ({ title }) => {
  useDocumentTitle(title)

  return null
}

const Swappable: FC<{ title: string | null }> = ({ title }) =>
  title === null ? null : <TitleHost title={title} />

describe('useDocumentTitle', () => {
  const initialTitle = document.title

  afterEach(() => {
    document.title = initialTitle
  })

  describe('GIVEN a component calling the hook', () => {
    it('THEN should set the document title', () => {
      render(<TitleHost title="Create a plan" />)

      expect(document.title).toBe('Create a plan')
      expect(getCurrentDocumentTitle()).toBe('Create a plan')
    })

    describe('WHEN the title changes', () => {
      it('THEN should update the document title', () => {
        const { rerender } = render(<TitleHost title="Create a plan" />)

        rerender(<TitleHost title="Edit a plan" />)

        expect(document.title).toBe('Edit a plan')
      })
    })

    describe('WHEN it unmounts', () => {
      it('THEN should restore the title from before it mounted', async () => {
        const { unmount } = render(<TitleHost title="Create a plan" />)

        unmount()
        await flushMicrotasks()

        expect(document.title).toBe(initialTitle)
      })
    })

    describe('WHEN a sibling claims the title in the same commit it unmounts', () => {
      it('THEN should not restore over it', async () => {
        const { rerender } = render(<Swappable title="Create a plan" />)

        rerender(<Swappable title="Create a subscription" />)
        await flushMicrotasks()

        expect(document.title).toBe('Create a subscription')
      })
    })

    describe('WHEN rendered under StrictMode', () => {
      it('THEN should not revert to the prior title after its dev-only double-mount', async () => {
        render(
          <StrictMode>
            <TitleHost title="Create a plan" />
          </StrictMode>,
        )

        await flushMicrotasks()

        expect(document.title).toBe('Create a plan')
      })
    })
  })
})
