import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import { AddAdyenProviderDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { useAddAdyenDialog } from '../AddAdyenDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'

const mockDialogOpen = jest.fn()
const mockAddApiKey = jest.fn()
const mockUpdateApiKey = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockDeleteAdyen = jest.fn()
const mockIsSandbox = jest.fn()

const LIVE_PREFIX_INPUT_SELECTOR = 'input[name="livePrefix"]'
const API_KEY_INPUT_PLACEHOLDER_KEY = 'text_645d071272418a14c1c76a83'
const MERCHANT_ACCOUNT_INPUT_PLACEHOLDER_KEY = 'text_645d071272418a14c1c76a9c'
const LIVE_PREFIX_INPUT_PLACEHOLDER_KEY = 'text_645d071272418a14c1c76ab0'
const HMAC_KEY_INPUT_PLACEHOLDER_KEY = 'text_645d071272418a14c1c76ac4'

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox(), productionPath: null }),
}))

jest.mock('~/components/dialogs/FormDialogOpeningDialog', () => ({
  useFormDialogOpeningDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

// Identity translate so the surfaced error renders as its message key and can be
// asserted through the exported constant (never a raw translation literal).
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAddAdyenApiKeyMutation: () => [mockAddApiKey],
  useUpdateAdyenApiKeyMutation: () => [mockUpdateApiKey],
  useGetProviderByCodeForAdyenLazyQuery: () => [mockGetProviderByCode],
  useDeleteAdyenIntegrationMutation: () => [mockDeleteAdyen],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const adyenProvider: AddAdyenProviderDialogFragment = {
  __typename: 'AdyenProvider',
  id: 'adyen-provider-id',
  name: 'Test Integration',
  code: 'test_integration',
  apiKey: 'api-key',
  hmacKey: 'hmac-key',
  livePrefix: 'live-prefix',
  merchantAccount: 'merchant-account',
}

const openEditDialog = async (provider = adyenProvider) => {
  const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

  act(() => {
    result.current.openAddAdyenDialog({ provider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddAdyenDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockIsSandbox.mockReturnValue(false)
    mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: null } })
    mockUpdateApiKey.mockResolvedValue({ data: { updateAdyenPaymentProvider: null } })
  })

  describe('GIVEN the dialog is opened in edition mode', () => {
    it('THEN shows the warning and editable saved credentials', async () => {
      await openEditDialog()

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText(API_KEY_INPUT_PLACEHOLDER_KEY)).toHaveValue(
        adyenProvider.apiKey,
      )
      expect(screen.getByPlaceholderText(API_KEY_INPUT_PLACEHOLDER_KEY)).toBeEnabled()
      expect(screen.getByPlaceholderText(MERCHANT_ACCOUNT_INPUT_PLACEHOLDER_KEY)).toBeEnabled()
      expect(screen.getByPlaceholderText(LIVE_PREFIX_INPUT_PLACEHOLDER_KEY)).toBeEnabled()
      expect(screen.getByPlaceholderText(HMAC_KEY_INPUT_PLACEHOLDER_KEY)).toBeEnabled()
    })

    it('THEN shows optional credential fields even when they have no saved value', async () => {
      const dialogProps = await openEditDialog({
        ...adyenProvider,
        hmacKey: null,
        livePrefix: null,
      })

      expect(screen.getByPlaceholderText(LIVE_PREFIX_INPUT_PLACEHOLDER_KEY)).toHaveValue('')
      expect(screen.getByPlaceholderText(HMAC_KEY_INPUT_PLACEHOLDER_KEY)).toHaveValue('')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdateApiKey).toHaveBeenCalledWith({
        variables: {
          input: {
            id: adyenProvider.id,
            name: adyenProvider.name,
            code: adyenProvider.code,
          },
        },
      })
    })

    describe('WHEN saving unchanged credentials', () => {
      it('THEN omits every credential from the update', async () => {
        const dialogProps = await openEditDialog()

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: adyenProvider.id,
              name: adyenProvider.name,
              code: adyenProvider.code,
            },
          },
        })
      })
    })

    describe('WHEN changing the API key and code', () => {
      it('THEN sends the changed credential without the unchanged ones', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()
        const apiKeyInput = screen.getByPlaceholderText(API_KEY_INPUT_PLACEHOLDER_KEY)
        const codeInput = screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')

        await user.clear(apiKeyInput)
        await user.type(apiKeyInput, 'rotated-api-key')
        await user.clear(codeInput)
        await user.type(codeInput, 'edited_code')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: adyenProvider.id,
              name: adyenProvider.name,
              code: 'edited_code',
              apiKey: 'rotated-api-key',
            },
          },
        })
      })
    })

    describe.each([
      ['API key', API_KEY_INPUT_PLACEHOLDER_KEY],
      ['Merchant Account', MERCHANT_ACCOUNT_INPUT_PLACEHOLDER_KEY],
    ])('WHEN clearing the required %s', (_, placeholder) => {
      it('THEN shows a validation error and sends no update', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()

        await user.clear(screen.getByPlaceholderText(placeholder))

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(await screen.findByText('text_624ea7c29103fd010732ab7d')).toBeInTheDocument()
        expect(mockUpdateApiKey).not.toHaveBeenCalled()
      })
    })

    describe('WHEN clearing the optional HMAC signature', () => {
      it('THEN sends the blank change without a validation error', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()

        await user.clear(screen.getByPlaceholderText(HMAC_KEY_INPUT_PLACEHOLDER_KEY))

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: adyenProvider.id,
              name: adyenProvider.name,
              code: adyenProvider.code,
              hmacKey: '',
            },
          },
        })
      })
    })

    describe('WHEN dismissing the dialog', () => {
      it('THEN sends no update', async () => {
        mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })
        const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

        act(() => {
          result.current.openAddAdyenDialog({ provider: adyenProvider })
        })

        await waitFor(() => expect(mockDialogOpen).toHaveBeenCalledTimes(1))
        expect(mockUpdateApiKey).not.toHaveBeenCalled()
      })
    })

    describe('WHEN an update fails', () => {
      it('THEN keeps the entered value in the open dialog', async () => {
        const user = userEvent.setup()

        mockUpdateApiKey.mockRejectedValue(new Error('Network error'))
        const dialogProps = await openEditDialog()
        const apiKeyInput = screen.getByPlaceholderText(API_KEY_INPUT_PLACEHOLDER_KEY)

        await user.clear(apiKeyInput)
        await user.type(apiKeyInput, 'still-editing')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(dialogProps.closeOnError).toBe(false)
        expect(apiKeyInput).toHaveValue('still-editing')
      })
    })

    describe('WHEN an update is pending', () => {
      it('THEN disables save to prevent a duplicate submission', async () => {
        let resolveUpdate: (value: unknown) => void = () => undefined

        mockUpdateApiKey.mockReturnValue(
          new Promise((resolve) => {
            resolveUpdate = resolve
          }),
        )

        const dialogProps = await openEditDialog()
        const saveButton = screen.getByRole('button', {
          name: 'text_645d071272418a14c1c76a67',
        })
        let submitPromise: Promise<unknown> = Promise.resolve()

        act(() => {
          submitPromise = dialogProps.form.submit()
        })

        await waitFor(() => expect(saveButton).toBeDisabled())
        await waitFor(() => expect(mockUpdateApiKey).toHaveBeenCalledTimes(1))

        resolveUpdate({ data: { updateAdyenPaymentProvider: null } })
        await act(async () => {
          await submitPromise.catch(() => undefined)
        })
      })
    })
  })

  describe('GIVEN the code is already taken by another provider', () => {
    const submitEditionWithTakenCode = async (): Promise<() => Promise<unknown>> => {
      mockGetProviderByCode.mockResolvedValue({
        data: { paymentProvider: { id: 'another-adyen-provider-id' } },
      })

      const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

      act(() => {
        result.current.openAddAdyenDialog({ provider: adyenProvider })
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      return dialogProps.form.submit
    }

    describe('WHEN submitting the dialog', () => {
      it('THEN surfaces the shared duplicate-code message under the code input', async () => {
        const submit = await submitEditionWithTakenCode()

        await act(async () => {
          await expect(submit()).rejects.toThrow()
        })

        expect(await screen.findByText(EXISTING_CODE_ERROR_MESSAGE)).toBeInTheDocument()
      })

      it('THEN does not call the update mutation', async () => {
        const submit = await submitEditionWithTakenCode()

        await act(async () => {
          await expect(submit()).rejects.toThrow()
        })

        expect(mockUpdateApiKey).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the dialog is opened to connect a new provider', () => {
    const renderCreationDialog = async (): Promise<void> => {
      const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

      act(() => {
        result.current.openAddAdyenDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))
    }

    describe('WHEN the organization is a sandbox', () => {
      it('THEN hides the live prefix so only the test environment is offered', async () => {
        mockIsSandbox.mockReturnValue(true)

        await renderCreationDialog()

        expect(document.querySelector(LIVE_PREFIX_INPUT_SELECTOR)).not.toBeInTheDocument()
      })
    })

    describe('WHEN the organization is a production one', () => {
      it('THEN shows the live prefix', async () => {
        await renderCreationDialog()

        expect(document.querySelector(LIVE_PREFIX_INPUT_SELECTOR)).toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a sandbox provider without a live prefix', () => {
    describe('WHEN opening it for edition', () => {
      it('THEN hides the live prefix the backend would refuse', async () => {
        mockIsSandbox.mockReturnValue(true)

        await openEditDialog({ ...adyenProvider, livePrefix: null })

        expect(document.querySelector(LIVE_PREFIX_INPUT_SELECTOR)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a sandbox provider that already holds a live prefix', () => {
    describe('WHEN opening it for edition', () => {
      it('THEN still shows the live prefix', async () => {
        mockIsSandbox.mockReturnValue(true)

        const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

        act(() => {
          result.current.openAddAdyenDialog({ provider: adyenProvider })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        expect(document.querySelector(LIVE_PREFIX_INPUT_SELECTOR)).toBeInTheDocument()
      })
    })

    describe('WHEN saving it and the sandbox refuses the live prefix', () => {
      it('THEN shows the test-environment message under the live prefix', async () => {
        mockIsSandbox.mockReturnValue(true)
        mockGetProviderByCode.mockResolvedValue({
          data: { paymentProvider: { id: adyenProvider.id } },
        })
        mockUpdateApiKey.mockResolvedValue({
          data: null,
          errors: [
            {
              message: 'Unprocessable Entity',
              extensions: {
                code: 'unprocessable_entity',
                details: { livePrefix: ['sandbox_requires_test_credentials'] },
              },
            },
          ],
        })

        const { result } = renderHook(() => useAddAdyenDialog(), { wrapper })

        act(() => {
          result.current.openAddAdyenDialog({ provider: adyenProvider })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(await screen.findByText(SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE)).toBeInTheDocument()
      })
    })
  })
})
