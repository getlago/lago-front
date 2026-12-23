import { act, cleanup, renderHook, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'
import { generatePath } from 'react-router'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import { SANDBOX_WHOP_CREDENTIALS_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import { onNetworkError } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import { WHOP_INTEGRATION_DETAILS_ROUTE } from '~/core/router'
import { AddWhopPaymentProviderMutation, WhopIntegrationDetailsFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import {
  useAddWhopDialog,
  WHOP_ACCOUNT_ID_INPUT_TEST_ID,
  WHOP_API_KEY_INPUT_TEST_ID,
  WHOP_CODE_INPUT_TEST_ID,
  WHOP_NAME_INPUT_TEST_ID,
  WHOP_SANDBOX_SWITCH_TEST_ID,
  WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID,
} from '../AddWhopDialog'

const mockDialogOpen = jest.fn()
const mockUpdate = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockAdd = jest.fn()
const mockNavigate = jest.fn()
const mockGetDeleteWhopProps = jest.fn()
let mockIsSandbox = false
let mockCanDeleteIntegration = true

type AddMutationOptions = {
  onCompleted?: (data: AddWhopPaymentProviderMutation) => void
}

let mockAddOptions: AddMutationOptions | undefined

const DELETE_DIALOG_PROPS: CentralizedDialogProps = {
  title: 'Delete',
  actionText: 'Delete',
  onAction: jest.fn(),
}

jest.mock('react-router', () => ({
  ...jest.requireActual('react-router'),
  useNavigate: jest.fn(() => mockNavigate),
}))

jest.mock('~/components/dialogs/FormDialogOpeningDialog', () => ({
  useFormDialogOpeningDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

jest.mock('~/components/settings/integrations/DeleteWhopIntegrationDialog', () => ({
  useDeleteWhopIntegrationDialog: () => ({
    getDeleteWhopIntegrationDialogProps: mockGetDeleteWhopProps,
    openDeleteWhopIntegrationDialog: jest.fn(),
  }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

// Identity translate so the surfaced error renders as its message key and can be
// asserted through the exported constant (never a raw translation literal).
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox, isLoading: false, productionPath: null }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: () => mockCanDeleteIntegration }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useUpdateWhopPaymentProviderMutation: () => [mockUpdate],
  useGetProviderByCodeForWhopLazyQuery: () => [mockGetProviderByCode],
  useAddWhopPaymentProviderMutation: (options?: AddMutationOptions) => {
    mockAddOptions = options
    return [mockAdd]
  },
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const provider: WhopIntegrationDetailsFragment = {
  __typename: 'WhopProvider',
  id: 'whop-provider-id',
  name: 'Test Integration',
  code: 'test_integration',
  apiKey: '••••••••key',
  accountId: 'biz_123',
  sandbox: false,
  successRedirectUrl: null,
}

const openDialog = async (data?: {
  provider?: WhopIntegrationDetailsFragment
  deleteCallback?: () => void
}) => {
  const { result } = renderHook(() => useAddWhopDialog(), { wrapper })

  act(() => {
    result.current.openAddWhopDialog(data)
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  const view = await act(() => render(<>{dialogProps.children}</>))

  return { dialogProps, container: view.container }
}

const fillNewConnection = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await user.type(screen.getByTestId(WHOP_NAME_INPUT_TEST_ID), 'Whop')
  await user.type(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID), 'apik_live')
  await user.type(screen.getByTestId(WHOP_ACCOUNT_ID_INPUT_TEST_ID), 'biz_123')
}

const getSandboxSwitch = (): HTMLElement =>
  within(screen.getByTestId(WHOP_SANDBOX_SWITCH_TEST_ID)).getByRole('checkbox')

describe('useAddWhopDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()
    mockIsSandbox = false
    mockCanDeleteIntegration = true
    mockAddOptions = undefined
    mockGetDeleteWhopProps.mockReturnValue(DELETE_DIALOG_PROPS)

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  describe('GIVEN the dialog is opened', () => {
    it('THEN keeps it open on failure and toasts network errors', async () => {
      const { dialogProps } = await openDialog()

      expect(dialogProps.closeOnError).toBe(false)
      expect(dialogProps.onError).toBe(onNetworkError)
    })
  })

  describe('GIVEN the code is already taken by another provider', () => {
    describe('WHEN submitting the dialog', () => {
      it('THEN surfaces the shared duplicate-code message and does not call the update mutation', async () => {
        mockGetProviderByCode.mockResolvedValue({
          data: { paymentProvider: { id: 'another-provider-id' } },
        })

        const { dialogProps, container } = await openDialog({ provider })

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(screen.getByTestId(WHOP_CODE_INPUT_TEST_ID)).toHaveAttribute('aria-invalid', 'true')
        expect(container).toHaveTextContent(EXISTING_CODE_ERROR_MESSAGE)
        expect(mockUpdate).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN an account ID that is not a Whop business ID', () => {
    describe('WHEN submitting the dialog', () => {
      it('THEN flags the field and does not call Lago', async () => {
        const user = userEvent.setup()
        const { dialogProps, container } = await openDialog()

        await user.type(screen.getByTestId(WHOP_NAME_INPUT_TEST_ID), 'Whop')
        await user.type(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID), 'apik_live')
        await user.type(screen.getByTestId(WHOP_ACCOUNT_ID_INPUT_TEST_ID), 'user_123')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(screen.getByTestId(WHOP_ACCOUNT_ID_INPUT_TEST_ID)).toHaveAttribute(
          'aria-invalid',
          'true',
        )
        expect(container).toHaveTextContent('text_17972336557950wy2fk94nve')
        expect(mockAdd).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a success redirect URL that is not https', () => {
    describe('WHEN submitting the dialog', () => {
      it('THEN flags the field and does not call Lago', async () => {
        const user = userEvent.setup()
        const { dialogProps, container } = await openDialog()

        await user.type(screen.getByTestId(WHOP_NAME_INPUT_TEST_ID), 'Whop')
        await user.type(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID), 'apik_live')
        await user.type(screen.getByTestId(WHOP_ACCOUNT_ID_INPUT_TEST_ID), 'biz_123')
        await user.type(
          screen.getByTestId(WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID),
          'http://example.com/success',
        )

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(container).toHaveTextContent('text_17977386231587zpu3bb9rjl')
        expect(mockAdd).not.toHaveBeenCalled()
      })

      it('THEN shows only the format error for a URL that is not valid', async () => {
        const user = userEvent.setup()
        const { dialogProps, container } = await openDialog()

        await user.type(screen.getByTestId(WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID), 'notaurl')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(container).toHaveTextContent('text_1764239804026ca61hwr3pp9')
        expect(container).not.toHaveTextContent('text_17977386231587zpu3bb9rjl')
      })
    })
  })

  describe('GIVEN a new connection', () => {
    describe('WHEN submitting valid values', () => {
      it('THEN creates the provider and opens its details page', async () => {
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: null } })
        mockAdd.mockImplementation(async () => {
          const data = { addWhopPaymentProvider: { ...provider, id: 'whop-new-id' } }

          mockAddOptions?.onCompleted?.(data)

          return { data }
        })

        const user = userEvent.setup()
        const { dialogProps } = await openDialog()

        await fillNewConnection(user)
        await user.type(
          screen.getByTestId(WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID),
          '  https://example.com/success  ',
        )

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockAdd).toHaveBeenCalledWith({
          variables: {
            input: {
              name: 'Whop',
              code: 'whop',
              apiKey: 'apik_live',
              accountId: 'biz_123',
              sandbox: false,
              successRedirectUrl: 'https://example.com/success',
            },
          },
        })
        expect(mockNavigate).toHaveBeenCalledWith(
          generatePath(WHOP_INTEGRATION_DETAILS_ROUTE, {
            integrationId: 'whop-new-id',
            integrationGroup: IntegrationsTabsOptionsEnum.Community,
          }),
        )
      })
    })
  })

  describe('GIVEN an existing connection', () => {
    it('THEN delegates the delete confirmation to the delete dialog', async () => {
      const deleteCallback = jest.fn()
      const { dialogProps } = await openDialog({ provider, deleteCallback })

      expect(mockGetDeleteWhopProps).toHaveBeenCalledWith({ provider, callback: deleteCallback })
      expect(dialogProps.canOpenDialog).toBe(true)
      expect(dialogProps.otherDialogProps).toBe(DELETE_DIALOG_PROPS)
    })

    it('THEN hides the delete action from a user who cannot delete integrations', async () => {
      mockCanDeleteIntegration = false

      const { dialogProps } = await openDialog({ provider })

      expect(dialogProps.canOpenDialog).toBe(false)
    })

    describe('WHEN saving it', () => {
      it('THEN leaves out the masked API key, the account and the environment', async () => {
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: { id: provider.id } } })
        mockUpdate.mockResolvedValue({ data: { updateWhopPaymentProvider: { id: provider.id } } })

        const { dialogProps } = await openDialog({ provider })

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: {
              id: provider.id,
              name: provider.name,
              code: provider.code,
              successRedirectUrl: null,
            },
          },
        })
      })
    })

    describe('WHEN replacing its API key', () => {
      it('THEN sends the new key', async () => {
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: { id: provider.id } } })
        mockUpdate.mockResolvedValue({ data: { updateWhopPaymentProvider: { id: provider.id } } })

        const user = userEvent.setup()
        const { dialogProps } = await openDialog({ provider })

        await user.clear(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID))
        await user.type(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID), 'apik_rotated')

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ id: provider.id, apiKey: 'apik_rotated' }),
          },
        })
      })
    })

    describe('WHEN clearing its success redirect URL', () => {
      it('THEN sends null so the URL is removed', async () => {
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: { id: provider.id } } })
        mockUpdate.mockResolvedValue({ data: { updateWhopPaymentProvider: { id: provider.id } } })

        const user = userEvent.setup()
        const { dialogProps } = await openDialog({
          provider: { ...provider, successRedirectUrl: 'https://example.com/success' },
        })

        await user.clear(screen.getByTestId(WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID))

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ id: provider.id, successRedirectUrl: null }),
          },
        })
      })
    })
  })

  describe('GIVEN the organization is a sandbox', () => {
    describe('WHEN connecting a new account', () => {
      it('THEN locks the Whop sandbox switch on', async () => {
        mockIsSandbox = true

        await openDialog()

        expect(getSandboxSwitch()).toBeChecked()
        expect(getSandboxSwitch()).toBeDisabled()
      })

      it('THEN creates the provider as a Whop sandbox connection', async () => {
        mockIsSandbox = true
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: null } })
        mockAdd.mockResolvedValue({ data: { addWhopPaymentProvider: provider } })

        const user = userEvent.setup()
        const { dialogProps } = await openDialog()

        await fillNewConnection(user)

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockAdd).toHaveBeenCalledWith({
          variables: { input: expect.objectContaining({ sandbox: true }) },
        })
      })
    })

    describe('WHEN Lago refuses live credentials', () => {
      it('THEN shows the sandbox message under the API key', async () => {
        mockIsSandbox = true
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: null } })
        mockAdd.mockResolvedValue({
          data: null,
          errors: [
            {
              message: 'Unprocessable Entity',
              extensions: {
                code: 'unprocessable_entity',
                details: { apiKey: ['sandbox_requires_test_credentials'] },
              },
            },
          ],
        })

        const user = userEvent.setup()
        const { dialogProps, container } = await openDialog()

        await fillNewConnection(user)

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(mockAdd).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ apiKey: 'apik_live', accountId: 'biz_123' }),
          },
        })
        expect(screen.getByTestId(WHOP_API_KEY_INPUT_TEST_ID)).toHaveAttribute(
          'aria-invalid',
          'true',
        )
        expect(container).toHaveTextContent(SANDBOX_WHOP_CREDENTIALS_MESSAGE)
      })
    })
  })

  describe('GIVEN the organization is not a sandbox', () => {
    it('THEN lets a new connection choose the Whop sandbox', async () => {
      await openDialog()

      expect(getSandboxSwitch()).not.toBeChecked()
      expect(getSandboxSwitch()).toBeEnabled()
    })
  })
})
