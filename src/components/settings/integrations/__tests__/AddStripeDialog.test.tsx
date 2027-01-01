import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { CentralizedDialogProps } from '~/components/dialogs/CentralizedDialog'
import {
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_STRIPE_TEST_KEYS_MESSAGE,
} from '~/components/settings/integrations/sandboxCredentialsError'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import {
  AddStripeApiKeyMutation,
  AddStripeProviderDialogFragment,
  FeatureFlagEnum,
  PremiumIntegrationTypeEnum,
  UpdateStripeApiKeyMutation,
} from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { useAddStripeDialog } from '../AddStripeDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'

const NAME_INPUT_PLACEHOLDER_KEY = 'text_6584550dc4cec7adf861504f'
const SECRET_KEY_INPUT_PLACEHOLDER_KEY = 'text_62b1edddbf5f461ab9712756'
const CONSENT_SWITCH_NAME = 'requireTermsOfServiceConsent'
const INVOICE_IN_STRIPE_SWITCH_NAME = 'invoiceInStripe'
const SELLER_PROFILE_INPUT_SELECTOR = 'input[name="sellerProfile"]'

const mockDialogOpen = jest.fn()
const mockAddApiKey = jest.fn()
const mockUpdateApiKey = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockGetDeleteStripeProps = jest.fn()
const mockHasOrganizationPremiumAddon = jest.fn()
const mockHasFeatureFlag = jest.fn()

const DELETE_DIALOG_PROPS: CentralizedDialogProps = {
  title: 'Delete',
  actionText: 'Delete',
  onAction: jest.fn(),
}

type AddMutationOptions = {
  context?: unknown
  onCompleted?: (data: AddStripeApiKeyMutation) => void
}
type UpdateMutationOptions = {
  context?: unknown
  onCompleted?: (data: UpdateStripeApiKeyMutation) => void
}

let mockAddApiKeyOptions: AddMutationOptions | undefined
let mockUpdateApiKeyOptions: UpdateMutationOptions | undefined

