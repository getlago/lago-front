import { MockedProvider } from '@apollo/client/testing'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'

import { envGlobalVar } from '~/core/apolloClient'

import Login, { LOGIN_DATA_REGION_TEST_ID } from '../Login'

const getByDataTest = (testId: string) => document.querySelector(`[data-test="${testId}"]`)

const mockNavigate = jest.fn()
const mockClosePanel = jest.fn()
const mockHasDefinedGQLError = jest.fn()
const mockLoginUser = jest.fn()
const mockOnLogIn = jest.fn()

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, options?: Record<string, unknown>) =>
      options ? `${key} ${JSON.stringify(options)}` : key,
  }),
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
  useLocation: () => ({ state: null }),
}))

jest.mock('~/hooks/useDeveloperTool', () => ({
  ...jest.requireActual('~/hooks/useDeveloperTool'),
  useDeveloperTool: () => ({ closePanel: mockClosePanel }),
  resetDevtoolsNavigation: jest.fn(),
}))

jest.mock('~/components/auth/GoogleAuthButton', () => ({
  __esModule: true,
  ...jest.requireActual('~/components/auth/GoogleAuthButton'),
  default: ({ label }: { label: string }) => (
    <button data-test="google-auth-button">{label}</button>
  ),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  envGlobalVar: jest.fn(jest.requireActual('~/core/apolloClient').envGlobalVar),
  hasDefinedGQLError: (...args: unknown[]) => mockHasDefinedGQLError(...args),
  onLogIn: (...args: unknown[]) => mockOnLogIn(...args),
}))

// The combobox list is virtualized: jsdom has no layout, so every option is rendered.
jest.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: (config: { count: number; estimateSize: (index: number) => number }) => ({
    getVirtualItems: () =>
      Array.from({ length: config.count }, (_, index) => ({
        index,
        key: index,
        size: config.estimateSize(index),
        start: index * config.estimateSize(index),
      })),
    getTotalSize: () => config.count * config.estimateSize(0),
    scrollToIndex: jest.fn(),
    measureElement: jest.fn(),
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useLoginUserMutation: (options: { onCompleted?: (res: unknown) => void }) => {
    mockLoginUser.mockImplementation(async () => {
      const res = { data: { loginUser: { token: 'token' } } }

      await options?.onCompleted?.(res.data)

      return res
    })

    return [mockLoginUser, { error: undefined }]
  },
}))

type EnvGlobal = ReturnType<typeof envGlobalVar>

const PAGE_ORIGIN = window.location.origin
const EU_FRONT_URL = 'https://app.eu.getlago.com/'
const UNITED_STATES_KEY = 'text_1793895787929iv5tx54sh92'
const EUROPEAN_UNION_KEY = 'text_1793895787929a6fnl607ebf'

const mockedEnvGlobalVar = jest.mocked(envGlobalVar)

const mockRegionFrontUrls = ({
  usFrontUrl,
  euFrontUrl,
}: Pick<EnvGlobal, 'usFrontUrl' | 'euFrontUrl'>): void => {
  mockedEnvGlobalVar.mockReturnValue({
    ...jest
      .requireActual<typeof import('~/core/apolloClient')>('~/core/apolloClient')
      .envGlobalVar(),
    usFrontUrl,
    euFrontUrl,
  })
}

// jsdom makes window.location.assign read-only, so the spy goes on the object it delegates to
const spyOnLocationAssign = (): jest.SpyInstance => {
  const implSymbol = Object.getOwnPropertySymbols(window.location).find(
    (symbol) => symbol.description === 'impl',
  ) as symbol
  const locationImpl = (window.location as unknown as Record<symbol, Pick<Location, 'assign'>>)[
    implSymbol
  ]

  return jest.spyOn(locationImpl, 'assign').mockImplementation(() => undefined)
}

const getRegionInput = (): HTMLInputElement =>
  within(getByDataTest(LOGIN_DATA_REGION_TEST_ID) as HTMLElement).getByRole(
    'combobox',
  ) as HTMLInputElement

const renderLogin = async (initialEntries: string[] = ['/login']) => {
  let result

  await act(async () => {
    result = render(
      <MockedProvider mocks={[]} addTypename={false}>
        <MemoryRouter initialEntries={initialEntries}>
          <Login />
        </MemoryRouter>
      </MockedProvider>,
    )
  })

  return result
}

