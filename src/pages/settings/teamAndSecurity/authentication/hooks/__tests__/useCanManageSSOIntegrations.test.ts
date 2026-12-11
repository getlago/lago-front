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
    { canUpdate: true, isSandbox: false, isLoading: false, expected: true },
    { canUpdate: true, isSandbox: true, isLoading: false, expected: false },
    { canUpdate: true, isSandbox: false, isLoading: true, expected: false },
    { canUpdate: false, isSandbox: false, isLoading: false, expected: false },
    { canUpdate: false, isSandbox: true, isLoading: false, expected: false },
  ])(
    'GIVEN the permission is $canUpdate in a sandbox $isSandbox while loading $isLoading THEN returns $expected',
    ({ canUpdate, isSandbox, isLoading, expected }) => {
      mockHasPermissions.mockReturnValue(canUpdate)
      mockUseSandbox.mockReturnValue({ isSandbox, isLoading, productionPath: null })

      const { result } = renderHook(() => useCanManageSSOIntegrations())

      expect(result.current).toBe(expected)
      expect(mockHasPermissions).toHaveBeenCalledWith(['authenticationMethodsUpdate'])
    },
  )
})
