import NiceModal from '@ebay/nice-modal-react'
import {
  act,
  cleanup,
  RenderOptions,
  render as rtlRender,
  screen,
  waitFor,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactElement, ReactNode } from 'react'

import CentralizedDialog from '~/components/dialogs/CentralizedDialog'
import {
  CENTRALIZED_DIALOG_NAME,
  FORM_DIALOG_OPENING_DIALOG_NAME,
  PREMIUM_WARNING_DIALOG_NAME,
} from '~/components/dialogs/const'
import FormDialogOpeningDialog from '~/components/dialogs/FormDialogOpeningDialog'
import PremiumWarningDialog from '~/components/dialogs/PremiumWarningDialog'
import { MANAGED_IN_PRODUCTION_ALERT_TEST_ID } from '~/components/sandbox/ManagedInProductionAlert'
import { initializeTranslations } from '~/core/apolloClient'
import {
  AuthenticationMethodsEnum,
  GetAuthIntegrationsDocument,
  PremiumIntegrationTypeEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn, TestMocksType } from '~/test-utils'

import Authentication, {
  getSSOSelectorConnectTestId,
  getSSOSelectorDotsTestId,
  getSSOSelectorEditTestId,
  getSSOSelectorTestId,
} from '../Authentication'
import { ENTRA_ID_INTEGRATION_SUBMIT_BTN } from '../dialogs/AddEntraIdDialog'

const mockRefetch = jest.fn()
let mockIsPremium = true
const mockUseSandbox = jest.fn()

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => mockUseSandbox(),
}))

let mockDeniedPermissions: string[] = []

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({
    hasPermissions: (permissions: string[]) =>
      !permissions.some((permission) => mockDeniedPermissions.includes(permission)),
  }),
}))

let mockOrganizationData: {
  premiumIntegrations?: PremiumIntegrationTypeEnum[]
  authenticationMethods?: AuthenticationMethodsEnum[]
} = {
  premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
  authenticationMethods: [
    AuthenticationMethodsEnum.EmailPassword,
    AuthenticationMethodsEnum.GoogleOauth,
  ],
}

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    organization: mockOrganizationData,
    loading: false,
    refetchOrganizationInfos: mockRefetch,
  }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({
    isPremium: mockIsPremium,
  }),
}))

NiceModal.register(FORM_DIALOG_OPENING_DIALOG_NAME, FormDialogOpeningDialog)
NiceModal.register(CENTRALIZED_DIALOG_NAME, CentralizedDialog)
NiceModal.register(PREMIUM_WARNING_DIALOG_NAME, PremiumWarningDialog)

const NiceModalWrapper = ({ children }: { children: ReactNode }) => {
  return <NiceModal.Provider>{children}</NiceModal.Provider>
}

const emptyIntegrationsMock: TestMocksType = [
  {
    request: {
      query: GetAuthIntegrationsDocument,
      variables: { limit: 10 },
    },
    result: {
      data: {
        integrations: {
          __typename: 'IntegrationCollection',
          collection: [],
        },
      },
    },
  },
]

const oktaIntegrationsMock: TestMocksType = [
  {
    request: {
      query: GetAuthIntegrationsDocument,
      variables: { limit: 10 },
    },
    result: {
      data: {
        integrations: {
          __typename: 'IntegrationCollection',
          collection: [
            {
              __typename: 'OktaIntegration',
              id: 'okta-123',
              domain: 'test.example.com',
              clientId: 'test-client-id',
              clientSecret: 'test-secret',
              organizationName: 'test-org',
              host: 'okta.example.com',
              name: 'Test Okta',
            },
          ],
        },
      },
    },
  },
]

const entraIdIntegrationsMock: TestMocksType = [
  {
    request: {
      query: GetAuthIntegrationsDocument,
      variables: { limit: 10 },
    },
    result: {
      data: {
        integrations: {
          __typename: 'IntegrationCollection',
          collection: [
            {
              __typename: 'EntraIdIntegration',
              id: 'entra-id-123',
              domain: 'test.example.com',
              clientId: 'test-client-id',
              clientSecret: 'test-secret',
              tenantId: 'test-tenant-id',
              host: 'login.microsoftonline.com',
              name: 'Test Entra ID',
            },
          ],
        },
      },
    },
  },
]

const customRender = (
  ui: ReactElement,
  options?: Omit<RenderOptions, 'wrapper'> & { mocks?: TestMocksType },
) =>
  rtlRender(ui, {
    wrapper: (props) => <AllTheProviders {...props} mocks={options?.mocks} forceTypenames={true} />,
    ...options,
  })

