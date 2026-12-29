import { ApolloError } from '@apollo/client'
import { act, cleanup, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { SANDBOX_FONOA_TEST_ENVIRONMENT_MESSAGE } from '~/components/settings/integrations/sandboxCredentialsError'
import {
  AddFonoaIntegrationDialogFragment,
  FonoaEnvironmentEnum,
  LagoApiError,
} from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { FONOA_INVALID_API_KEY_ALERT_TEST_ID, useAddFonoaDialog } from '../AddFonoaDialog'

const mockAddToast = jest.fn()
const mockNavigate = jest.fn()
const mockDialogOpen = jest.fn()
const mockCreate = jest.fn()
const mockUpdate = jest.fn()
const mockDestroy = jest.fn()
const mockIsSandbox = jest.fn()
const mockHasPermissions = jest.fn()
const mockCreateOptions = jest.fn()
const mockUpdateOptions = jest.fn()

const NAME_PLACEHOLDER = 'text_6584550dc4cec7adf861504f'
const CODE_PLACEHOLDER = 'text_6584550dc4cec7adf8615053'
const API_KEY_PLACEHOLDER = 'text_645d071272418a14c1c76a83'
const ENVIRONMENT_PLACEHOLDER = 'text_179313239486959hb2v39qfq'
const TEST_LABEL = 'text_1797889460615hapjqhgk82s'
const REQUIRED_ERROR = 'text_624ea7c29103fd010732ab7d'

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

jest.mock('~/core/apolloClient/reactiveVars/toastVar', () => ({
  ...jest.requireActual('~/core/apolloClient/reactiveVars/toastVar'),
  addToast: (...args: unknown[]) => mockAddToast(...args),
}))

jest.mock('~/core/router', () => ({
  ...jest.requireActual('~/core/router'),
  useNavigate: () => mockNavigate,
}))

jest.mock('~/hooks/useSandbox', () => ({
  useSandbox: () => ({ isSandbox: mockIsSandbox(), productionPath: null }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/components/dialogs/FormDialogOpeningDialog', () => ({
  useFormDialogOpeningDialog: () => ({ open: mockDialogOpen, close: jest.fn() }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreateFonoaIntegrationMutation: (options: unknown) => {
    mockCreateOptions(options)
    return [mockCreate]
  },
  useUpdateFonoaIntegrationMutation: (options: unknown) => {
    mockUpdateOptions(options)
    return [mockUpdate]
  },
  useDestroyFonoaIntegrationMutation: () => [mockDestroy],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const fonoaIntegration: AddFonoaIntegrationDialogFragment = {
  __typename: 'FonoaIntegration',
  id: 'fonoa-integration-id',
  name: 'Fonoa',
  code: 'fonoa',
  apiKey: '••••1234',
  environment: FonoaEnvironmentEnum.Test,
  lookupEnabled: true,
}

const unprocessable = (details: Record<string, string[]>) => ({
  errors: [{ extensions: { code: LagoApiError.UnprocessableEntity, details } }],
})

const openDialog = async (
  data?: Parameters<ReturnType<typeof useAddFonoaDialog>['openAddFonoaDialog']>[0],
) => {
  const { result } = renderHook(() => useAddFonoaDialog(), { wrapper })

  act(() => {
    result.current.openAddFonoaDialog(data)
  })

  const dialogProps = mockDialogOpen.mock.calls[0][0]

  await act(() => render(<>{dialogProps.children}</>))

  return dialogProps
}

const submit = async (dialogProps: { form: { submit: () => Promise<unknown> } }) => {
  await act(async () => {
    await dialogProps.form.submit().catch(() => undefined)
  })
}

const selectEnvironment = async (environment: FonoaEnvironmentEnum) => {
  await userEvent.click(screen.getByPlaceholderText(ENVIRONMENT_PLACEHOLDER))
  await userEvent.click(screen.getByTestId(environment))
}

const fillNewConnection = async () => {
  await userEvent.type(screen.getByPlaceholderText(NAME_PLACEHOLDER), 'Fonoa')
  await userEvent.type(screen.getByPlaceholderText(API_KEY_PLACEHOLDER), 'new-key')
  await selectEnvironment(FonoaEnvironmentEnum.Production)
}

describe('useAddFonoaDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockIsSandbox.mockReturnValue(false)
    mockHasPermissions.mockReturnValue(true)
    mockCreate.mockResolvedValue({ data: { createFonoaIntegration: null } })
    mockUpdate.mockResolvedValue({ data: { updateFonoaIntegration: null } })
  })

  describe('GIVEN a new connection', () => {
    describe('WHEN submitting the filled form', () => {
      it('THEN should create the integration with every field', async () => {
        const dialogProps = await openDialog()

        await fillNewConnection()
        await submit(dialogProps)

        expect(mockCreate).toHaveBeenCalledWith({
          variables: {
            input: {
              apiKey: 'new-key',
              code: 'fonoa',
              environment: FonoaEnvironmentEnum.Production,
              lookupEnabled: false,
              name: 'Fonoa',
            },
          },
        })
      })
    })

    describe('WHEN the network fails', () => {
      it('THEN should keep the dialog open and toast the error', async () => {
        const networkError = new ApolloError({ networkError: new Error('offline') })

        mockCreate.mockRejectedValue(networkError)
        const dialogProps = await openDialog()

        await fillNewConnection()

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toBe(networkError)
        })
        expect(dialogProps.closeOnError).toBe(false)

        dialogProps.onError(networkError)

        expect(mockAddToast).toHaveBeenCalledWith(
          expect.objectContaining({
            severity: 'danger',
            translateKey: 'text_622f7a3dc32ce100c46a5154',
          }),
        )
        expect(mockNavigate).not.toHaveBeenCalled()
      })
    })

    describe('WHEN submitting an empty form', () => {
      it('THEN should show required errors and send nothing', async () => {
        const dialogProps = await openDialog()

        await submit(dialogProps)

        expect((await screen.findAllByText(REQUIRED_ERROR)).length).toBeGreaterThan(0)
        expect(mockCreate).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the organization is a sandbox', () => {
      it('THEN should preset the test environment and disable production', async () => {
        mockIsSandbox.mockReturnValue(true)
        await openDialog()

        await userEvent.click(screen.getByPlaceholderText(ENVIRONMENT_PLACEHOLDER))

        expect(screen.getByText('text_1797889460615peklxsldnr9')).toBeInTheDocument()
        expect(screen.getByTestId(FonoaEnvironmentEnum.Production)).toHaveAttribute(
          'aria-disabled',
          'true',
        )
        expect(screen.getByPlaceholderText(ENVIRONMENT_PLACEHOLDER)).toHaveValue(TEST_LABEL)
      })

      it('THEN should show the sandbox refusal under the environment field', async () => {
        mockIsSandbox.mockReturnValue(true)
        mockCreate.mockResolvedValue(
          unprocessable({ environment: [LagoApiError.SandboxRequiresTestCredentials] }),
        )
        const dialogProps = await openDialog()

        await userEvent.type(screen.getByPlaceholderText(NAME_PLACEHOLDER), 'Fonoa')
        await userEvent.type(screen.getByPlaceholderText(API_KEY_PLACEHOLDER), 'new-key')
        await submit(dialogProps)

        expect(mockCreate).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({ environment: FonoaEnvironmentEnum.Test }),
          },
        })
        expect(await screen.findByText(SANDBOX_FONOA_TEST_ENVIRONMENT_MESSAGE)).toBeInTheDocument()
        expect(mockAddToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the creation succeeds', () => {
      it('THEN should open the settings tab of the new integration and toast', async () => {
        await openDialog()

        const options = mockCreateOptions.mock.calls[0][0]

        expect(options.context).toEqual({
          silentErrorCodes: [
            LagoApiError.FonoaTaxCodesNotConfigured,
            LagoApiError.TooManyProviderRequests,
          ],
          silentErrorDetails: [
            LagoApiError.InvalidApiKey,
            LagoApiError.ValueAlreadyExist,
            LagoApiError.SandboxRequiresTestCredentials,
          ],
        })

        act(() => {
          options.onCompleted({ createFonoaIntegration: { id: 'new-id' } })
        })

        expect(mockNavigate).toHaveBeenCalledWith(expect.stringContaining('/fonoa/new-id/settings'))
        expect(mockAddToast).toHaveBeenCalledWith(
          expect.objectContaining({
            message: 'text_17978894606155ni2bvweicw',
            severity: 'success',
          }),
        )
      })
    })
  })

  describe('GIVEN an existing connection', () => {
    it('THEN should show the saved values', async () => {
      await openDialog({ integration: fonoaIntegration })

      expect(screen.getByPlaceholderText(NAME_PLACEHOLDER)).toHaveValue(fonoaIntegration.name)
      expect(screen.getByPlaceholderText(CODE_PLACEHOLDER)).toHaveValue(fonoaIntegration.code)
      expect(screen.getByPlaceholderText(API_KEY_PLACEHOLDER)).toHaveValue(fonoaIntegration.apiKey)
    })

    describe('WHEN saving without a new key', () => {
      it('THEN should omit the obfuscated API key', async () => {
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await submit(dialogProps)

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: {
              id: fonoaIntegration.id,
              code: fonoaIntegration.code,
              environment: FonoaEnvironmentEnum.Test,
              lookupEnabled: true,
              name: fonoaIntegration.name,
            },
          },
        })
      })
    })

    describe('WHEN changing the environment', () => {
      it('THEN should clear the API key and require a new one', async () => {
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await selectEnvironment(FonoaEnvironmentEnum.Production)

        expect(screen.getByPlaceholderText(API_KEY_PLACEHOLDER)).toHaveValue('')

        await submit(dialogProps)

        expect(await screen.findByText(REQUIRED_ERROR)).toBeInTheDocument()
        expect(mockUpdate).not.toHaveBeenCalled()
      })

      it('THEN should keep a key the user typed before switching', async () => {
        await openDialog({ integration: fonoaIntegration })

        const apiKeyInput = screen.getByPlaceholderText(API_KEY_PLACEHOLDER)

        await userEvent.clear(apiKeyInput)
        await userEvent.type(apiKeyInput, 'live-key')
        await selectEnvironment(FonoaEnvironmentEnum.Production)

        expect(apiKeyInput).toHaveValue('live-key')
      })

      it('THEN should put the saved key back when the saved environment is selected again', async () => {
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await selectEnvironment(FonoaEnvironmentEnum.Production)
        await selectEnvironment(FonoaEnvironmentEnum.Test)

        expect(screen.getByPlaceholderText(API_KEY_PLACEHOLDER)).toHaveValue(
          fonoaIntegration.apiKey,
        )

        await submit(dialogProps)

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: expect.not.objectContaining({ apiKey: expect.anything() }),
          },
        })
      })

      it('THEN should keep a key the user typed when the saved environment is selected again', async () => {
        await openDialog({ integration: fonoaIntegration })

        const apiKeyInput = screen.getByPlaceholderText(API_KEY_PLACEHOLDER)

        await selectEnvironment(FonoaEnvironmentEnum.Production)
        await userEvent.type(apiKeyInput, 'other-test-key')
        await selectEnvironment(FonoaEnvironmentEnum.Test)

        expect(apiKeyInput).toHaveValue('other-test-key')
      })

      it('THEN should send the new key with the new environment', async () => {
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await selectEnvironment(FonoaEnvironmentEnum.Production)
        await userEvent.type(screen.getByPlaceholderText(API_KEY_PLACEHOLDER), 'live-key')
        await submit(dialogProps)

        expect(mockUpdate).toHaveBeenCalledWith({
          variables: {
            input: expect.objectContaining({
              apiKey: 'live-key',
              environment: FonoaEnvironmentEnum.Production,
            }),
          },
        })
      })
    })

    describe('WHEN Fonoa refuses the API key', () => {
      it('THEN should show the invalid key banner', async () => {
        mockUpdate.mockResolvedValue(unprocessable({ apiKey: [LagoApiError.InvalidApiKey] }))
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        expect(screen.queryByTestId(FONOA_INVALID_API_KEY_ALERT_TEST_ID)).not.toBeInTheDocument()

        await submit(dialogProps)

        expect(await screen.findByTestId(FONOA_INVALID_API_KEY_ALERT_TEST_ID)).toBeInTheDocument()
        expect(mockAddToast).not.toHaveBeenCalled()
      })
    })

    describe.each([
      [
        'the tax codes are not configured',
        { errors: [{ extensions: { code: LagoApiError.FonoaTaxCodesNotConfigured } }] },
        'text_1797889460615mtvephexzzp',
      ],
      [
        'Fonoa throttles the request',
        { errors: [{ extensions: { code: LagoApiError.TooManyProviderRequests } }] },
        'text_1797889460615576415rksgm',
      ],
    ])('WHEN %s', (_, response, translateKey) => {
      it('THEN should toast the matching error', async () => {
        mockUpdate.mockResolvedValue(response)
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(dialogProps.closeOnError).toBe(false)
        expect(mockAddToast).toHaveBeenCalledWith({ severity: 'danger', translateKey })
      })
    })

    describe('WHEN an unhandled validation error comes back', () => {
      it('THEN should keep the dialog open and leave the toast to the error link', async () => {
        mockUpdate.mockResolvedValue(unprocessable({ unknownField: [LagoApiError.ValueIsInvalid] }))
        const dialogProps = await openDialog({ integration: fonoaIntegration })

        await act(async () => {
          await expect(dialogProps.form.submit()).rejects.toThrow()
        })

        expect(dialogProps.closeOnError).toBe(false)
        expect(mockAddToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the update succeeds', () => {
      it('THEN should toast the success', async () => {
        await openDialog({ integration: fonoaIntegration })

        act(() => {
          mockUpdateOptions.mock.calls[0][0].onCompleted({
            updateFonoaIntegration: { id: fonoaIntegration.id },
          })
        })

        expect(mockAddToast).toHaveBeenCalledWith(
          expect.objectContaining({
            message: 'text_1797889460615vqjxzfpawnc',
            severity: 'success',
          }),
        )
      })
    })

    describe('WHEN dismissing it', () => {
      it('THEN should send no mutation', async () => {
        mockDialogOpen.mockResolvedValueOnce({ reason: 'close' })
        const { result } = renderHook(() => useAddFonoaDialog(), { wrapper })

        act(() => {
          result.current.openAddFonoaDialog({ integration: fonoaIntegration })
        })

        await waitFor(() => expect(mockDialogOpen).toHaveBeenCalledTimes(1))
        expect(mockUpdate).not.toHaveBeenCalled()
      })
    })

    describe('WHEN deleting it from the dialog', () => {
      it('THEN should destroy the integration and run the callback', async () => {
        const callback = jest.fn()

        mockDestroy.mockResolvedValue({ data: { destroyIntegration: { id: fonoaIntegration.id } } })
        const dialogProps = await openDialog({
          integration: fonoaIntegration,
          deleteDialogCallback: callback,
        })

        expect(dialogProps.canOpenDialog).toBe(true)

        await act(async () => {
          await dialogProps.otherDialogProps.onAction()
        })

        expect(mockDestroy).toHaveBeenCalledWith(
          expect.objectContaining({ variables: { input: { id: fonoaIntegration.id } } }),
        )
        expect(callback).toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN a user who cannot delete integrations', () => {
    it('THEN should hide the Delete button of the edit dialog', async () => {
      mockHasPermissions.mockImplementation(
        (permissions: string[]) => !permissions.includes('organizationIntegrationsDelete'),
      )

      const dialogProps = await openDialog({
        integration: fonoaIntegration,
        deleteDialogCallback: jest.fn(),
      })

      expect(dialogProps.canOpenDialog).toBe(false)
    })
  })

  describeDuplicateRejectionRouting('update', async (detailsKey) => {
    mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))
    const dialogProps = await openDialog({ integration: fonoaIntegration })

    return dialogProps.form.submit
  })
})
