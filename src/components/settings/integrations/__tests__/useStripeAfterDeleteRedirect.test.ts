import { renderHook } from '@testing-library/react'

import { useStripeAfterDeleteRedirect } from '../useStripeAfterDeleteRedirect'

const mockNavigate = jest.fn()

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

describe('useStripeAfterDeleteRedirect', () => {
  beforeEach(() => mockNavigate.mockClear())

  it('THEN goes back to the Stripe connections while another one is left', () => {
    renderHook(() => useStripeAfterDeleteRedirect(2)).result.current()

    expect(mockNavigate).toHaveBeenCalledWith('/settings/integrations/lago/stripe')
  })

  it('THEN goes back to the integrations list after the last connection', () => {
    renderHook(() => useStripeAfterDeleteRedirect(1)).result.current()

    expect(mockNavigate).toHaveBeenCalledWith('/settings/integrations/lago')
  })
})
