import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { AddAnrokIntegrationDialogFragment, IntegrationTypeEnum } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { useAddAnrokDialog } from '../AddAnrokDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'
import { INTEGRATION_CONNECTION_REQUIRED_ERROR } from '../integrationConnectionSubmitErrors'

const mockAddToast = jest.fn()
const mockNangoAuth = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ auth: mockNangoAuth })),
}))

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

jest.mock('~/core/apolloClient/reactiveVars/toastVar', () => ({
  ...jest.requireActual('~/core/apolloClient/reactiveVars/toastVar'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

const mockDialogOpen = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockDestroyNango = jest.fn()
const mockCreateSession = jest.fn()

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
  useCreateAnrokIntegrationMutation: () => [mockCreate],
  useUpdateAnrokIntegrationMutation: () => [mockUpdate],
  useDestroyNangoIntegrationMutation: () => [mockDestroyNango],
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const anrokIntegration: AddAnrokIntegrationDialogFragment = {
  __typename: 'AnrokIntegration',
  id: 'anrok-integration-id',
  name: 'Test Integration',
  code: 'test_integration',
  apiKey: 'api-key',
}

const openEditDialog = async () => {
  const { result } = renderHook(() => useAddAnrokDialog(), { wrapper })

  act(() => {
    result.current.openAddAnrokDialog({ integration: anrokIntegration })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddAnrokDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  it('does not show the edit warning for a new connection', async () => {
    const { result } = renderHook(() => useAddAnrokDialog(), { wrapper })

    act(() => {
      result.current.openAddAnrokDialog()
    })

    await act(() => render(<>{mockDialogOpen.mock.calls[0][0].children}</>))

    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()
  })

  describe('GIVEN a new connection', () => {
    const submitNewConnection = async () => {
      const { result } = renderHook(() => useAddAnrokDialog(), { wrapper })

      act(() => {
        result.current.openAddAnrokDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))
      await userEvent.type(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f'), 'Anrok')
      await userEvent.type(screen.getByPlaceholderText('text_666887f6c4d092aa1e1a847e'), 'api-key')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })
    }

    beforeEach(() => {
      mockCreateSession.mockResolvedValue({
        data: { createNangoConnectSession: { token: 'session-token', providerConfigKey: 'anrok' } },
      })
      mockNangoAuth.mockResolvedValue({ connectionId: 'nango-connection-id' })
      mockCreate.mockResolvedValue({ data: { createAnrokIntegration: null } })
    })

    it('THEN creates it with the connection id of Nango', async () => {
      await submitNewConnection()

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { input: { integrationType: IntegrationTypeEnum.Anrok } },
        }),
      )
      expect(mockNangoAuth).toHaveBeenCalledWith('anrok', { credentials: { apiKey: 'api-key' } })
      expect(mockCreate).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            apiKey: 'api-key',
            connectionId: 'nango-connection-id',
          }),
        },
        context: { silentErrorCodes: ['unprocessable_entity', 'third_party_error'] },
      })
      expect(screen.queryByTestId('alert-type-danger')).not.toBeInTheDocument()
    })

    it('THEN a third-party error of the create shows the global error', async () => {
      mockCreate.mockResolvedValue({ errors: [{ extensions: { code: 'third_party_error' } }] })
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
    })

    it.each([
      [
        'the API gives no session',
        () => mockCreateSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] }),
      ],
      [
        'the Nango authorization fails',
        () => mockNangoAuth.mockRejectedValue(new Error('refused')),
      ],
    ])('THEN shows the global error when %s', async (_, fail) => {
      fail()
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
      expect(mockCreate).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN an existing connection', () => {
    it('THEN shows the saved editable values, warning, and save action', async () => {
      await openEditDialog()

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')).toHaveValue(
        anrokIntegration.name,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf8615053')).toHaveValue(
        anrokIntegration.code,
      )
      expect(screen.getByPlaceholderText('text_666887f6c4d092aa1e1a847e')).toHaveValue(
        anrokIntegration.apiKey,
      )
      expect(screen.getByPlaceholderText('text_666887f6c4d092aa1e1a847e')).toBeEnabled()
      expect(screen.getByRole('button', { name: 'text_664c732c264d7eed1c74fdaa' })).toBeEnabled()
    })

    it('THEN editing a non-secret field omits the unchanged API key', async () => {
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Edited Anrok')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        variables: {
          input: {
            id: anrokIntegration.id,
            name: 'Edited Anrok',
            code: anrokIntegration.code,
          },
        },
        context: {
          silentErrorCodes: ['unprocessable_entity', 'third_party_error'],
        },
      })
      expect(mockNangoAuth).not.toHaveBeenCalled()
    })

    it('THEN sends a changed API key without calling Nango', async () => {
      const dialogProps = await openEditDialog()
      const apiKeyInput = screen.getByPlaceholderText('text_666887f6c4d092aa1e1a847e')

      await userEvent.clear(apiKeyInput)
      await userEvent.type(apiKeyInput, 'rotated-api-key')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: expect.objectContaining({ apiKey: 'rotated-api-key' }),
          },
        }),
      )
      expect(mockNangoAuth).not.toHaveBeenCalled()
    })

    it('THEN clearing the API key shows a field error and sends nothing', async () => {
      const dialogProps = await openEditDialog()

      await userEvent.clear(screen.getByPlaceholderText('text_666887f6c4d092aa1e1a847e'))

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(await screen.findByText(INTEGRATION_CONNECTION_REQUIRED_ERROR)).toBeInTheDocument()
      expect(mockUpdate).not.toHaveBeenCalled()
    })

    it('THEN maps a backend required error to the API key field', async () => {
      mockUpdate.mockResolvedValue({
        errors: [
          {
            extensions: {
              code: 'unprocessable_entity',
              details: { apiKey: ['value_is_mandatory'] },
            },
          },
        ],
      })
      const dialogProps = await openEditDialog()

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(await screen.findByText(INTEGRATION_CONNECTION_REQUIRED_ERROR)).toBeInTheDocument()
    })

    it('THEN a third-party error stays open, preserves values, and shows the global error', async () => {
      mockUpdate.mockResolvedValue({
        errors: [{ extensions: { code: 'third_party_error' } }],
      })
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Still editing')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(dialogProps.closeOnError).toBe(false)
      expect(nameInput).toHaveValue('Still editing')
      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
    })

    it('THEN an unprocessable error matching no field shows the global error', async () => {
      mockUpdate.mockResolvedValue({
        errors: [
          {
            extensions: {
              code: 'unprocessable_entity',
              details: { unknownField: ['invalid_value'] },
            },
          },
        ],
      })
      const dialogProps = await openEditDialog()

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(dialogProps.closeOnError).toBe(false)
      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
    })

    it('THEN a network error stays open, preserves values, and shows the global error', async () => {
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
      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
    })

    it('THEN dismissing it sends no mutation', async () => {
      mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })

      const { result } = renderHook(() => useAddAnrokDialog(), { wrapper })

      act(() => {
        result.current.openAddAnrokDialog({ integration: anrokIntegration })
      })

      await waitFor(() => expect(mockDialogOpen).toHaveBeenCalledTimes(1))
      expect(mockUpdate).not.toHaveBeenCalled()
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
        name: 'text_664c732c264d7eed1c74fdaa',
      })
      let submitPromise: Promise<unknown> = Promise.resolve()

      act(() => {
        submitPromise = dialogProps.form.submit()
      })

      await waitFor(() => expect(saveButton).toBeDisabled())
      await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1))

      resolveUpdate({ data: { updateAnrokIntegration: null } })
      await act(async () => {
        await submitPromise.catch(() => undefined)
      })
    })
  })

  describeDuplicateRejectionRouting(
    'update',
    async (detailsKey) => {
      mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))

      const { result } = renderHook(() => useAddAnrokDialog(), { wrapper })

      act(() => {
        result.current.openAddAnrokDialog({ integration: anrokIntegration })
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      return dialogProps.form.submit
    },
    () =>
      expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
  )
})
