import { renderHook } from '@testing-library/react'

import { useCanManageSSOIntegrations } from '../useCanManageSSOIntegrations'

const mockHasPermissions = jest.fn()
const mockUseSandbox = jest.fn()

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => mockUseSandbox(),
}))

describe('useCanManageSSOIntegrations', () => {
  it.each([
    { canUpdate: true, isSandbox: false, expected: true },
    { canUpdate: true, isSandbox: true, expected: false },
    { canUpdate: false, isSandbox: false, expected: false },
    { canUpdate: false, isSandbox: true, expected: false },
  ])(
    'GIVEN the permission is $canUpdate in a sandbox $isSandbox THEN returns $expected',
    ({ canUpdate, isSandbox, expected }) => {
      mockHasPermissions.mockReturnValue(canUpdate)
      mockUseSandbox.mockReturnValue({ isSandbox, isLoading: false, productionPath: null })

      const { result } = renderHook(() => useCanManageSSOIntegrations())

      expect(result.current).toBe(expected)
      expect(mockHasPermissions).toHaveBeenCalledWith(['authenticationMethodsUpdate'])
    },
  )
})
