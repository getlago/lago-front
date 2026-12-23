import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { IntegrationTypeEnum, NetsuiteForCreateDialogDialogFragment } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { useAddNetsuiteDialog } from '../AddNetsuiteDialog'
import { EDIT_CONNECTION_WARNING_KEY } from '../EditConnectionWarning'
import { INTEGRATION_CONNECTION_REQUIRED_ERROR } from '../integrationConnectionSubmitErrors'

const mockNangoAuth = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation(() => ({ auth: mockNangoAuth })),
}))

const mockDialogOpen = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockDestroyNango = jest.fn()
const mockCreateSession = jest.fn()

jest.mock('~/components/dialogs/FormDialogOpeningDialog', () => ({
  useFormDialogOpeningDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

// The dialog reaches NetsuiteIntegrationDetails for its tab enum, which pulls in
// the NiceModal drawer stack (import.meta, unparseable by jest).
jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

// Identity translate so the surfaced error renders as its message key and can be
// asserted through the exported constant (never a raw translation literal).
jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreateNetsuiteIntegrationMutation: () => [mockCreate],
  useUpdateNetsuiteIntegrationMutation: () => [mockUpdate],
  useDestroyNangoIntegrationMutation: () => [mockDestroyNango],
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const netsuiteProvider: NetsuiteForCreateDialogDialogFragment = {
  __typename: 'NetsuiteIntegration',
  id: 'netsuite-integration-id',
  name: 'Test Integration',
  code: 'test_integration',
  accountId: 'account-id',
  clientId: 'client-id',
  clientSecret: 'client-secret',
  tokenId: 'token-id',
  tokenSecret: 'token-secret',
  scriptEndpointUrl: 'https://example.com/script',
  syncCreditNotes: true,
  syncInvoices: true,
  syncPayments: true,
}

const getInput = (name: string): HTMLInputElement =>
  document.querySelector(`input[name="${name}"]`) as HTMLInputElement

const openEditDialog = async (
  provider: NetsuiteForCreateDialogDialogFragment = netsuiteProvider,
) => {
  const { result } = renderHook(() => useAddNetsuiteDialog(), { wrapper })

  act(() => {
    result.current.openAddNetsuiteDialog({ provider })
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))
  render(<>{dialogProps.mainAction}</>)

  return dialogProps
}

describe('useAddNetsuiteDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
  })

  it('does not show the edit warning for a new connection', async () => {
    const { result } = renderHook(() => useAddNetsuiteDialog(), { wrapper })

    act(() => {
      result.current.openAddNetsuiteDialog()
    })

    await act(() => render(<>{mockDialogOpen.mock.calls[0][0].children}</>))

    expect(screen.queryByTestId('alert-type-warning')).not.toBeInTheDocument()
  })

  describe('GIVEN a new connection', () => {
    const submitNewConnection = async () => {
      const { result } = renderHook(() => useAddNetsuiteDialog(), { wrapper })

      act(() => {
        result.current.openAddNetsuiteDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))
      await userEvent.type(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f'), 'NetSuite')
      await userEvent.type(getInput('accountId'), 'account-id')
      await userEvent.type(getInput('clientId'), 'client-id')
      await userEvent.type(getInput('clientSecret'), 'client-secret')
      await userEvent.type(getInput('tokenId'), 'token-id')
      await userEvent.type(getInput('tokenSecret'), 'token-secret')
      await userEvent.type(getInput('scriptEndpointUrl'), 'https://example.com/script')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })
    }

    beforeEach(() => {
      mockCreateSession.mockResolvedValue({
        data: {
          createNangoConnectSession: { token: 'session-token', providerConfigKey: 'netsuite-tba' },
        },
      })
      mockNangoAuth.mockResolvedValue({ connectionId: 'nango-connection-id' })
      mockCreate.mockResolvedValue({ data: { createNetsuiteIntegration: null } })
    })

    it('THEN authorizes Netsuite and creates it with the connection id of Nango', async () => {
      await submitNewConnection()

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { input: { integrationType: IntegrationTypeEnum.Netsuite } },
        }),
      )
      expect(mockNangoAuth).toHaveBeenCalledWith('netsuite-tba', {
        params: { accountId: 'account-id' },
        credentials: {
          token_id: 'token-id',
          token_secret: 'token-secret',
          oauth_client_id_override: 'client-id',
          oauth_client_secret_override: 'client-secret',
        },
      })
      expect(mockCreate).toHaveBeenCalledWith({
        variables: {
          input: expect.objectContaining({
            accountId: 'account-id',
            clientId: 'client-id',
            clientSecret: 'client-secret',
            tokenId: 'token-id',
            tokenSecret: 'token-secret',
            connectionId: 'nango-connection-id',
          }),
        },
        context: { silentErrorCodes: ['unprocessable_entity', 'third_party_error'] },
      })
      expect(screen.queryByTestId('alert-type-danger')).not.toBeInTheDocument()
    })

    it('THEN shows the global error and creates nothing without a session', async () => {
      mockCreateSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] })
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toBeInTheDocument()
      expect(mockCreate).not.toHaveBeenCalled()
    })

    it('THEN a third-party error of the create shows the global error', async () => {
      mockCreate.mockResolvedValue({ errors: [{ extensions: { code: 'third_party_error' } }] })
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
    })
  })

  describe('GIVEN an existing connection', () => {
    it('THEN shows editable saved values, the warning, and only disables customer sync', async () => {
      await openEditDialog()

      expect(screen.getByTestId('alert-type-warning')).toHaveTextContent(
        EDIT_CONNECTION_WARNING_KEY,
      )
      expect(screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')).toHaveValue(
        netsuiteProvider.name,
      )
      expect(screen.getByPlaceholderText('text_661ff6e56ef7e1b7c542b224')).toHaveValue(
        netsuiteProvider.accountId,
      )
      expect(screen.getByPlaceholderText('text_661ff6e56ef7e1b7c542b23b')).toHaveValue(
        netsuiteProvider.clientId,
      )
      expect(screen.getByPlaceholderText('text_661ff6e56ef7e1b7c542b251')).toHaveValue(
        netsuiteProvider.clientSecret,
      )
      expect(screen.getByPlaceholderText('text_6683cd1bb93b060070e9a596')).toHaveValue(
        netsuiteProvider.tokenId,
      )
      expect(screen.getByPlaceholderText('text_6683cd3f33ac8f005b67345c')).toHaveValue(
        netsuiteProvider.tokenSecret,
      )

      const credentialInputs = [
        'text_661ff6e56ef7e1b7c542b224',
        'text_661ff6e56ef7e1b7c542b23b',
        'text_661ff6e56ef7e1b7c542b251',
        'text_6683cd1bb93b060070e9a596',
        'text_6683cd3f33ac8f005b67345c',
      ]

      credentialInputs.forEach((placeholder) => {
        expect(screen.getByPlaceholderText(placeholder)).toBeEnabled()
      })

      expect(screen.getAllByRole('checkbox')).toEqual([
        expect.objectContaining({ checked: true, disabled: true }),
        expect.objectContaining({ checked: true, disabled: false }),
        expect.objectContaining({ checked: true, disabled: false }),
        expect.objectContaining({ checked: true, disabled: false }),
      ])
      expect(screen.getByRole('button', { name: 'text_65845f35d7d69c3ab4793dac' })).toBeEnabled()
    })

    it('THEN editing non-credentials and sync settings omits every unchanged credential', async () => {
      const dialogProps = await openEditDialog()
      const nameInput = screen.getByPlaceholderText('text_6584550dc4cec7adf861504f')
      const enabledCheckboxes = screen
        .getAllByRole('checkbox')
        .filter((checkbox) => !checkbox.hasAttribute('disabled'))

      await userEvent.clear(nameInput)
      await userEvent.type(nameInput, 'Edited NetSuite')
      await userEvent.click(enabledCheckboxes[0])

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith({
        variables: {
          input: {
            id: netsuiteProvider.id,
            name: 'Edited NetSuite',
            code: netsuiteProvider.code,
            scriptEndpointUrl: netsuiteProvider.scriptEndpointUrl,
            syncCreditNotes: false,
            syncInvoices: true,
            syncPayments: true,
          },
        },
        context: {
          silentErrorCodes: ['unprocessable_entity', 'third_party_error'],
        },
      })
      expect(mockNangoAuth).not.toHaveBeenCalled()
    })

    it('THEN sends a changed secret without its unchanged id or other credentials', async () => {
      const dialogProps = await openEditDialog()
      const tokenSecretInput = screen.getByPlaceholderText('text_6683cd3f33ac8f005b67345c')

      await userEvent.clear(tokenSecretInput)
      await userEvent.type(tokenSecretInput, 'rotated-token-secret')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: expect.objectContaining({ tokenSecret: 'rotated-token-secret' }),
          },
        }),
      )
      const input = mockUpdate.mock.calls[0][0].variables.input

      expect(input).not.toHaveProperty('accountId')
      expect(input).not.toHaveProperty('clientId')
      expect(input).not.toHaveProperty('clientSecret')
      expect(input).not.toHaveProperty('tokenId')
      expect(mockNangoAuth).not.toHaveBeenCalled()
    })

    it.each([
      ['text_661ff6e56ef7e1b7c542b23b', 'text_661ff6e56ef7e1b7c542b251'],
      ['text_6683cd1bb93b060070e9a596', 'text_6683cd3f33ac8f005b67345c'],
    ])(
      'THEN changing an id at %s without its secret shows a field error and sends nothing',
      async (idPlaceholder, secretPlaceholder) => {
        const dialogProps = await openEditDialog()
        const idInput = screen.getByPlaceholderText(idPlaceholder)

        await userEvent.clear(idInput)
        await userEvent.type(idInput, 'rotated-id')

        await act(async () => {
          await dialogProps.form.submit().catch(() => undefined)
        })

        expect(screen.getByPlaceholderText(secretPlaceholder)).toHaveAttribute(
          'aria-invalid',
          'true',
        )
        expect(await screen.findByText(INTEGRATION_CONNECTION_REQUIRED_ERROR)).toBeInTheDocument()
        expect(mockUpdate).not.toHaveBeenCalled()
      },
    )

    it('THEN clearing a required secret shows a field error and sends nothing', async () => {
      const dialogProps = await openEditDialog()

      await userEvent.clear(screen.getByPlaceholderText('text_661ff6e56ef7e1b7c542b251'))

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })

      expect(await screen.findByText(INTEGRATION_CONNECTION_REQUIRED_ERROR)).toBeInTheDocument()
      expect(mockUpdate).not.toHaveBeenCalled()
    })

    it('THEN maps a backend required error to its credential field', async () => {
      mockUpdate.mockResolvedValue({
        errors: [
          {
            extensions: {
              code: 'unprocessable_entity',
              details: { tokenSecret: ['value_is_mandatory'] },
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

      const { result } = renderHook(() => useAddNetsuiteDialog(), { wrapper })

      act(() => {
        result.current.openAddNetsuiteDialog({ provider: netsuiteProvider })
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
        name: 'text_65845f35d7d69c3ab4793dac',
      })
      let submitPromise: Promise<unknown> = Promise.resolve()

      act(() => {
        submitPromise = dialogProps.form.submit()
      })

      await waitFor(() => expect(saveButton).toBeDisabled())
      await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1))

      resolveUpdate({ data: { updateNetsuiteIntegration: null } })
      await act(async () => {
        await submitPromise.catch(() => undefined)
      })
    })
  })

  describeDuplicateRejectionRouting('update', async (detailsKey) => {
    mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))

    const { result } = renderHook(() => useAddNetsuiteDialog(), { wrapper })

    act(() => {
      result.current.openAddNetsuiteDialog({ provider: netsuiteProvider })
    })

    const dialogProps = mockDialogOpen.mock.calls[0][0]

    await act(() => render(<>{dialogProps.children}</>))

    return dialogProps.form.submit
  })
})
