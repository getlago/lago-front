import { FC } from 'react'

import { render } from '~/test-utils'

import { MainHeader } from '../MainHeader'
import { MainHeaderConfig } from '../types'
import { buildDocumentTitle, getBaseDocumentTitle } from '../useMainHeaderDocumentTitle'

jest.mock('~/core/utils/appEnv', () => ({
  ...jest.requireActual('~/core/utils/appEnv'),
  isProductionAppEnv: () => true,
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: { name: 'Org' },
  }),
}))

const BASE_TITLE = 'Lago'

const build = (
  config: MainHeaderConfig | null,
  overrides: Partial<Parameters<typeof buildDocumentTitle>[0]> = {},
): string =>
  buildDocumentTitle({
    config,
    organizationName: 'Org',
    baseTitle: BASE_TITLE,
    isProduction: true,
    ...overrides,
  })

describe('buildDocumentTitle', () => {
  describe('GIVEN no header config', () => {
    it('THEN should return the base title', () => {
      expect(build(null)).toBe(BASE_TITLE)
    })
  })

  describe('GIVEN a detail page', () => {
    it('THEN should put the entity, its section and the organization', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Customers', path: '/customers' }],
        entity: { viewName: 'Acme Corp' },
      }

      expect(build(config)).toBe('Acme Corp · Customers · Org')
    })

    it('THEN should use the closest breadcrumb item as section', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Products', path: '/products' }, { label: 'Product' }],
        entity: { viewName: 'API calls' },
      }

      expect(build(config)).toBe('API calls · Product · Org')
    })
  })

  describe('GIVEN a list page without breadcrumb', () => {
    it('THEN should put the page name and the organization', () => {
      expect(build({ entity: { viewName: 'Customers' } })).toBe('Customers · Org')
    })
  })

  describe('GIVEN the entity is loading', () => {
    it('THEN should fall back to the section', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Invoices', path: '/invoices' }],
        entity: { viewName: '', viewNameLoading: true },
      }

      expect(build(config)).toBe('Invoices · Org')
    })

    it('THEN should skip a breadcrumb item that is still loading', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [
          { label: 'Customers', path: '/customers' },
          { label: '', loading: true },
        ],
        entity: { viewName: 'Main wallet' },
      }

      expect(build(config)).toBe('Main wallet · Customers · Org')
    })
  })

  describe('GIVEN nothing resolves to a title part', () => {
    it('THEN should return the base title', () => {
      expect(build({ entity: { viewName: '', viewNameLoading: true } })).toBe(BASE_TITLE)
    })
  })

  describe('GIVEN the entity name is the empty-value placeholder', () => {
    it('THEN should fall back to the section', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Features', path: '/features' }],
        entity: { viewName: '-' },
      }

      expect(build(config)).toBe('Features · Org')
    })
  })

  describe('GIVEN the entity name equals the section', () => {
    it('THEN should not repeat it', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Integrations', path: '/integrations' }],
        entity: { viewName: 'Integrations' },
      }

      expect(build(config)).toBe('Integrations · Org')
    })
  })

  describe('GIVEN the last part equals the organization name', () => {
    it('THEN should not repeat the organization', () => {
      expect(build({ entity: { viewName: 'Org' } })).toBe('Org')
    })
  })

  describe('GIVEN the entity name equals the organization name but a section is also present', () => {
    it('THEN should still not repeat the organization', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Customers', path: '/customers' }],
        entity: { viewName: 'Org' },
      }

      expect(build(config)).toBe('Org · Customers')
    })
  })

  describe('GIVEN the organization is not loaded', () => {
    it('THEN should omit it', () => {
      expect(build({ entity: { viewName: 'Plans' } }, { organizationName: undefined })).toBe(
        'Plans',
      )
    })
  })

  describe('GIVEN a non-production environment', () => {
    it('THEN should keep the base title as suffix', () => {
      expect(
        build(
          { entity: { viewName: 'Plans' } },
          { isProduction: false, baseTitle: 'Lago - Local' },
        ),
      ).toBe('Plans · Org · Lago - Local')
    })
  })

  describe('GIVEN header fields outside the title allowlist', () => {
    it('THEN should never read metadata, badges, actions or snapshotKey', () => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Customers', path: '/customers' }],
        entity: {
          viewName: 'Acme Corp',
          metadata: 'external-id-secret',
          badges: [{ type: 'success', label: 'badge-secret' }],
        },
        actions: { items: [{ type: 'action', label: 'action-secret', onClick: jest.fn() }] },
        snapshotKey: 'snapshot-secret',
      }

      const title = build(config)

      expect(title).toBe('Acme Corp · Customers · Org')
      expect(title).not.toContain('secret')
    })
  })

  describe('GIVEN a header part shaped like a secret', () => {
    it.each([
      ['a URL', 'https://hooks.example.com/endpoint?token=abc'],
      ['an email', 'billing@example.com'],
      ['an opaque token', 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'],
    ])('THEN should drop %s and keep the section', (_, viewName) => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Webhooks', path: '/webhooks' }],
        entity: { viewName },
      }

      expect(build(config)).toBe('Webhooks · Org')
    })
  })

  describe('GIVEN an organization name shaped like a secret', () => {
    it.each([
      ['a URL', 'https://hooks.example.com/endpoint?token=abc'],
      ['an email', 'billing@example.com'],
      ['an opaque token', 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'],
    ])('THEN should drop %s and keep the other parts', (_, organizationName) => {
      const config: MainHeaderConfig = {
        breadcrumb: [{ label: 'Customers', path: '/customers' }],
        entity: { viewName: 'Acme Corp' },
      }

      expect(build(config, { organizationName })).toBe('Acme Corp · Customers')
    })
  })

  describe('GIVEN markup in the entity name', () => {
    it('THEN should keep it as plain text', () => {
      expect(build({ entity: { viewName: '<script>x</script>' } })).toBe('<script>x</script> · Org')
    })
  })
})

type TitleHostProps = { viewName: string; viewNameLoading?: boolean }

const TitleHost: FC<TitleHostProps> = ({ viewName, viewNameLoading }) => (
  <>
    <MainHeader />
    <MainHeader.Configure
      breadcrumb={[{ label: 'Customers', path: '/customers' }]}
      entity={{ viewName, viewNameLoading }}
    />
  </>
)

describe('useMainHeaderDocumentTitle', () => {
  const initialTitle = document.title

  afterEach(() => {
    document.title = initialTitle
  })

  describe('GIVEN a page configuring the header', () => {
    describe('WHEN its data loads after the first render', () => {
      it('THEN should move from the section to the entity title', () => {
        const { rerender } = render(<TitleHost viewName="" viewNameLoading />)

        expect(document.title).toBe('Customers · Org')

        rerender(<TitleHost viewName="Acme Corp" />)

        expect(document.title).toBe('Acme Corp · Customers · Org')
      })
    })

    describe('WHEN the header unmounts', () => {
      it('THEN should restore the base title', async () => {
        const { unmount } = render(<TitleHost viewName="Acme Corp" />)

        expect(document.title).toBe('Acme Corp · Customers · Org')

        unmount()
        await Promise.resolve()

        expect(document.title).toBe(initialTitle)
      })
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