describe('Login', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasDefinedGQLError.mockReturnValue(false)
  })

  describe('GIVEN the form is rendered', () => {
    it('THEN should display the email and password fields and the submit button', async () => {
      await renderLogin()

      expect(document.querySelector('input[name="email"]')).toBeInTheDocument()
      expect(document.querySelector('input[name="password"]')).toBeInTheDocument()
      expect(getByDataTest('submit')).toBeInTheDocument()
    })

    it('THEN should not display the incorrect login alert', async () => {
      await renderLogin()

      expect(getByDataTest('incorrect-login-or-password-alert')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the user submits the form with empty fields', () => {
    it('THEN should display a required error for both fields', async () => {
      const user = userEvent.setup()

      await renderLogin()

      await act(async () => {
        await user.click(getByDataTest('submit') as HTMLButtonElement)
      })

      await waitFor(() => {
        expect(document.querySelectorAll('[data-test="text-field-error"]')).toHaveLength(2)
      })

      expect(mockLoginUser).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the user submits the form with valid credentials', () => {
    it('THEN should call the login mutation with the entered values', async () => {
      const user = userEvent.setup()

      await renderLogin()

      await user.type(
        document.querySelector('input[name="email"]') as HTMLInputElement,
        'foo@bar.com',
      )
      await user.type(
        document.querySelector('input[name="password"]') as HTMLInputElement,
        'password',
      )

      await act(async () => {
        await user.click(getByDataTest('submit') as HTMLButtonElement)
      })

      await waitFor(() => {
        expect(mockLoginUser).toHaveBeenCalledWith(
          expect.objectContaining({
            variables: { input: { email: 'foo@bar.com', password: 'password' } },
          }),
        )
      })
    })

    it('THEN should submit when pressing Enter in the password field', async () => {
      const user = userEvent.setup()

      await renderLogin()

      await user.type(
        document.querySelector('input[name="email"]') as HTMLInputElement,
        'foo@bar.com',
      )

      const passwordInput = document.querySelector('input[name="password"]') as HTMLInputElement

      await user.type(passwordInput, 'password')

      await act(async () => {
        await user.type(passwordInput, '{Enter}')
      })

      await waitFor(() => {
        expect(mockLoginUser).toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the login mutation returns an incorrect login or password error', () => {
    it('THEN should display the incorrect login or password alert', async () => {
      mockHasDefinedGQLError.mockImplementation(
        (code: string) => code === 'IncorrectLoginOrPassword',
      )

      await renderLogin()

      expect(getByDataTest('incorrect-login-or-password-alert')).toBeInTheDocument()
    })
  })

  describe('GIVEN the user was redirected with an okta auth method error', () => {
    it('THEN should display the login method not authorized alert', async () => {
      await renderLogin(['/login?lago_error_code=okta_login_method_not_authorized'])

      expect(getByDataTest('login-method-not-authorized-alert')).toBeInTheDocument()
    })
  })

  describe('GIVEN the user was redirected with an entra id auth method error', () => {
    it('THEN should display the login method not authorized alert only', async () => {
      await renderLogin(['/login?lago_error_code=entra_id_login_method_not_authorized'])

      expect(getByDataTest('login-method-not-authorized-alert')).toBeInTheDocument()
      expect(getByDataTest('login-callback-error-alert')).not.toBeInTheDocument()
    })
  })

  describe.each([
    ['okta', 'internal_error'],
    ['entra id', 'unprocessable_entity'],
  ])('GIVEN the %s callback failed with %s', (_, errorCode) => {
    beforeEach(() => {
      window.history.replaceState({}, '', `/login?region=eu&lago_error_code=${errorCode}`)
    })

    afterEach(() => {
      window.history.replaceState({}, '', '/')
    })

    it('THEN should display the generic error alert', async () => {
      await renderLogin([`/login?lago_error_code=${errorCode}`])

      expect(getByDataTest('login-callback-error-alert')).toHaveTextContent(
        'text_62b31e1f6a5b8b1b745ece48',
      )
      expect(getByDataTest('login-method-not-authorized-alert')).not.toBeInTheDocument()
    })

    it('THEN should remove only the error code from the URL', async () => {
      await renderLogin([`/login?lago_error_code=${errorCode}`])

      expect(window.location.search).toBe('?region=eu')
    })
  })

  describe('GIVEN the user was redirected with a google error code', () => {
    it('THEN should leave the error to GoogleAuthButton', async () => {
      await renderLogin(['/login?lago_error_code=user_does_not_exist'])

      expect(getByDataTest('login-callback-error-alert')).not.toBeInTheDocument()
      expect(getByDataTest('login-method-not-authorized-alert')).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the user clicks on the Okta login button', () => {
    it('THEN should navigate to the Okta login route', async () => {
      const user = userEvent.setup()

      await renderLogin()

      const oktaButton = document.querySelectorAll('button')

      const oktaLoginButton = Array.from(oktaButton).find((button) =>
        button.textContent?.includes('text_664c90c9b2b6c2012aa50bce'),
      ) as HTMLButtonElement

      await user.click(oktaLoginButton)

      expect(mockNavigate).toHaveBeenCalledWith('/login/okta', { state: null })
    })
  })

  describe('GIVEN the user clicks on the Microsoft Entra ID login button', () => {
    it('THEN should navigate to the Entra ID login route', async () => {
      const user = userEvent.setup()

      await renderLogin()

      const entraIdLoginButton = Array.from(document.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('text_1784307344254zepa808t6gd'),
      ) as HTMLButtonElement

      await user.click(entraIdLoginButton)

      expect(mockNavigate).toHaveBeenCalledWith('/login/entra', { state: null })
    })

    it('THEN should render the Microsoft logo at the same size as the other SSO buttons', async () => {
      await renderLogin()

      const entraIdLoginButton = Array.from(document.querySelectorAll('button')).find((button) =>
        button.textContent?.includes('text_1784307344254zepa808t6gd'),
      ) as HTMLButtonElement

      expect(entraIdLoginButton.querySelector('[data-test="microsoft/medium"]')).toBeInTheDocument()
    })
  })

  describe('GIVEN the region front URLs', () => {
    afterEach(() => {
      mockedEnvGlobalVar.mockReset()
      mockedEnvGlobalVar.mockImplementation(
        jest.requireActual<typeof import('~/core/apolloClient')>('~/core/apolloClient')
          .envGlobalVar,
      )
    })

    it('THEN should show the data region select only when both are valid, on the current region', async () => {
      mockRegionFrontUrls({ usFrontUrl: '', euFrontUrl: EU_FRONT_URL })

      const { unmount } = (await renderLogin()) as unknown as { unmount: () => void }

      expect(getByDataTest(LOGIN_DATA_REGION_TEST_ID)).not.toBeInTheDocument()

      unmount()
      mockRegionFrontUrls({ usFrontUrl: PAGE_ORIGIN, euFrontUrl: EU_FRONT_URL })

      await renderLogin()

      expect(getRegionInput()).toHaveValue(UNITED_STATES_KEY)
    })

    it.each(['/login?sfdc=true', '/login?ifrm=true'])(
      'THEN should hide the data region select when embedded in an iframe (%s)',
      async (path) => {
        mockRegionFrontUrls({ usFrontUrl: PAGE_ORIGIN, euFrontUrl: EU_FRONT_URL })

        await renderLogin([path])

        expect(getByDataTest(LOGIN_DATA_REGION_TEST_ID)).not.toBeInTheDocument()
      },
    )

    it('THEN should open the other region login page when the user picks it', async () => {
      const assignSpy = spyOnLocationAssign()
      const user = userEvent.setup()

      mockRegionFrontUrls({ usFrontUrl: PAGE_ORIGIN, euFrontUrl: EU_FRONT_URL })

      await renderLogin()

      await user.click(getRegionInput())

      const options = await screen.findAllByRole('option')

      await user.click(
        options.find((option) => option.textContent === EUROPEAN_UNION_KEY) as HTMLElement,
      )

      expect(assignSpy).toHaveBeenCalledWith('https://app.eu.getlago.com/login')

      assignSpy.mockRestore()
    })
  })
})
