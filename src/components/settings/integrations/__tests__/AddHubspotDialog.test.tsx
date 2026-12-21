import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import {
  HubspotForCreateDialogFragment,
  HubspotTargetedObjectsEnum,
  IntegrationTypeEnum,
} from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { useAddHubspotDialog } from '../AddHubspotDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'

const mockDialogOpen = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockDestroyNango = jest.fn()
const mockCreateSession = jest.fn()
const mockNangoAuth = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ auth: mockNangoAuth })),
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
  useCreateHubspotIntegrationMutation: () => [mockCreate],
  useUpdateHubspotIntegrationMutation: () => [mockUpdate],
  useDestroyNangoIntegrationMutation: () => [mockDestroyNango],
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const hubspotProvider: HubspotForCreateDialogFragment = {
  __typename: 'HubspotIntegration',
  id: 'hubspot-integration-id',
  name: 'Test Integration',
  code: 'test_integration',
  defaultTargetedObject: HubspotTargetedObjectsEnum.Companies,
  syncInvoices: true,
  syncSubscriptions: true,
}

const openEditDialog = async (provider: HubspotForCreateDialogFragment = hubspotProvider) => {
  const { result } = renderHook(() => useAddHubspotDialog(), { wrapper })

  act(() => {
    result.current.openAddHubspotDialog({ provider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddHubspotDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  it('does not show the edit warning for a new connection', async () => {
    const { result } = renderHook(() => useAddHubspotDialog(), { wrapper })

    act(() => {
      result.current.openAddHubspotDialog()
    })

    await act(() => render(<>{mockDialogOpen.mock.calls[0][0].children}</>))

    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()
  })

  describe('GIVEN a new connection', () => {
    const submitNewConnection = async () => {
      const { result } = renderHook(() => useAddHubspotDialog(), { wrapper })

      act(() => {
        result.current.openAddHubspotDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))
      await userEvent.type(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f'), 'HubSpot')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })
    }

    beforeEach(() => {
      mockCreateSession.mockResolvedValue({
        data: {
          createNangoConnectSession: { token: 'session-token', providerConfigKey: 'hubspot' },
        },
      })
      mockNangoAuth.mockResolvedValue({ connectionId: 'nango-connection-id' })
      mockCreate.mockResolvedValue({ data: { createHubspotIntegration: null } })
    })

    it('THEN authorizes Hubspot and creates it with the connection id of Nango', async () => {
      await submitNewConnection()

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { input: { integrationType: IntegrationTypeEnum.Hubspot } },
        }),
      )
      expect(mockNangoAuth).toHaveBeenCalledWith('hubspot', undefined)
      expect(mockCreate).toHaveBeenCalledWith({
        variables: {
          input: {
            name: 'HubSpot',
            code: 'hubspot',
            defaultTargetedObject: HubspotTargetedObjectsEnum.Companies,
            syncInvoices: false,
            syncSubscriptions: false,
            connectionId: 'nango-connection-id',
          },
        },
      })
      expect(screen.queryByTestId('alert-type-danger')).not.toBeInTheDocument()
    })

    it('THEN shows the global error and creates nothing without a session', async () => {
      mockCreateSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] })
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toBeInTheDocument()
      expect(mockCreate).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN an existing connection', () => {
    it('THEN shows saved values including off toggles, the warning, and save action', async () => {
      const provider = {
        ...hubspotProvider,
        defaultTargetedObject: HubspotTargetedObjectsEnum.Contacts,
        syncInvoices: false,
        syncSubscriptions: false,
      }

      await openEditDialog(provider)

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')).toHaveValue(
        provider.name,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')).toHaveValue(
        provider.code,
      )
      expect(screen.getByRole('combobox')).toHaveValue('text_1727190044775keiwznwv16s')

      const checkboxes = screen.getAllByRole('checkbox')

      expect(checkboxes.slice(0, 2)).toEqual([
        expect.objectContaining({ checked: true, disabled: true }),
        expect.objectContaining({ checked: true, disabled: true }),
      ])
      expect(checkboxes.slice(2)).toEqual([
        expect.objectContaining({ checked: false, disabled: false }),
        expect.objectContaining({ checked: false, disabled: false }),
      ])
      expect(screen.getByRole('button', { name: 'text_65845f35d7d69c3ab4793dac' })).toBeEnabled()
    })

    it.each([false, true])(
      'THEN persists editable toggles from %s to the opposite value',
      async (initial) => {
        const provider = {
          ...hubspotProvider,
          syncInvoices: initial,
          syncSubscriptions: initial,
        }
        const dialogProps = await openEditDialog(provider)
        const enabledCheckboxes = screen
          .getAllByRole('checkbox')
          .filter((checkbox) => !checkbox.hasAttribute('disabled'))

        await userEvent.click(enabledCheckboxes[0])
        await userEvent.click(enabledCheckboxes[1])

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: {
              id: provider.id,
              name: provider.name,
              code: provider.code,
              defaultTargetedObject: provider.defaultTargetedObject,
              syncInvoices: !initial,
              syncSubscriptions: !initial,
            },
          },
        })
      },
    )

    it('THEN dismissing it sends no mutation', async () => {
      mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })

      const { result } = renderHook(() => useAddHubspotDialog(), { wrapper })

      act(() => {
        result.current.openAddHubspotDialog({ provider: hubspotProvider })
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

      resolveUpdate({ data: { updateHubspotIntegration: null } })
      await act(async () => {
        await submitPromise.catch(() => undefined)
      })
    })
  })

  describeDuplicateRejectionRouting('update', async (detailsKey) => {
    mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))

    const { result } = renderHook(() => useAddHubspotDialog(), { wrapper })

    act(() => {
      result.current.openAddHubspotDialog({ provider: hubspotProvider })
    })

    const dialogProps = mockDialogOpen.mock.calls[0][0]

    await act(() => render(<>{dialogProps.children}</>))

    return dialogProps.form.submit
  })
})
