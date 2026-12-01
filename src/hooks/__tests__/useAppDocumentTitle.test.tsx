import { FC } from 'react'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import { render } from '~/test-utils'

import { useAppDocumentTitle } from '../useAppDocumentTitle'

let mockOrganization: { name: string } | undefined = { name: 'Org' }

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({ organization: mockOrganization }),
}))

jest.mock('~/core/utils/appEnv', () => ({
  ...jest.requireActual('~/core/utils/appEnv'),
  isProductionAppEnv: () => true,
}))

const TitleHost: FC<{ parts: Array<string | undefined>; includeOrganization?: boolean }> = ({
  parts,
  includeOrganization,
}) => {
  useAppDocumentTitle(parts, { includeOrganization })

  return null
}

describe('useAppDocumentTitle', () => {
  const initialTitle = document.title

  afterEach(() => {
    document.title = initialTitle
    mockOrganization = { name: 'Org' }
  })

  describe('GIVEN a page supplying its own parts', () => {
    it('THEN should append the organization name', () => {
      render(<TitleHost parts={['Create a plan']} />)

      expect(document.title).toBe('Create a plan · Org')
    })
  })

  describe('GIVEN the organization has not resolved yet', () => {
    it('THEN should omit it', () => {
      mockOrganization = undefined

      render(<TitleHost parts={['Login']} />)

      expect(document.title).toBe('Login')
    })
  })

  describe('GIVEN no parts resolve', () => {
    it('THEN should fall back to the base title, even with an organization resolved', () => {
      render(<TitleHost parts={[undefined]} />)

      expect(document.title).toBe(initialTitle)
    })
  })

  describe('GIVEN a part shaped like a secret alongside a safe one', () => {
    it.each([
      ['a URL', 'https://hooks.example.com/endpoint?token=abc'],
      ['an email', 'billing@example.com'],
      ['an opaque token', 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6'],
    ])('THEN should drop %s and keep the safe part and the organization', (_, secretPart) => {
      render(<TitleHost parts={['Webhooks', secretPart]} />)

      expect(document.title).toBe('Webhooks · Org')
    })
  })

  describe('GIVEN includeOrganization is false', () => {
    it('THEN should omit the organization even when resolved', () => {
      render(<TitleHost parts={['Invite to Acme Corp']} includeOrganization={false} />)

      expect(document.title).toBe('Invite to Acme Corp')
    })
  })

  describe('GIVEN a page nested under MainNavLayout that never configures MainHeader', () => {
    it('THEN its own title wins over MainHeader’s unconfigured fallback', () => {
      const FullscreenPage: FC = () => {
        useAppDocumentTitle(['Revenue Recognition'])

        return null
      }

      render(
        <>
          <MainHeader />
          <FullscreenPage />
        </>,
      )

      expect(document.title).toBe('Revenue Recognition · Org')
    })
  })

  describe('WHEN moving between surfaces', () => {
    it('THEN should move from a form title to a header title, then restore the base title', () => {
      const { rerender, unmount } = render(<TitleHost parts={['Create a plan']} />)

      expect(document.title).toBe('Create a plan · Org')

      rerender(<TitleHost parts={['Acme Corp', 'Customers']} />)

      expect(document.title).toBe('Acme Corp · Customers · Org')

      rerender(<TitleHost parts={[undefined]} />)

      expect(document.title).toBe(initialTitle)

      unmount()

      expect(document.title).toBe(initialTitle)
    })
  })
})
