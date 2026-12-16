import { act, cleanup, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { AddAvalaraIntegrationDialogFragment, IntegrationTypeEnum } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { describeDuplicateRejectionRouting, rejectedUnder } from './duplicateRejectionHelpers'

import { useAddAvalaraDialog } from '../AddAvalaraDialog'

const mockAddToast = jest.fn()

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
const mockNangoAuth = jest.fn()
const mockCreateSession = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: class {
    auth = mockNangoAuth
  },
  AuthError: class AuthError extends Error {},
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
  useCreateAvalaraIntegrationMutation: () => [mockCreate],
  useUpdateAvalaraIntegrationMutation: () => [mockUpdate],
  useDestroyNangoIntegrationMutation: () => [mockDestroyNango],
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
}))

const wrapper = ({ children }: { children: ReactNode }) => (
  <AllTheProviders>{children}</AllTheProviders>
)

const avalaraIntegration: AddAvalaraIntegrationDialogFragment = {
  __typename: 'AvalaraIntegration',
  id: 'avalara-integration-id',
  name: 'Test Integration',
  code: 'test_integration',
  accountId: 'account-id',
  companyCode: 'company-code',
  licenseKey: 'license-key',
}

const getInput = (name: string): HTMLInputElement =>
  document.querySelector(`input[name="${name}"]`) as HTMLInputElement

describe('useAddAvalaraDialog', () => {
  afterEach(cleanup)

  beforeEach(() => {
    jest.clearAllMocks()

    // Keep the dialog pending so the `.then` cleanup does not reset the form mid-test
    mockDialogOpen.mockImplementation(() => new Promise(() => {}))
    mockNangoAuth.mockResolvedValue({ connectionId: 'nango-connection-id' })
    mockCreateSession.mockResolvedValue({
      data: {
        createNangoConnectSession: { token: 'session-token', providerConfigKey: 'avalara-sandbox' },
      },
    })
  })

  describeDuplicateRejectionRouting(
    'edition',
    async (detailsKey) => {
      mockUpdate.mockResolvedValue(rejectedUnder(detailsKey))

      const { result } = renderHook(() => useAddAvalaraDialog(), { wrapper })

      act(() => {
        result.current.openAddAvalaraDialog({ integration: avalaraIntegration })
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      return dialogProps.form.submit
    },
    () =>
      expect(mockAddToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' })),
  )

  describeDuplicateRejectionRouting(
    'creation',
    async (detailsKey) => {
      mockCreate.mockResolvedValue(rejectedUnder(detailsKey))

      const user = userEvent.setup()
      const { result } = renderHook(() => useAddAvalaraDialog(), { wrapper })

      act(() => {
        result.current.openAddAvalaraDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      await user.type(getInput('name'), 'Test Integration')
      await user.type(getInput('accountId'), 'account-id')
      await user.type(getInput('licenseKey'), 'license-key')
      await user.type(getInput('companyCode'), 'company-code')

      return dialogProps.form.submit
    },
    () => expect(mockAddToast).not.toHaveBeenCalled(),
  )

  describe('GIVEN a new connection', () => {
    const submitNewConnection = async () => {
      const user = userEvent.setup()
      const { result } = renderHook(() => useAddAvalaraDialog(), { wrapper })

      act(() => {
        result.current.openAddAvalaraDialog()
      })

      const dialogProps = mockDialogOpen.mock.calls[0][0]

      await act(() => render(<>{dialogProps.children}</>))

      await user.type(getInput('name'), 'Test Integration')
      await user.type(getInput('accountId'), 'account-id')
      await user.type(getInput('licenseKey'), 'license-key')
      await user.type(getInput('companyCode'), 'company-code')

      await act(async () => {
        await dialogProps.form.submit().catch(() => undefined)
      })
    }

    it('THEN authorizes Avalara with the account credentials and creates it', async () => {
      mockCreate.mockResolvedValue({ data: { createAvalaraIntegration: null } })
      await submitNewConnection()

      expect(mockCreateSession).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: { input: { integrationType: IntegrationTypeEnum.Avalara } },
        }),
      )
      expect(mockNangoAuth).toHaveBeenCalledWith('avalara-sandbox', {
        params: { avalaraClient: 'asd' },
        credentials: { username: 'account-id', password: 'license-key' },
      })
      expect(mockCreate).toHaveBeenCalledWith({
        variables: { input: expect.objectContaining({ connectionId: 'nango-connection-id' }) },
      })
    })

    it('THEN shows the error in the dialog and creates nothing without a session', async () => {
      mockCreateSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] })
      await submitNewConnection()

      expect(screen.getByTestId('alert-type-danger')).toHaveTextContent(
        'text_1749562792335fy21gc3sxn0',
      )
      expect(mockCreate).not.toHaveBeenCalled()
    })
  })
})
