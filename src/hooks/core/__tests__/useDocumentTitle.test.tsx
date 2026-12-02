import { FC, StrictMode } from 'react'

import { render } from '~/test-utils'

import {
  buildDocumentTitleFromParts,
  getBaseDocumentTitle,
  getCurrentDocumentTitle,
  useDocumentTitle,
} from '../useDocumentTitle'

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
      it('THEN should restore the base title', () => {
        const { unmount } = render(<TitleHost title="Create a plan" />)

        unmount()

        expect(document.title).toBe(initialTitle)
      })
    })

    describe('WHEN it unmounts after replacing another title owner', () => {
      it('THEN should restore the base title, not the title of the owner it replaced', () => {
        const { rerender, unmount } = render(<TitleHost key="form" title="Create a plan" />)

        rerender(<TitleHost key="header" title="Plans" />)
        unmount()

        expect(document.title).toBe(initialTitle)
        expect(getCurrentDocumentTitle()).toBe(initialTitle)
      })
    })

    describe('WHEN a sibling claims the title in the same commit it unmounts', () => {
      it('THEN should not restore over it', () => {
        const { rerender } = render(<Swappable title="Create a plan" />)

        rerender(<Swappable title="Create a subscription" />)

        expect(document.title).toBe('Create a subscription')
      })
    })

    describe('WHEN rendered under StrictMode', () => {
      it('THEN should not revert to the prior title after its dev-only double-mount', () => {
        render(
          <StrictMode>
            <TitleHost title="Create a plan" />
          </StrictMode>,
        )

        expect(document.title).toBe('Create a plan')
      })
    })
  })
})

const BASE_TITLE = 'Lago'

const build = (
  overrides: Partial<Parameters<typeof buildDocumentTitleFromParts>[0]> = {},
): string =>
  buildDocumentTitleFromParts({
    parts: ['Customers'],
    organizationName: 'Org',
    baseTitle: BASE_TITLE,
    isProduction: true,
    ...overrides,
  })

describe('buildDocumentTitleFromParts', () => {
  describe('GIVEN no parts resolve', () => {
    it('THEN should return the base title, organization included', () => {
      expect(build({ parts: [undefined] })).toBe(BASE_TITLE)
    })
  })

  describe('GIVEN adjacent parts are identical', () => {
    it('THEN should not repeat the part', () => {
      expect(build({ parts: ['Customers', 'Customers'] })).toBe('Customers · Org')
    })
  })

  describe('GIVEN the organization is not resolved', () => {
    it('THEN should omit it', () => {
      expect(build({ organizationName: undefined })).toBe('Customers')
    })
  })

  describe('GIVEN a part already equals the organization name', () => {
    it('THEN should not repeat the organization', () => {
      expect(build({ parts: ['Org'] })).toBe('Org')
    })

    it('THEN should still not repeat it alongside another part', () => {
      expect(build({ parts: ['Org', 'Customers'] })).toBe('Org · Customers')
    })
  })

  describe('GIVEN a non-production environment', () => {
    it('THEN should keep the base title as a suffix', () => {
      expect(build({ isProduction: false, baseTitle: 'Lago - Local' })).toBe(
        'Customers · Org · Lago - Local',
      )
    })
  })

  describe('GIVEN allowOwnerOnlyTitle and no parts resolve', () => {
    it('THEN should title by the organization alone', () => {
      expect(build({ parts: [undefined], allowOwnerOnlyTitle: true })).toBe('Org')
    })

    it('THEN should still fall back to the base title without an organization', () => {
      expect(
        build({ parts: [undefined], organizationName: undefined, allowOwnerOnlyTitle: true }),
      ).toBe(BASE_TITLE)
    })
  })

  describe('GIVEN the empty-value placeholder', () => {
    it('THEN should drop it like an unresolved part', () => {
      expect(build({ parts: ['-'] })).toBe(BASE_TITLE)
    })
  })

  describe('GIVEN a part shaped like a secret', () => {
    it.each([
      ['a URL', 'https://hooks.example.com/endpoint?token=abc'],
      ['an email', 'billing@example.com'],
      ['an opaque token', 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'],
    ])('THEN should drop %s and keep the other parts', (_, secretPart) => {
      expect(build({ parts: ['Webhooks', secretPart] })).toBe('Webhooks · Org')
    })
  })

  describe('GIVEN the organization name is shaped like a secret', () => {
    it.each([
      ['a URL', 'https://hooks.example.com/endpoint?token=abc'],
      ['an email', 'billing@example.com'],
      ['an opaque token', 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'],
    ])('THEN should drop it and keep the other parts', (_, organizationName) => {
      expect(build({ organizationName })).toBe('Customers')
    })
  })

  describe('GIVEN markup in a part', () => {
    it('THEN should keep it as plain text', () => {
      expect(build({ parts: ['<script>x</script>'] })).toBe('<script>x</script> · Org')
    })
  })
})

describe('getBaseDocumentTitle', () => {
  describe('GIVEN the document already holds a page title', () => {
    it('THEN should keep only the build title', () => {
      expect(getBaseDocumentTitle('Acme Corp · Customers · Org · Lago - Local')).toBe(
        'Lago - Local',
      )
    })
  })

  describe('GIVEN the document holds the build title', () => {
    it('THEN should return it unchanged', () => {
      expect(getBaseDocumentTitle('Lago')).toBe('Lago')
    })
  })
})
