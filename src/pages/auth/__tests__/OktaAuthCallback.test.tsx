import { renderHook, waitFor } from '@testing-library/react'

import { getItemFromLS, removeItemFromLS } from '~/core/utils/localStorage'
import { REDIRECT_AFTER_LOGIN_LS_KEY } from '~/core/utils/localStorageKeys'

// Import after mocks
import OktaAuthCallback from '../OktaAuthCallback'

const mockNavigate = jest.fn()
const mockGetItemFromLS = getItemFromLS as jest.Mock
const mockRemoveItemFromLS = removeItemFromLS as jest.Mock
const mockOnLogIn = jest.fn()
const mockOktaLoginUser = jest.fn()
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
  useOktaLoginUserMutation: () => [mockOktaLoginUser],
}))

const buildSearchParams = (params: Record<string, string>) => {
  const sp = new URLSearchParams()

  Object.entries(params).forEach(([k, v]) => sp.set(k, v))

  return [sp, jest.fn()] as const
}

describe('OktaAuthCallback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockOnLogIn.mockResolvedValue(undefined)
  })

  describe('GIVEN a successful Okta login with a redirect path in localStorage', () => {
    const redirectPath = '/customers/456/information'

    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'okta-auth-code',
          state: JSON.stringify({ state: 'okta-state-value' }),
        }),
      )
      mockOktaLoginUser.mockResolvedValue({
        data: { oktaLogin: { token: 'test-token' } },
      })
      mockGetItemFromLS.mockImplementation((key: string) => {
        if (key === REDIRECT_AFTER_LOGIN_LS_KEY) return redirectPath

        return undefined
      })
    })

    describe('WHEN the callback processes', () => {
      it('THEN should call onLogIn', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })
      })

      it('THEN should NOT remove redirect path from localStorage (Home.tsx handles cleanup)', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockRemoveItemFromLS).not.toHaveBeenCalledWith(REDIRECT_AFTER_LOGIN_LS_KEY)
      })

      it('THEN should NOT navigate directly (Home.tsx handles redirect via localStorage bridge)', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockNavigate).not.toHaveBeenCalledWith({ pathname: redirectPath })
      })
    })
  })

  describe('GIVEN a successful Okta login without a redirect path in localStorage', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'okta-auth-code',
          state: JSON.stringify({ state: 'okta-state-value' }),
        }),
      )
      mockOktaLoginUser.mockResolvedValue({
        data: { oktaLogin: { token: 'test-token' } },
      })
      mockGetItemFromLS.mockReturnValue(undefined)
    })

    describe('WHEN the callback processes', () => {
      it('THEN should call onLogIn', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })
      })

      it('THEN should not navigate to any redirect path', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockOnLogIn).toHaveBeenCalled()
        })

        expect(mockNavigate).not.toHaveBeenCalledWith(
          expect.objectContaining({ pathname: expect.any(String) }),
        )
      })
    })
  })

  describe('GIVEN Okta login returns an error', () => {
    beforeEach(() => {
      mockUseSearchParams.mockReturnValue(
        buildSearchParams({
          code: 'okta-auth-code',
          state: JSON.stringify({ state: 'okta-state-value' }),
        }),
      )
    })

    describe('WHEN OktaUserinfoError is returned', () => {
      it('THEN should navigate to Okta login with the error code', async () => {
        mockOktaLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'OktaUserinfoError' } }],
        })

        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.objectContaining({
              pathname: '/login/okta',
              search: expect.stringContaining('lago_error_code'),
            }),
          )
        })
      })
    })

    describe('WHEN LoginMethodNotAuthorized is returned', () => {
      it('THEN should navigate to login with the error code', async () => {
        mockOktaLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'LoginMethodNotAuthorized' } }],
        })

        renderHook(() => OktaAuthCallback())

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
        mockOktaLoginUser.mockResolvedValue({ errors: [{ message: 'boom' }] })

        renderHook(() => OktaAuthCallback())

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
          mockOktaLoginUser.mockResolvedValue({ errors: [{ extensions: { code: errorCode } }] })

          renderHook(() => OktaAuthCallback())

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
        mockOktaLoginUser.mockResolvedValue({
          errors: [{ extensions: { code: 'internal_error' } }],
        })

        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith('/login')
        })
        expect(mockNavigate).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the request fails with a network or server error', () => {
      it('THEN should navigate to login with the internal error code', async () => {
        mockOktaLoginUser.mockRejectedValue(
          new Error('Response not successful: Received status code 500'),
        )

        renderHook(() => OktaAuthCallback())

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
        mockOktaLoginUser.mockResolvedValue({ data: { oktaLogin: { token: 'test-token' } } })
        mockOnLogIn.mockRejectedValue(new Error('unexpected'))

        renderHook(() => OktaAuthCallback())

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
          code: 'okta-auth-code',
          state: JSON.stringify({ state: 'okta-state-value', invitationToken: 'inv-token' }),
        }),
      )
    })

    describe('WHEN the callback processes', () => {
      it('THEN should navigate to invitation form with okta code and state', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalledWith(
            expect.objectContaining({
              search: expect.stringContaining('oktaCode=okta-auth-code'),
            }),
          )
        })
      })

      it('THEN should not call onLogIn', async () => {
        renderHook(() => OktaAuthCallback())

        await waitFor(() => {
          expect(mockNavigate).toHaveBeenCalled()
        })

        expect(mockOnLogIn).not.toHaveBeenCalled()
      })
    })
  })
})