jest.mock('~/components/dialogs/FormDialogOpeningDialog', () => ({
  useFormDialogOpeningDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

jest.mock('~/components/settings/integrations/DeleteStripeIntegrationDialog', () => ({
  useDeleteStripeIntegrationDialog: () => ({
    getDeleteStripeIntegrationDialogProps: mockGetDeleteStripeProps,
    openDeleteStripeIntegrationDialog: jest.fn(),
  }),
}))

jest.mock('~/hooks/useOrganizationInfos', () => ({
  useOrganizationInfos: () => ({
    hasFeatureFlag: mockHasFeatureFlag,
    hasOrganizationPremiumAddon: mockHasOrganizationPremiumAddon,
  }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAddStripeApiKeyMutation: (options?: AddMutationOptions) => {
    mockAddApiKeyOptions = options
    return [mockAddApiKey]
  },
  useUpdateStripeApiKeyMutation: (options?: UpdateMutationOptions) => {
    mockUpdateApiKeyOptions = options
    return [mockUpdateApiKey]
  },
  useGetProviderByCodeForStripeLazyQuery: () => [mockGetProviderByCode],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const stripeProvider: AddStripeProviderDialogFragment = {
  __typename: 'StripeProvider',
  id: 'stripe-provider-id',
  name: 'Test Integration',
  code: 'test_integration',
  secretKey: 'sk_****1234',
  supports3ds: false,
  requireTermsOfServiceConsent: true,
  invoiceInStripe: false,
  sellerProfile: null,
}

const enableStorefront = (isEnabled: boolean): void => {
  mockHasOrganizationPremiumAddon.mockImplementation(
    (addon: PremiumIntegrationTypeEnum) =>
      isEnabled && addon === PremiumIntegrationTypeEnum.AgentStorefront,
  )
}

const enableProductCatalog = (isEnabled: boolean): void => {
  mockHasFeatureFlag.mockImplementation(
    (flag: FeatureFlagEnum) => isEnabled && flag === FeatureFlagEnum.ProductCatalog,
  )
}

const openEditDialog = async () => {
  const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

  act(() => {
    result.current.openAddStripeDialog({ provider: stripeProvider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddStripeDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockGetDeleteStripeProps.mockReturnValue(DELETE_DIALOG_PROPS)
    enableStorefront(false)
    enableProductCatalog(true)
    mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: null } })
    mockAddApiKey.mockImplementation(async () => {
      const data: AddStripeApiKeyMutation = {
        addStripePaymentProvider: {
          __typename: 'StripeProvider',
          id: 'new-stripe-provider-id',
          name: 'Test Integration',
          code: 'test_integration',
          invoiceInStripe: false,
        },
      }

      mockAddApiKeyOptions?.onCompleted?.(data)
      return { data }
    })
    mockUpdateApiKey.mockImplementation(async () => {
      const data: UpdateStripeApiKeyMutation = {
        updateStripePaymentProvider: {
          __typename: 'StripeProvider',
          id: 'stripe-provider-id',
          name: 'Test Integration',
          code: 'test_integration',
          invoiceInStripe: false,
        },
      }

      mockUpdateApiKeyOptions?.onCompleted?.(data)
      return { data }
    })
  })

  describe('GIVEN the dialog is opened in creation mode', () => {
    describe('WHEN rendering the dialog content', () => {
      it('THEN renders the consent collection switch unchecked by default', async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog()
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        expect(screen.getByRole('checkbox', { name: CONSENT_SWITCH_NAME })).not.toBeChecked()
      })
    })

    describe('WHEN submitting with the consent collection switch enabled', () => {
      it('THEN calls the add mutation with requireTermsOfServiceConsent true', async () => {
        const user = userEvent.setup()
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog()
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        await user.type(screen.getByPlaceholderText(NAME_INPUT_PLACEHOLDER_KEY), 'My Stripe')
        await user.type(
          screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY),
          'sk_test_123',
        )
        await user.click(screen.getByRole('checkbox', { name: CONSENT_SWITCH_NAME }))

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockAddApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              name: 'My Stripe',
              code: 'my_stripe',
              secretKey: 'sk_test_123',
              supports3ds: false,
              requireTermsOfServiceConsent: true,
              invoiceInStripe: false,
            },
          },
        })
      })
    })
  })

  describe('GIVEN the dialog is opened in creation mode with invoice in Stripe', () => {
    it('THEN renders the switch unchecked and sends invoiceInStripe true once turned on', async () => {
      const user = userEvent.setup()
      const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

      act(() => {
        result.current.openAddStripeDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      const invoiceInStripeSwitch = screen.getByRole('checkbox', {
        name: INVOICE_IN_STRIPE_SWITCH_NAME,
      })

      expect(invoiceInStripeSwitch).not.toBeChecked()

      await user.type(screen.getByPlaceholderText(NAME_INPUT_PLACEHOLDER_KEY), 'My Stripe')
      await user.type(screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY), 'sk_test_123')
      await user.click(invoiceInStripeSwitch)

      await act(async () => {
        await dialogProps.form.submit()
      })

      expect(mockAddApiKey).toHaveBeenCalledWith({
        variables: { input: expect.objectContaining({ invoiceInStripe: true }) },
      })
    })
  })

  describe('GIVEN the organization has no product catalog', () => {
    beforeEach(() => {
      enableProductCatalog(false)
    })

    it('WHEN creating a connection THEN hides the switch and sends invoiceInStripe false', async () => {
      const user = userEvent.setup()
      const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

      act(() => {
        result.current.openAddStripeDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      expect(
        screen.queryByRole('checkbox', { name: INVOICE_IN_STRIPE_SWITCH_NAME }),
      ).not.toBeInTheDocument()
      expect(screen.getByRole('checkbox', { name: CONSENT_SWITCH_NAME })).toBeInTheDocument()

      await user.type(screen.getByPlaceholderText(NAME_INPUT_PLACEHOLDER_KEY), 'My Stripe')
      await user.type(screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY), 'sk_test_123')

      await act(async () => {
        await dialogProps.form.submit()
      })

      expect(mockAddApiKey).toHaveBeenCalledWith({
        variables: { input: expect.objectContaining({ invoiceInStripe: false }) },
      })
    })

    it('WHEN editing a connection that invoices in Stripe THEN hides the switch and keeps the option on', async () => {
      const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

      act(() => {
        result.current.openAddStripeDialog({
          provider: { ...stripeProvider, invoiceInStripe: true },
        })
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      expect(
        screen.queryByRole('checkbox', { name: INVOICE_IN_STRIPE_SWITCH_NAME }),
      ).not.toBeInTheDocument()

      await act(async () => {
        await dialogProps.form.submit()
      })

      expect(mockUpdateApiKey).toHaveBeenCalledWith({
        variables: { input: expect.objectContaining({ invoiceInStripe: true }) },
      })
    })
  })

  describe('GIVEN the dialog is opened in edition mode', () => {
    it('THEN shows the warning and editable masked secret key', async () => {
      await openEditDialog()

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY)).toHaveValue(
        stripeProvider.secretKey,
      )
      expect(screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY)).toBeEnabled()
    })

    describe('WHEN the provider has consent collection enabled', () => {
      it('THEN renders the consent collection switch checked', async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({ provider: stripeProvider })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        expect(screen.getByRole('checkbox', { name: CONSENT_SWITCH_NAME })).toBeChecked()
      })

      it('THEN calls the update mutation with requireTermsOfServiceConsent true', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()
        const codeInput = screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')

        await user.clear(codeInput)
        await user.type(codeInput, 'edited_code')

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: 'stripe-provider-id',
              name: 'Test Integration',
              code: 'edited_code',
              supports3ds: false,
              requireTermsOfServiceConsent: true,
              invoiceInStripe: false,
            },
          },
        })
      })
    })

    describe('WHEN the provider has no consent collection value', () => {
      it('THEN calls the update mutation with requireTermsOfServiceConsent false', async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({
            provider: { ...stripeProvider, requireTermsOfServiceConsent: null },
          })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: 'stripe-provider-id',
              name: 'Test Integration',
              code: 'test_integration',
              supports3ds: false,
              requireTermsOfServiceConsent: false,
              invoiceInStripe: false,
            },
          },
        })
      })
    })

    describe('WHEN the provider invoices in Stripe', () => {
      const openEditDialogInvoicingInStripe = async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({
            provider: { ...stripeProvider, invoiceInStripe: true },
          })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        return dialogProps
      }

      it('THEN renders the switch checked and sends invoiceInStripe true on update', async () => {
        const dialogProps = await openEditDialogInvoicingInStripe()

        expect(screen.getByRole('checkbox', { name: INVOICE_IN_STRIPE_SWITCH_NAME })).toBeChecked()

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: { input: expect.objectContaining({ invoiceInStripe: true }) },
        })
      })

      it('THEN sends invoiceInStripe false once the switch is turned off', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialogInvoicingInStripe()

        await user.click(screen.getByRole('checkbox', { name: INVOICE_IN_STRIPE_SWITCH_NAME }))

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: { input: expect.objectContaining({ invoiceInStripe: false }) },
        })
      })
    })

    describe('WHEN changing the secret key', () => {
      it('THEN includes only the new secret value with the editable connection fields', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()
        const secretKeyInput = screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY)

        await user.clear(secretKeyInput)
        await user.type(secretKeyInput, 'sk_test_rotated')

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: {
              id: stripeProvider.id,
              name: stripeProvider.name,
              code: stripeProvider.code,
              secretKey: 'sk_test_rotated',
              supports3ds: false,
              requireTermsOfServiceConsent: true,
              invoiceInStripe: false,
            },
          },
        })
      })
    })

    describe('WHEN clearing the required secret key', () => {
      it('THEN shows a validation error and sends no update', async () => {
        const user = userEvent.setup()
        const dialogProps = await openEditDialog()

        await user.clear(screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY))

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(await screen.findByText('text_624ea7c29103fd010732ab7d')).toBeInTheDocument()
        expect(mockUpdateApiKey).not.toHaveBeenCalled()
      })
    })

    describe('WHEN dismissing the dialog', () => {
      it('THEN sends no update', async () => {
        mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({ provider: stripeProvider })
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
        const secretKeyInput = screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY)

        await user.clear(secretKeyInput)
        await user.type(secretKeyInput, 'sk_test_still_editing')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(dialogProps.closeOnError).toBe(false)
        expect(secretKeyInput).toHaveValue('sk_test_still_editing')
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
          name: 'text_62b1edddbf5f461ab9712769',
        })
        let submitPromise: Promise<unknown> = Promise.resolve()

        act(() => {
          submitPromise = dialogProps.form.submit()
        })

        await waitFor(() => expect(saveButton).toBeDisabled())
        await waitFor(() => expect(mockUpdateApiKey).toHaveBeenCalledTimes(1))

        resolveUpdate({ data: { updateStripePaymentProvider: null } })
        await act(async () => {
          await submitPromise.catch(() => undefined)
        })
      })
    })
  })

  describe('GIVEN the code is already taken by another provider', () => {
    const submitEditionWithTakenCode = async (): Promise<() => Promise<unknown>> => {
      mockGetProviderByCode.mockResolvedValue({
        data: { paymentProvider: { id: 'another-stripe-provider-id' } },
      })

      const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

      act(() => {
        result.current.openAddStripeDialog({ provider: stripeProvider })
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

  describe('GIVEN the dialog is opened in edition mode with a delete callback', () => {
    describe('WHEN inspecting the delete footer', () => {
      it('THEN should reuse the Stripe delete dialog props', () => {
        const deleteCallback = jest.fn()
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({ provider: stripeProvider, deleteCallback })
        })

        expect(mockGetDeleteStripeProps).toHaveBeenCalledWith({
          provider: stripeProvider,
          callback: deleteCallback,
        })
        expect(mockDialogOpen.mock.calls[0][0]).toEqual(
          expect.objectContaining({ canOpenDialog: true, otherDialogProps: DELETE_DIALOG_PROPS }),
        )
      })
    })
  })

  describe('GIVEN the organization has no Agentic Storefront', () => {
    describe('WHEN the dialog renders', () => {
      it('THEN should not render the seller profile field', async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({ provider: stripeProvider })
        })

        const { container } = await act(() =>
          render(<>{mockDialogOpen.mock.calls[0][0].children}</>),
        )

        expect(container.querySelector(SELLER_PROFILE_INPUT_SELECTOR)).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN the organization has the Agentic Storefront', () => {
    beforeEach(() => {
      enableStorefront(true)
    })

    describe('WHEN creating a connection with an empty seller profile', () => {
      it('THEN should send the seller profile as typed', async () => {
        const user = userEvent.setup()
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog()
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]
        const { container } = await act(() => render(<>{dialogProps.children}</>))

        expect(container.querySelector(SELLER_PROFILE_INPUT_SELECTOR)).toBeInTheDocument()

        await user.type(screen.getByPlaceholderText(NAME_INPUT_PLACEHOLDER_KEY), 'My Stripe')
        await user.type(
          screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY),
          'sk_test_123',
        )

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockAddApiKey).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ secretKey: 'sk_test_123', sellerProfile: '' }),
          },
        })
      })
    })

    describe('WHEN editing a connection that has a seller profile', () => {
      it('THEN should prefill it and send the edited value', async () => {
        const user = userEvent.setup()
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({
            provider: { ...stripeProvider, sellerProfile: 'prof_1' },
          })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]
        const { container } = await act(() => render(<>{dialogProps.children}</>))
        const input = container.querySelector(SELLER_PROFILE_INPUT_SELECTOR) as HTMLInputElement

        expect(input).toHaveValue('prof_1')

        await user.clear(input)

        await act(async () => {
          await dialogProps.form.submit()
        })

        expect(mockUpdateApiKey).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ id: 'stripe-provider-id', sellerProfile: '' }),
          },
        })
      })
    })
  })

  describe('GIVEN the sandbox refuses a live secret key', () => {
    beforeEach(() => {
      mockAddApiKey.mockResolvedValue({
        data: null,
        errors: [
          {
            message: 'Unprocessable Entity',
            extensions: {
              code: 'unprocessable_entity',
              details: { secretKey: ['sandbox_requires_test_credentials'] },
            },
          },
        ],
      })
    })

    describe('WHEN submitting a live key', () => {
      it('THEN shows the test-keys message under the secret key and keeps the dialog open', async () => {
        const user = userEvent.setup()
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog()
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        await user.type(screen.getByPlaceholderText(NAME_INPUT_PLACEHOLDER_KEY), 'My Stripe')
        await user.type(
          screen.getByPlaceholderText(SECRET_KEY_INPUT_PLACEHOLDER_KEY),
          'sk_live_123',
        )

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(await screen.findByText(SANDBOX_STRIPE_TEST_KEYS_MESSAGE)).toBeInTheDocument()
      })

      it('THEN silences the global error toast for the refusal on add and update', () => {
        renderHook(() => useAddStripeDialog(), { wrapper })

        expect(mockAddApiKeyOptions?.context).toEqual(SANDBOX_CREDENTIALS_ERROR_CONTEXT)
        expect(mockUpdateApiKeyOptions?.context).toEqual(SANDBOX_CREDENTIALS_ERROR_CONTEXT)
      })
    })
  })

  describe('GIVEN a sandbox connection that already holds a live secret key', () => {
    beforeEach(() => {
      mockGetProviderByCode.mockResolvedValue({
        data: { paymentProvider: { id: stripeProvider.id } },
      })
      mockUpdateApiKey.mockResolvedValue({
        data: null,
        errors: [
          {
            message: 'Forbidden',
            extensions: { code: 'payment_provider_unavailable_in_sandbox', status: 403 },
          },
        ],
      })
    })

    describe('WHEN saving it', () => {
      it('THEN shows the test-keys message under the secret key and keeps the dialog open', async () => {
        const { result } = renderHook(() => useAddStripeDialog(), { wrapper })

        act(() => {
          result.current.openAddStripeDialog({ provider: stripeProvider })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(await screen.findByText(SANDBOX_STRIPE_TEST_KEYS_MESSAGE)).toBeInTheDocument()
      })
    })
  })
})
