import { act, renderHook } from '@testing-library/react'

import { addToast } from '~/core/apolloClient'

import { useQuickbooksAuthorization } from '../useQuickbooksAuthorization'
import { QUICKBOOKS_LOGIN_ERROR_KEY, QUICKBOOKS_POPUP_BLOCKED_KEY } from '../utils'

const mockConnect = jest.fn()

jest.mock('../useNangoConnect', () => ({
  useNangoConnect: () => ({ connect: mockConnect }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const authError = (type: string) => Object.assign(new Error(type), { type })

const authorize = async (sandbox: boolean) => {
  const { result } = renderHook(() => useQuickbooksAuthorization())
  let connectionId: string | null = null

  await act(async () => {
    connectionId = await result.current.authorize(sandbox)
  })

  return { result, connectionId }
}

describe('useQuickbooksAuthorization', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockConnect.mockImplementation(() =>
      Promise.resolve(`nango-connection-${mockConnect.mock.calls.length}`),
    )
  })

  describe('GIVEN a successful login', () => {
    it('THEN logs in through a connect session of the environment and returns the connection', async () => {
      const { connectionId } = await authorize(true)

      expect(mockConnect).toHaveBeenCalledWith({ integrationType: 'quickbooks', sandbox: true })
      expect(connectionId).toBe('nango-connection-1')
    })

    it('THEN reuses the login for the same environment and logs in again after a reset', async () => {
      const { result, connectionId } = await authorize(false)
      let again: string | null = null

      await act(async () => {
        again = await result.current.authorize(false)
      })

      expect(again).toBe(connectionId)
      expect(mockConnect).toHaveBeenCalledTimes(1)

      act(() => result.current.reset())
      await act(async () => {
        await result.current.authorize(false)
      })

      expect(mockConnect).toHaveBeenCalledTimes(2)
    })

    it('THEN logs in again when the environment changes', async () => {
      const { result } = await authorize(false)

      await act(async () => {
        await result.current.authorize(true)
      })

      expect(mockConnect).toHaveBeenLastCalledWith({ integrationType: 'quickbooks', sandbox: true })
    })
  })

  describe('GIVEN the login window is closed', () => {
    it('THEN returns no connection and shows no toast', async () => {
      mockConnect.mockRejectedValueOnce(authError('window_closed'))

      const { connectionId } = await authorize(false)

      expect(connectionId).toBeNull()
      expect(addToast).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the browser blocks the login window', () => {
    it('THEN asks to allow pop-ups', async () => {
      mockConnect.mockRejectedValueOnce(authError('blocked_by_browser'))

      const { connectionId } = await authorize(false)

      expect(connectionId).toBeNull()
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: QUICKBOOKS_POPUP_BLOCKED_KEY,
      })
    })
  })

  describe('GIVEN the login fails otherwise', () => {
    it('THEN shows the login error', async () => {
      mockConnect.mockRejectedValueOnce(new Error('Network error'))

      const { connectionId } = await authorize(false)

      expect(connectionId).toBeNull()
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: QUICKBOOKS_LOGIN_ERROR_KEY,
      })
    })
  })
})
