import { act, cleanup, renderHook, screen } from '@testing-library/react'
import { ReactNode } from 'react'

import { SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import { AddAdyenProviderDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { useAddAdyenDialog } from '../AddAdyenDialog'

const mockDialogOpen = jest.fn()
const mockAddApiKey = jest.fn()
const mockUpdateApiKey = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockDeleteAdyen = jest.fn()
const mockIsSandbox = jest.fn()

const LIVE_PREFIX_INPUT_SELECTOR = 'input[name="livePrefix"]'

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

describe('useAddAdyenDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockIsSandbox.mockReturnValue(false)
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
