import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import { addToast } from '~/core/apolloClient'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import { AddGocardlessProviderDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { useAddGocardlessDialog } from '../AddGocardlessDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'

const mockDialogOpen = jest.fn()
const mockUpdate = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockDelete = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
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
  useUpdateGocardlessApiKeyMutation: () => [mockUpdate],
  useGetProviderByCodeForGocardlessLazyQuery: () => [mockGetProviderByCode],
  useDeleteGocardlessMutation: () => [mockDelete],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const provider: AddGocardlessProviderDialogFragment = {
  __typename: 'GocardlessProvider',
  id: 'gocardless-provider-id',
  name: 'Test Integration',
  code: 'test_integration',
}

const openEditDialog = async () => {
  const { result } = renderHook(() => useAddGocardlessDialog(), { wrapper })

  act(() => {
    result.current.openAddGocardlessDialog({ provider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddGocardlessDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: { id: provider.id } } })
  })

  it('does not show the edit warning for a new connection', async () => {
    const { result } = renderHook(() => useAddGocardlessDialog(), { wrapper })

    act(() => {
      result.current.openAddGocardlessDialog()
    })

    await act(() => render(<>{mockDialogOpen.mock.calls[0][0].children}</>))

    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()
  })

  describe('GIVEN an existing connection', () => {
    it('THEN shows the saved editable values, warning, and save action', async () => {
      await openEditDialog()

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')).toHaveValue(
        provider.name,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')).toHaveValue(
        provider.code,
      )
      expect(screen.getByRole('button', { name: 'text_65845f35d7d69c3ab4793dac' })).toBeEnabled()
    })

    it('THEN saves edited name and code', async () => {
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')
      const codeInput = screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Edited GoCardless')
      await userEvent.clear(codeInput)
      await userEvent.type(codeInput, 'edited_gocardless')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        variables: {
          input: {
            id: provider.id,
            name: 'Edited GoCardless',
            code: 'edited_gocardless',
          },
        },
      })
    })

    it('THEN dismissing it sends no mutation', async () => {
      mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })

      const { result } = renderHook(() => useAddGocardlessDialog(), { wrapper })

      act(() => {
        result.current.openAddGocardlessDialog({ provider })
      })

      await waitFor(() => expect(mockDialogOpen).toHaveBeenCalledTimes(1))
      expect(mockUpdate).not.toHaveBeenCalled()
    })

    it('THEN a failed save keeps the entered values in the open dialog', async () => {
      mockUpdate.mockRejectedValue(new Error('Network error'))
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Still editing')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(dialogProps.closeOnError).toBe(false)
      expect(nameInput).toHaveValue('Still editing')
    })

    it('THEN disables save while an update is pending', async () => {
      let resolveUpdate: (value: unknown) => void = () => undefined

      mockUpdate.mockReturnValue(
        new Promise((resolve) => {
          resolveUpdate = resolve
        }),
      )

      const dialogProps = await openEditDialog()
      const saveButton = screen.getByRole('button', {
        name: 'text_65845f35d7d69c3ab4793dac',
      })
      let submitPromise: Promise<unknown> = Promise.resolve()

      act(() => {
        submitPromise = dialogProps.form.submit()
      })

      await waitFor(() => expect(saveButton).toBeDisabled())
      await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1))

      resolveUpdate({ data: { updateGocardlessPaymentProvider: null } })
      await act(async () => {
        await submitPromise.catch(() => undefined)
      })
    })
  })

  describe('GIVEN the code is already taken by another provider', () => {
    const submitEditionWithTakenCode = async (): Promise<() => Promise<unknown>> => {
      mockGetProviderByCode.mockResolvedValue({
        data: { paymentProvider: { id: 'another-provider-id' } },
      })

      const { result } = renderHook(() => useAddGocardlessDialog(), { wrapper })

      act(() => {
        result.current.openAddGocardlessDialog({ provider })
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

        expect(mockUpdate).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a sandbox, which refuses GoCardless', () => {
    describe('WHEN saving it', () => {
      it('THEN explains that GoCardless is not available in sandboxes', async () => {
        mockGetProviderByCode.mockResolvedValue({ data: { paymentProvider: { id: provider.id } } })
        mockUpdate.mockResolvedValue({
          data: null,
          errors: [
            {
              message: 'Forbidden',
              extensions: { code: 'payment_provider_unavailable_in_sandbox', status: 403 },
            },
          ],
        })

        const { result } = renderHook(() => useAddGocardlessDialog(), { wrapper })

        act(() => {
          result.current.openAddGocardlessDialog({ provider })
        })

        const dialogProps = mockDialogOpen.mock.calls[0][0]

        await act(() => render(<>{dialogProps.children}</>))

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        })
      })
    })
  })
})
