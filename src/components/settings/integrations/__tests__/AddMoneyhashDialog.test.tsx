import { act, cleanup, renderHook, screen } from '@testing-library/react'
import { ReactNode } from 'react'

import { SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import { addToast } from '~/core/apolloClient'
import { EXISTING_CODE_ERROR_MESSAGE } from '~/core/form/existingCodeError'
import { AddMoneyhashProviderDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { useAddMoneyhashDialog } from '../AddMoneyhashDialog'

const mockDialogOpen = jest.fn()
const mockUpdate = jest.fn()
const mockGetProviderByCode = jest.fn()
const mockAdd = jest.fn()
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
  useUpdateMoneyhashApiKeyMutation: () => [mockUpdate],
  useGetProviderByCodeForMoneyhashLazyQuery: () => [mockGetProviderByCode],
  useAddMoneyhashApiKeyMutation: () => [mockAdd],
  useDeleteMoneyhashIntegrationMutation: () => [mockDelete],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const provider: AddMoneyhashProviderDialogFragment = {
  __typename: 'MoneyhashProvider',
  id: 'moneyhash-provider-id',
  name: 'Test Integration',
  code: 'test_integration',
  apiKey: 'api-key',
  flowId: 'flow-id',
}

describe('useAddMoneyhashDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  describe('GIVEN the code is already taken by another provider', () => {
    const submitEditionWithTakenCode = async (): Promise<() => Promise<unknown>> => {
      mockGetProviderByCode.mockResolvedValue({
        data: { paymentProvider: { id: 'another-provider-id' } },
      })

      const { result } = renderHook(() => useAddMoneyhashDialog(), { wrapper })

      act(() => {
        result.current.openAddMoneyhashDialog({ provider })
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

  describe('GIVEN the organization is a sandbox, which refuses this provider', () => {
    describe('WHEN saving the connection', () => {
      it('THEN explains that Moneyhash is not available in sandboxes', async () => {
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

        const { result } = renderHook(() => useAddMoneyhashDialog(), { wrapper })

        act(() => {
          result.current.openAddMoneyhashDialog({ provider })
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
