import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { SalesforceForCreateDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { useAddSalesforceDialog } from '../AddSalesforceDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'

const mockDialogOpen = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockDestroyNango = jest.fn()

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
  useCreateSalesforceIntegrationMutation: () => [mockCreate],
  useUpdateSalesforceIntegrationMutation: () => [mockUpdate],
  useDestroyNangoIntegrationMutation: () => [mockDestroyNango],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const salesforceProvider: SalesforceForCreateDialogFragment = {
  __typename: 'SalesforceIntegration',
  id: 'salesforce-integration-id',
  name: 'Test Integration',
  code: 'test_integration',
  instanceId: 'instance-id',
}

const openEditDialog = async () => {
  const { result } = renderHook(() => useAddSalesforceDialog(), { wrapper })

  act(() => {
    result.current.openAddSalesforceDialog({ provider: salesforceProvider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddSalesforceDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  it('does not show the edit warning for a new connection', async () => {
    const { result } = renderHook(() => useAddSalesforceDialog(), { wrapper })

    act(() => {
      result.current.openAddSalesforceDialog()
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
        salesforceProvider.name,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')).toHaveValue(
        salesforceProvider.code,
      )
      expect(screen.getByPlaceholderText('text_1731510123491bap94avpqyz')).toHaveValue(
        salesforceProvider.instanceId,
      )
      expect(screen.getByRole('button', { name: 'text_65845f35d7d69c3ab4793dac' })).toBeEnabled()
    })

    it('THEN saves edited name, code, and instance id', async () => {
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')
      const codeInput = screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')
      const instanceIdInput = screen.getByPlaceholderText('text_1731510123491bap94avpqyz')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Edited Salesforce')
      await userEvent.clear(codeInput)
      await userEvent.type(codeInput, 'edited_salesforce')
      await userEvent.clear(instanceIdInput)
      await userEvent.type(instanceIdInput, 'edited-instance')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        variables: {
          input: {
            id: salesforceProvider.id,
            name: 'Edited Salesforce',
            code: 'edited_salesforce',
            instanceId: 'edited-instance',
          },
        },
      })
    })

    it('THEN dismissing it sends no mutation', async () => {
      mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })

      const { result } = renderHook(() => useAddSalesforceDialog(), { wrapper })

      act(() => {
        result.current.openAddSalesforceDialog({ provider: salesforceProvider })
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

      resolveUpdate({ data: { updateSalesforceIntegration: null } })
      await act(async () => {
        await submitPromise.catch(() => undefined)
      })
    })
  })

  describeDuplicateRejectionRouting('update', async (detailsKey) => {
    mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))

    const { result } = renderHook(() => useAddSalesforceDialog(), { wrapper })

    act(() => {
      result.current.openAddSalesforceDialog({ provider: salesforceProvider })
    })

    const dialogProps = mockDialogOpen.mock.calls[0][0]

    await act(() => render(<>{dialogProps.children}</>))

    return dialogProps.form.submit
  })
})
