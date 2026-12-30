import { renderHook, waitFor } from '@testing-library/react'

import { getItemFromLS, removeItemFromLS } from '~/core/utils/localStorage'
import { REDIRECT_AFTER_LOGIN_LS_KEY } from '~/core/utils/localStorageKeys'

// Import after mocks
import EntraIdAuthCallback from '../EntraIdAuthCallback'

const mockNavigate = jest.fn()
const mockGetItemFromLS = getItemFromLS as jest.Mock
const mockRemoveItemFromLS = removeItemFromLS as jest.Mock
const mockOnLogIn = jest.fn()
const mockEntraIdLoginUser = jest.fn()
const mockUseSearchParams = jest.fn()
const mockApolloClient = {}

jest.mock('@apollo/client', () => ({
  ...jest.requireActual('@apollo/client'),
  useApolloClient: () => mockApolloClient,
}))

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: () => mockNavigate,
  useSearchParams: () => mockUseSearchParams(),
  generatePath: jest.fn((route, params) => {
    return route.replace(':token', params.token)
  }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  // Destructures like the real helper, so an error without `extensions` throws here too
  hasDefinedGQLError: jest.fn(
    (code: string, errors: Array<{ extensions: { code?: string } }>) =>
      errors[0].extensions.code === code,
  ),
  onLogIn: (...args: unknown[]) => mockOnLogIn(...args),
}))

jest.mock('~/core/utils/localStorage', () => ({
  ...jest.requireActual('~/core/utils/localStorage'),
  getItemFromLS: jest.fn(),
  removeItemFromLS: jest.fn(),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useEntraIdLoginUserMutation: () => [mockEntraIdLoginUser],
}))

const buildSearchParams = (params: Record<string, string>) => {
  const sp = new URLSearchParams()

  Object.entries(params).forEach(([k, v]) => sp.set(k, v))

  return [sp, jest.fn()] as const
}

