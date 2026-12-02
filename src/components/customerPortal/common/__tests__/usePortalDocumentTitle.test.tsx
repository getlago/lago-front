import { FC } from 'react'

import { render } from '~/test-utils'

import { usePortalDocumentTitle } from '../usePortalDocumentTitle'

let mockOrganizationName: string | undefined = 'Acme Corp'

jest.mock('../hooks/useCustomerPortalData', () => ({
  useCustomerPortalData: () => ({
    data: { customerPortalOrganization: { name: mockOrganizationName } },
  }),
}))

jest.mock('~/core/utils/appEnv', () => ({
  ...jest.requireActual('~/core/utils/appEnv'),
  isProductionAppEnv: () => true,
}))

const TitleHost: FC<{ section?: string }> = ({ section }) => {
  usePortalDocumentTitle(section)

  return null
}

describe('usePortalDocumentTitle', () => {
  const initialTitle = document.title

  afterEach(() => {
    document.title = initialTitle
    mockOrganizationName = 'Acme Corp'
  })

  describe('GIVEN the portal root page (no section)', () => {
    it('THEN should show the portal organization name alone', () => {
      render(<TitleHost />)

      expect(document.title).toBe('Acme Corp')
    })
  })

  describe('GIVEN a section page', () => {
    it('THEN should put the section before the organization', () => {
      render(<TitleHost section="Usage" />)

      expect(document.title).toBe('Usage · Acme Corp')
    })
  })

  describe('GIVEN the organization has not resolved yet', () => {
    it('THEN a section page should show the section alone', () => {
      mockOrganizationName = undefined

      render(<TitleHost section="Usage" />)

      expect(document.title).toBe('Usage')
    })

    it('THEN the root page should fall back to the base title', () => {
      mockOrganizationName = undefined

      render(<TitleHost />)

      expect(document.title).toBe(initialTitle)
    })
  })

  describe('GIVEN the organization name is shaped like a secret', () => {
    it('THEN should drop it and keep the section', () => {
      mockOrganizationName = 'billing@example.com'

      render(<TitleHost section="Usage" />)

      expect(document.title).toBe('Usage')
    })
  })
})
