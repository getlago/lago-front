import { render, screen } from '@testing-library/react'

import { ResolvedWebhookNotice } from '../ResolvedWebhookNotice'

const mockHasPermissions = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

describe('ResolvedWebhookNotice', () => {
  describe('GIVEN it is rendered in a drawer, outside the router', () => {
    it('WHEN webhooks can be managed THEN should link to them in a new tab', () => {
      mockHasPermissions.mockReturnValue(true)

      render(<ResolvedWebhookNotice />)

      const link = screen.getByRole('link')

      expect(link).toHaveAttribute('href', expect.stringContaining('webhooks'))
      expect(link).toHaveAttribute('target', '_blank')
    })

    it('WHEN webhooks cannot be managed THEN should show the notice without a link', () => {
      mockHasPermissions.mockReturnValue(false)

      const { container } = render(<ResolvedWebhookNotice />)

      expect(container).not.toBeEmptyDOMElement()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })
  })
})