describe('EntraIdAuthCallback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockOnLogIn.mockResolvedValue(undefined)
  })

  describe('GIVEN a successful Entra ID login with a redirect path in localStorage', () => {
    const redirectPath = '/customers/456/information'

    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'entra-auth-code',
          state: JSON.stringify({ state: 'entra-state-value' }),
        }),
      )
      mockEntraIdLoginUser.mockResolvedValue({
        data: { entraIdLogin: { token: 'test-token' } },
      })
      mockGetItemFromLS.mockImplementation((key: string) => {
        if (key === REDIRECT_AFTER_LOGIN_LS_KEY) return redirectPath

        return undefined
      })
    })

    describe('WHEN the callback processes', () => {
      it('THEN should call onLogIn', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })
      })

      it('THEN should NOT remove redirect path from localStorage (Home.tsx handles cleanup)', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockRemoveItemFromLS).not.toHaveBeenCalledWith(REDIRECT_AFTER_LOGIN_LS_KEY)
      })

      it('THEN should NOT navigate directly (Home.tsx handles redirect via localStorage bridge)', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockNavigate).not.toHaveBeenCalledWith({ pathname: redirectPath })
      })
    })
  })

  describe('GIVEN a successful Entra ID login without a redirect path in localStorage', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'entra-auth-code',
          state: JSON.stringify({ state: 'entra-state-value' }),
        }),
      )
      mockEntraIdLoginUser.mockResolvedValue({
        data: { entraIdLogin: { token: 'test-token' } },
      })
      mockGetItemFromLS.mockReturnValue(undefined)
    })

    describe('WHEN the callback processes', () => {
      it('THEN should call onLogIn', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })
      })

      it('THEN should not navigate to any redirect path', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockNavigate).not.toHaveBeenCalledWith(
          expect.objectContaining({ pathname: expect.any(String) }),
        )
      })
    })
  })

  describe('GIVEN a malformed (non-JSON) state param', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'entra-auth-code',
          state: 'not-json',
        }),
      )
      mockEntraIdLoginUser.mockResolvedValue({
        data: { entraIdLogin: { token: 'test-token' } },
      })
      mockGetItemFromLS.mockReturnValue(undefined)
    })

    // Pins the parseState try/catch in useSSOAuthCallback: without the guard the
    // JSON.parse throws during render and the login mutation is never reached.
    it('THEN should fall through and call login with an empty state instead of throwing', async () => {
      renderHook(() => EntraIdAuthCallback())

      await waitFor(() => {
        expect(mockEntraIdLoginUser).toHaveBeenCalledWith({
          variables: { input: { code: 'entra-auth-code', state: '' } },
        })
      })
    })
  })

  describe('GIVEN Entra ID login returns an error', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'entra-auth-code',
          state: JSON.stringify({ state: 'entra-state-value' }),
        }),
      )
    })

    describe('WHEN EntraIdUserinfoError is returned', () => {
      it('THEN should navigate to Entra ID login with the error code', async () => {
        mockEntraIdLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'EntraIdUserinfoError' } }],
        })

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.objectContaining({
              pathname: '/login/entra',
              search: expect.stringContaining('lago_error_code'),
            }),
          )
        })
      })
    })

    describe('WHEN LoginMethodNotAuthorized is returned', () => {
      it('THEN should navigate to login with the error code', async () => {
        mockEntraIdLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'LoginMethodNotAuthorized' } }],
        })

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.objectContaining({
              pathname: '/login',
              search: expect.stringContaining('lago_error_code'),
            }),
          )
        })
      })
    })

    describe('WHEN an error without extensions is returned', () => {
      it('THEN should navigate to login without an error code', async () => {
        mockEntraIdLoginUser.mockResolvedValue({ errors: [{ message: 'boom' }] })

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login')
        })
        expect(mockNavigate).toHaveBeenCalledTimes(1)
      })
    })

    describe.each(['unprocessable_entity', 'unauthorized'])(
      'WHEN the error link silenced the %s error',
      (errorCode) => {
        it('THEN should navigate to login with its error code', async () => {
          mockEntraIdLoginUser.mockResolvedValue({ errors: [{ extensions: { code: errorCode } }] })

          renderHook(() => EntraIdAuthCallback())

          await waitFor(() => {
            expect(mockNavigate).toHaveBeenCalledWith({
              pathname: '/login',
              search: `?lago_error_code=${errorCode}`,
            })
          })
        })
      },
    )

    describe('WHEN an internal_error is returned by GraphQL', () => {
      it('THEN should navigate to login without an error code, the toast is already shown', async () => {
        mockEntraIdLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'internal_error' } }],
        })

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login')
        })
        expect(mockNavigate).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the request fails with a network or server error', () => {
      it('THEN should navigate to login with the internal error code', async () => {
        mockEntraIdLoginUser.mockRejectedValue(
          new Error('Response not successful: Received status code 500'),
        )

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith({
            pathname: '/login',
            search: '?lago_error_code=internal_error',
          })
        })
        expect(mockOnLogIn).not.toHaveBeenCalled()
      })
    })
    describe('WHEN an unexpected exception is thrown after login', () => {
      it('THEN should navigate to login with the internal error code', async () => {
        mockEntraIdLoginUser.mockResolvedValue({ data: { entraIdLogin: { token: 'test-token' } } })
        mockOnLogIn.mockRejectedValue(new Error('unexpected'))

        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith({
            pathname: '/login',
            search: '?lago_error_code=internal_error',
          })
        })
      })
    })
  })

  describe('GIVEN the callback has an invitation token', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'entra-auth-code',
          state: JSON.stringify({ state: 'entra-state-value', invitationToken: 'inv-token' }),
        }),
      )
    })

    describe('WHEN the callback processes', () => {
      it('THEN should navigate to invitation form with entra id code and state', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.objectContaining({
              search: expect.stringContaining('entraIdCode=entra-auth-code'),
            }),
          )
        })
      })

      it('THEN should not call onLogIn', async () => {
        renderHook(() => EntraIdAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalled()
        })

        expect(mockOnLogIn).not.toHaveBeenCalled()
      })
    })
  })
})
