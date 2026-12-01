import { FC } from 'react'

import { render } from '~/test-utils'

import { MainHeader } from '../MainHeader'
import { MainHeaderConfig } from '../types'

jest.mock('~/core/utils/appEnv', () => ({
  ...jest.requireActual('~/core/utils/appEnv'),
  isProductionAppEnv: () => true,
}))

const mockOrganization = { name: 'Org' }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({ organization: mockOrganization }),
}))

const TitleHost: FC<{ config?: MainHeaderConfig }> = ({ config }) => (
  <>
    <MainHeader />
    {config && <MainHeader.Configure {...config} />}
  </>
)

describe('useMainHeaderDocumentTitle', () => {
  const initialTitle = document.title

  afterEach(() => {
    document.title = initialTitle
  })

  describe('GIVEN no header config', () => {
    it('THEN should keep the base title', () => {
      render(<TitleHost />)

      expect(document.title).toBe(initialTitle)
    })
  })

  describe('GIVEN a detail page', () => {
    it('THEN should put the entity, its section and the organization', () => {
      render(
        <TitleHost
          config={{
            breadcrumb: [{ label: 'Customers', path: '/customers' }],
            entity: { viewName: 'Acme Corp' },
          }}
        />,
      )

      expect(document.title).toBe('Acme Corp · Customers · Org')
    })

    it('THEN should use the closest breadcrumb item as section', () => {
      render(
        <TitleHost
          config={{
            breadcrumb: [{ label: 'Products', path: '/products' }, { label: 'Product' }],
            entity: { viewName: 'API calls' },
          }}
        />,
      )

      expect(document.title).toBe('API calls · Product · Org')
    })
  })

  describe('GIVEN the entity is loading', () => {
    it('THEN should skip a breadcrumb item that is still loading', () => {
      render(
        <TitleHost
          config={{
            breadcrumb: [
              { label: 'Customers', path: '/customers' },
              { label: '', loading: true },
            ],
            entity: { viewName: 'Main wallet' },
          }}
        />,
      )

      expect(document.title).toBe('Main wallet · Customers · Org')
    })

    it('THEN should move from the section to the entity title once it resolves', () => {
      const { rerender } = render(
        <TitleHost
          config={{
            breadcrumb: [{ label: 'Customers', path: '/customers' }],
            entity: { viewName: '', viewNameLoading: true },
          }}
        />,
      )

      expect(document.title).toBe('Customers · Org')

      rerender(
        <TitleHost
          config={{
            breadcrumb: [{ label: 'Customers', path: '/customers' }],
            entity: { viewName: 'Acme Corp' },
          }}
        />,
      )

      expect(document.title).toBe('Acme Corp · Customers · Org')
    })
  })

  describe('GIVEN header fields outside the title allowlist', () => {
    it('THEN should never read metadata, badges, actions or snapshotKey', () => {
      render(
        <TitleHost
          config={{
            breadcrumb: [{ label: 'Customers', path: '/customers' }],
            entity: {
              viewName: 'Acme Corp',
              metadata: 'external-id-secret',
              badges: [{ type: 'success', label: 'badge-secret' }],
            },
            actions: { items: [{ type: 'action', label: 'action-secret', onClick: jest.fn() }] },
            snapshotKey: 'snapshot-secret',
          }}
        />,
      )

      expect(document.title).toBe('Acme Corp · Customers · Org')
      expect(document.title).not.toContain('secret')
    })
  })

  describe('WHEN the header unmounts', () => {
    it('THEN should restore the base title', async () => {
      const { unmount } = render(<TitleHost config={{ entity: { viewName: 'Acme Corp' } }} />)

      expect(document.title).toBe('Acme Corp · Org')

      unmount()
      await Promise.resolve()

      expect(document.title).toBe(initialTitle)
    })
  })
})