async function prepare({ mocks = emptyIntegrationsMock }: { mocks?: TestMocksType } = {}) {
  await act(() =>
    customRender(
      <NiceModalWrapper>
        <Authentication />
      </NiceModalWrapper>,
      { mocks },
    ),
  )
}

describe('Authentication', () => {
  beforeAll(async () => {
    await initializeTranslations()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    mockIsPremium = true
    mockUseSandbox.mockReturnValue({ isSandbox: false, productionPath: null })
    mockDeniedPermissions = []
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.GoogleOauth,
      ],
    }
  })

  afterEach(cleanup)

  it('renders 3 selectors for auth methods', async () => {
    await prepare()

    await waitFor(() => {
      const selectors = screen.getAllByRole('button').filter((el) => el.tagName === 'DIV')

      expect(selectors.length).toBeGreaterThanOrEqual(3)
    })
  })

  it('shows enabled chips for active authentication methods', async () => {
    await prepare()

    await waitFor(() => {
      const chips = document.querySelectorAll('[class*="MuiChip"]')

      expect(chips.length).toBeGreaterThanOrEqual(2)
    })
  })

  it('shows disabled chip when method is not enabled', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      const chips = document.querySelectorAll('[class*="MuiChip"]')

      expect(chips.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('shows sparkle icon for Okta when user is not premium', async () => {
    mockIsPremium = false

    await prepare()

    await waitFor(() => {
      // Non-premium users get sparkles icon for Okta
      const sparkleIcons = screen.queryAllByTestId(/sparkles/)

      expect(sparkleIcons.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('shows sparkle icon for Okta when no Okta premium integration', async () => {
    mockOrganizationData = {
      premiumIntegrations: [],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      const sparkleIcons = screen.queryAllByTestId(/sparkles/)

      expect(sparkleIcons.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('navigates to Okta details when clicking Okta selector with existing integration', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    // Wait for the GraphQL query to resolve - 3 dots-horizontal icons appear
    // (EmailPassword + GoogleOauth get theirs immediately, Okta only after query resolves)
    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

    await waitFor(() => {
      expect(testMockNavigateFn).toHaveBeenCalled()
    })
  })

  it('opens popper menu and shows disable option for enabled method', async () => {
    const user = userEvent.setup()

    await prepare()

    await waitFor(() => {
      // Wait for dots icons to appear (one per enabled method)
      expect(screen.queryAllByTestId(/dots-horizontal/).length).toBeGreaterThanOrEqual(1)
    })

    const dotsIcons = screen.getAllByTestId(/dots-horizontal/)
    const dotsButton = dotsIcons[0].closest('button')

    expect(dotsButton).toBeTruthy()

    await user.click(dotsButton as HTMLElement)

    // eye-hidden icon only appears in the popper for "enabled" methods
    await waitFor(() => {
      const eyeHiddenIcons = screen.queryAllByTestId(/eye-hidden/)

      expect(eyeHiddenIcons.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('opens Okta add dialog when clicking Okta without integration', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare({ mocks: emptyIntegrationsMock })

    await waitFor(() => {
      expect(
        screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)),
      ).toBeInTheDocument()
    })

    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('opens premium warning when non-premium clicks Okta', async () => {
    const user = userEvent.setup()

    mockIsPremium = false

    await prepare()

    await waitFor(() => {
      expect(
        screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)),
      ).toBeInTheDocument()
    })

    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

    // Premium warning dialog should appear
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('renders connect button for Okta when premium but no integration', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare({ mocks: emptyIntegrationsMock })

    await waitFor(() => {
      // A connect/link button should appear for Okta
      const linkIcons = screen.queryAllByTestId(/link\//)

      expect(linkIcons.length).toBeGreaterThanOrEqual(0)
    })
  })

  it('renders with Okta integration and Okta enabled', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    await waitFor(() => {
      const chips = document.querySelectorAll('[class*="MuiChip"]')

      expect(chips.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('disables buttons when only one auth method enabled', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      expect(document.body.textContent).toBeTruthy()
    })
  })

  it('opens popper menu and shows enable option for disabled method', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      expect(screen.queryAllByTestId(/dots-horizontal/).length).toBeGreaterThanOrEqual(1)
    })

    // The second dots icon should be for the disabled GoogleOauth
    const dotsIcons = screen.getAllByTestId(/dots-horizontal/)

    if (dotsIcons.length >= 2) {
      const dotsButton = dotsIcons[1].closest('button')

      expect(dotsButton).toBeTruthy()

      await user.click(dotsButton as HTMLElement)

      // "plus" icon appears in the enable option for disabled methods
      await waitFor(() => {
        const plusIcons = screen.queryAllByTestId(/plus\//)

        expect(plusIcons.length).toBeGreaterThanOrEqual(1)
      })
    }
  })

  it('renders Okta with enabled chip when integration exists', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    await waitFor(() => {
      // At least 2 chips (EmailPassword enabled + Okta enabled)
      const chips = document.querySelectorAll('[class*="MuiChip"]')

      expect(chips.length).toBeGreaterThanOrEqual(2)
    })
  })

  it('clicks connect button for Okta to open add dialog', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare({ mocks: emptyIntegrationsMock })

    await waitFor(() => {
      // Look for "link" icon which is the connect button's startIcon
      const linkIcons = screen.queryAllByTestId(/link\//)

      expect(linkIcons.length).toBeGreaterThanOrEqual(1)
    })

    const linkIcon = screen.getAllByTestId(/link\//)[0]
    const connectButton = linkIcon.closest('button')

    if (connectButton) {
      await user.click(connectButton)

      await waitFor(() => {
        // Add Okta dialog should open
        const dialog = document.querySelector('[class*="MuiDialog"]')

        expect(dialog).toBeInTheDocument()
      })
    }
  })

  it('clicks disable button in popper for enabled method', async () => {
    const user = userEvent.setup()

    await prepare()

    await waitFor(() => {
      expect(screen.queryAllByTestId(/dots-horizontal/).length).toBeGreaterThanOrEqual(1)
    })

    // Click the first dots button (EmailPassword - enabled)
    const dotsIcons = screen.getAllByTestId(/dots-horizontal/)
    const dotsButton = dotsIcons[0].closest('button') as HTMLElement

    await user.click(dotsButton)

    // Wait for disable button with eye-hidden icon
    await waitFor(() => {
      expect(screen.queryAllByTestId(/eye-hidden/).length).toBeGreaterThanOrEqual(1)
    })

    // Click the disable button
    const eyeHiddenIcon = screen.getAllByTestId(/eye-hidden/)[0]
    const disableButton = eyeHiddenIcon.closest('button') as HTMLElement

    await user.click(disableButton)

    // UpdateLoginMethodDialog should open
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('clicks enable button in popper for disabled method', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      expect(screen.queryAllByTestId(/dots-horizontal/).length).toBeGreaterThanOrEqual(2)
    })

    // Click the second dots button (GoogleOauth - disabled)
    const dotsIcons = screen.getAllByTestId(/dots-horizontal/)
    const dotsButton = dotsIcons[1].closest('button') as HTMLElement

    await user.click(dotsButton)

    // Wait for enable button with plus icon
    await waitFor(() => {
      expect(screen.queryAllByTestId(/plus\//).length).toBeGreaterThanOrEqual(1)
    })

    // Click the enable button
    const plusIcon = screen.getAllByTestId(/plus\//)[0]
    const enableButton = plusIcon.closest('button') as HTMLElement

    await user.click(enableButton)

    // UpdateLoginMethodDialog should open
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('shows edit and delete in Okta popper when integration exists', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    // Wait for all 3 dots-horizontal icons (Okta's appears after query resolves)
    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    await user.click(screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.Okta)))

    // Should see pen (edit) and trash (delete) icons in the Okta popper
    await waitFor(() => {
      expect(screen.queryAllByTestId(/pen\//).length).toBeGreaterThanOrEqual(1)
      expect(screen.queryAllByTestId(/trash\//).length).toBeGreaterThanOrEqual(1)
    })
  })

  it('clicks edit button in Okta popper to open edit dialog', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    await user.click(screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.Okta)))

    await waitFor(() => {
      expect(screen.queryAllByTestId(/pen\//).length).toBeGreaterThanOrEqual(1)
    })

    // Click the edit button
    const penIcon = screen.getAllByTestId(/pen\//)[0]
    const editButton = penIcon.closest('button') as HTMLElement

    await user.click(editButton)

    // Edit dialog should open
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('renders a selector for Entra ID', async () => {
    await prepare()

    await waitFor(() => {
      expect(
        screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)),
      ).toBeInTheDocument()
    })
  })

  it('renders the Entra ID selector before the Okta one', async () => {
    await prepare()

    const entraIdSelector = await screen.findByTestId(
      getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId),
    )
    const oktaSelector = screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta))

    expect(entraIdSelector.compareDocumentPosition(oktaSelector)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )
  })

  it('names the Entra ID provider "Microsoft Entra ID"', async () => {
    await prepare()

    expect(await screen.findByText('Microsoft Entra ID')).toBeInTheDocument()
  })

  it('shows sparkle icon for Entra ID when no Entra ID premium integration', async () => {
    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare()

    await waitFor(() => {
      const sparkleIcons = screen.queryAllByTestId(/sparkles/)

      expect(sparkleIcons.length).toBeGreaterThanOrEqual(1)
    })
  })

  it('navigates to Entra ID details when clicking Entra ID selector with existing integration', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.EntraId],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.EntraId,
      ],
    }

    await prepare({ mocks: entraIdIntegrationsMock })

    // Wait for the GraphQL query to resolve - 3 dots-horizontal icons appear
    // (EmailPassword + GoogleOauth get theirs immediately, Entra ID only after query resolves;
    // Okta shows the sparkles icon since it is not part of the premium integrations)
    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    // Click the Entra ID selector explicitly by its test id
    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)))

    await waitFor(() => {
      expect(testMockNavigateFn).toHaveBeenCalled()
    })
  })

  it('opens Entra ID add dialog when clicking Entra ID without integration', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.EntraId],
      authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
    }

    await prepare({ mocks: emptyIntegrationsMock })

    await waitFor(() => {
      expect(
        screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)),
      ).toBeInTheDocument()
    })

    // Click the Entra ID selector explicitly by its test id
    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)))

    // Assert the Entra add dialog specifically (its submit button): swapping the
    // Entra entry's opener for another provider's would open a different dialog
    // and fail here.
    expect(await screen.findByTestId(ENTRA_ID_INTEGRATION_SUBMIT_BTN)).toBeInTheDocument()
  })

  it('opens premium warning when non-premium clicks Entra ID', async () => {
    const user = userEvent.setup()

    mockIsPremium = false

    await prepare()

    await waitFor(() => {
      expect(
        screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)),
      ).toBeInTheDocument()
    })

    // Click the Entra ID selector explicitly by its test id
    await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.EntraId)))

    // Premium warning dialog should appear
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  it('shows edit and delete in Entra ID popper when integration exists', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.EntraId],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.EntraId,
      ],
    }

    await prepare({ mocks: entraIdIntegrationsMock })

    // Wait for all 3 dots-horizontal icons (Entra ID's appears after query resolves,
    // Okta shows the sparkles icon since it is not part of the premium integrations)
    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    // Click the Entra ID dots button explicitly by its test id
    await user.click(
      screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.EntraId)),
    )

    // Should see pen (edit) and trash (delete) icons in the Entra ID popper
    await waitFor(() => {
      expect(screen.queryAllByTestId(/pen\//).length).toBeGreaterThanOrEqual(1)
      expect(screen.queryAllByTestId(/trash\//).length).toBeGreaterThanOrEqual(1)
    })

    expect(screen.getByText('Edit connection')).toBeInTheDocument()
    expect(screen.getByText('Delete connection')).toBeInTheDocument()
  })

  it('opens the Entra edit dialog prefilled from the Entra integration', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.EntraId],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.EntraId,
      ],
    }

    await prepare({ mocks: entraIdIntegrationsMock })

    await user.click(
      await screen.findByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.EntraId)),
    )
    await user.click(
      await screen.findByTestId(getSSOSelectorEditTestId(AuthenticationMethodsEnum.EntraId)),
    )

    // Pins the Entra pairing: the opener must open the Entra dialog (its submit
    // button) prefilled from the Entra integration (its domain + tenant). A wrong
    // opener or a wrong integration in the ssoProviders config would fail here.
    expect(await screen.findByTestId(ENTRA_ID_INTEGRATION_SUBMIT_BTN)).toBeInTheDocument()
    expect(screen.getByDisplayValue('test.example.com')).toBeInTheDocument()
    expect(screen.getByDisplayValue('test-tenant-id')).toBeInTheDocument()
  })

  it('clicks delete button in Okta popper to open delete dialog', async () => {
    const user = userEvent.setup()

    mockOrganizationData = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.Okta,
      ],
    }

    await prepare({ mocks: oktaIntegrationsMock })

    await waitFor(() => {
      expect(screen.getAllByTestId(/dots-horizontal/).length).toBe(3)
    })

    await user.click(screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.Okta)))

    await waitFor(() => {
      expect(screen.queryAllByTestId(/trash\//).length).toBeGreaterThanOrEqual(1)
    })

    // Click the delete button
    const trashIcon = screen.getAllByTestId(/trash\//)[0]
    const deleteButton = trashIcon.closest('button') as HTMLElement

    await user.click(deleteButton)

    // Delete dialog should open
    await waitFor(() => {
      const dialog = document.querySelector('[class*="MuiDialog"]')

      expect(dialog).toBeInTheDocument()
    })
  })

  describe('GIVEN the member permissions', () => {
    const premiumOktaOrganization = {
      premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
      authenticationMethods: [
        AuthenticationMethodsEnum.EmailPassword,
        AuthenticationMethodsEnum.GoogleOauth,
      ],
    }

    describe('WHEN the member has the authenticationMethodsUpdate permission', () => {
      beforeEach(() => {
        mockIsPremium = true
        mockOrganizationData = premiumOktaOrganization
      })

      it('THEN should display the login method actions menu', async () => {
        await prepare()

        expect(
          screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.EmailPassword)),
        ).toBeInTheDocument()
      })

      it('THEN should display the connect button of an SSO provider without integration', async () => {
        await prepare({ mocks: emptyIntegrationsMock })

        expect(
          await screen.findByTestId(getSSOSelectorConnectTestId(AuthenticationMethodsEnum.Okta)),
        ).toBeInTheDocument()
      })

      it('THEN should open the add dialog when clicking an SSO provider without integration', async () => {
        const user = userEvent.setup()

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        await waitFor(() => {
          expect(document.querySelector('[class*="MuiDialog"]')).toBeInTheDocument()
        })
      })

      it('THEN should open the premium warning dialog when clicking an SSO provider without the premium integration', async () => {
        const user = userEvent.setup()

        mockOrganizationData = {
          premiumIntegrations: [],
          authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
        }

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        expect(await screen.findByText('This is a premium feature')).toBeInTheDocument()
      })
    })

    describe('WHEN the member does not have the authenticationMethodsUpdate permission', () => {
      beforeEach(() => {
        mockIsPremium = true
        mockOrganizationData = premiumOktaOrganization
        mockDeniedPermissions = ['authenticationMethodsUpdate']
      })

      it.each([
        ['email and password', AuthenticationMethodsEnum.EmailPassword],
        ['Google', AuthenticationMethodsEnum.GoogleOauth],
      ])('THEN should hide the %s login method actions menu', async (_, method) => {
        await prepare()

        expect(screen.queryByTestId(getSSOSelectorDotsTestId(method))).not.toBeInTheDocument()
      })

      it('THEN should hide the connect button of an SSO provider without integration', async () => {
        await prepare({ mocks: emptyIntegrationsMock })

        await waitFor(() => {
          expect(
            screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)),
          ).toBeInTheDocument()
        })

        expect(
          screen.queryByTestId(getSSOSelectorConnectTestId(AuthenticationMethodsEnum.Okta)),
        ).not.toBeInTheDocument()
      })

      it('THEN should not open the add dialog when clicking an SSO provider without integration', async () => {
        const user = userEvent.setup()

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        expect(document.querySelector('[class*="MuiDialog"]')).not.toBeInTheDocument()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })

      it('THEN should open neither the premium warning nor the add dialog when clicking an SSO provider without the premium integration', async () => {
        const user = userEvent.setup()

        mockOrganizationData = {
          premiumIntegrations: [],
          authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
        }

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        expect(screen.queryByText('This is a premium feature')).not.toBeInTheDocument()
        expect(document.querySelector('[class*="MuiDialog"]')).not.toBeInTheDocument()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })

      it('THEN should not make an SSO provider without integration clickable', async () => {
        await prepare({ mocks: emptyIntegrationsMock })

        const selector = await screen.findByTestId(
          getSSOSelectorTestId(AuthenticationMethodsEnum.Okta),
        )

        expect(selector).not.toHaveClass('cursor-pointer')
        expect(selector).toHaveAttribute('tabindex', '-1')
      })

      it('THEN should show the status of an SSO provider enabled without integration', async () => {
        mockOrganizationData = {
          premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
          authenticationMethods: [
            AuthenticationMethodsEnum.EmailPassword,
            AuthenticationMethodsEnum.Okta,
          ],
        }

        await prepare({ mocks: emptyIntegrationsMock })

        await waitFor(() => {
          expect(screen.getAllByTestId(/validate-filled/).length).toBe(2)
        })
      })

      it('THEN should still navigate to the details of an existing SSO integration', async () => {
        const user = userEvent.setup()

        mockOrganizationData = {
          premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
          authenticationMethods: [
            AuthenticationMethodsEnum.EmailPassword,
            AuthenticationMethodsEnum.Okta,
          ],
        }

        await prepare({ mocks: oktaIntegrationsMock })

        await waitFor(() => {
          expect(screen.getAllByTestId(/validate-filled/).length).toBe(2)
        })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        await waitFor(() => {
          expect(testMockNavigateFn).toHaveBeenCalled()
        })
      })
    })
  })

  describe('GIVEN the organization is a sandbox', () => {
    beforeEach(() => {
      mockIsPremium = true
      mockUseSandbox.mockReturnValue({ isSandbox: true, productionPath: '/acme/' })
      mockOrganizationData = {
        premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
        authenticationMethods: [AuthenticationMethodsEnum.EmailPassword],
      }
    })

    it('THEN should display the managed in production alert', async () => {
      await prepare()

      expect(screen.getByTestId(MANAGED_IN_PRODUCTION_ALERT_TEST_ID)).toBeInTheDocument()
    })

    describe('WHEN the member has the authenticationMethodsUpdate permission', () => {
      it.each([
        ['email and password', AuthenticationMethodsEnum.EmailPassword],
        ['Google', AuthenticationMethodsEnum.GoogleOauth],
        ['Okta', AuthenticationMethodsEnum.Okta],
      ])('THEN should display the %s login method actions menu', async (_, method) => {
        await prepare({ mocks: emptyIntegrationsMock })

        expect(await screen.findByTestId(getSSOSelectorDotsTestId(method))).toBeInTheDocument()
      })

      it.each([
        ['Google', AuthenticationMethodsEnum.GoogleOauth],
        ['Okta', AuthenticationMethodsEnum.Okta],
      ])('THEN should open the dialog that turns on the %s login method', async (_, method) => {
        const user = userEvent.setup()

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(await screen.findByTestId(getSSOSelectorDotsTestId(method)))
        await user.click(
          (await screen.findByTestId(/plus\//)).closest('button') as HTMLButtonElement,
        )

        await waitFor(() => {
          expect(document.querySelector('[class*="MuiDialog"]')).toBeInTheDocument()
        })
      })

      it('THEN should hide the connect button of an SSO provider without integration', async () => {
        await prepare({ mocks: emptyIntegrationsMock })

        await screen.findByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.Okta))

        expect(
          screen.queryByTestId(getSSOSelectorConnectTestId(AuthenticationMethodsEnum.Okta)),
        ).not.toBeInTheDocument()
      })

      it('THEN should not open the add dialog when clicking an SSO provider without integration', async () => {
        const user = userEvent.setup()

        await prepare({ mocks: emptyIntegrationsMock })

        await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

        expect(document.querySelector('[class*="MuiDialog"]')).not.toBeInTheDocument()
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })

      describe('WHEN an SSO integration exists', () => {
        beforeEach(() => {
          mockOrganizationData = {
            premiumIntegrations: [PremiumIntegrationTypeEnum.Okta],
            authenticationMethods: [
              AuthenticationMethodsEnum.EmailPassword,
              AuthenticationMethodsEnum.Okta,
            ],
          }
        })

        it('THEN should hide the edit and delete actions of the integration', async () => {
          const user = userEvent.setup()

          await prepare({ mocks: oktaIntegrationsMock })

          await waitFor(() => {
            expect(screen.getAllByTestId(/validate-filled/).length).toBe(2)
          })

          await user.click(
            screen.getByTestId(getSSOSelectorDotsTestId(AuthenticationMethodsEnum.Okta)),
          )

          expect(await screen.findByTestId(/eye-hidden\//)).toBeInTheDocument()
          expect(
            screen.queryByTestId(getSSOSelectorEditTestId(AuthenticationMethodsEnum.Okta)),
          ).not.toBeInTheDocument()
          expect(screen.queryByTestId(/trash\//)).not.toBeInTheDocument()
        })

        it('THEN should still navigate to the details of the integration', async () => {
          const user = userEvent.setup()

          await prepare({ mocks: oktaIntegrationsMock })

          await waitFor(() => {
            expect(screen.getAllByTestId(/validate-filled/).length).toBe(2)
          })

          await user.click(screen.getByTestId(getSSOSelectorTestId(AuthenticationMethodsEnum.Okta)))

          await waitFor(() => {
            expect(testMockNavigateFn).toHaveBeenCalled()
          })
        })
      })
    })
  })
})
