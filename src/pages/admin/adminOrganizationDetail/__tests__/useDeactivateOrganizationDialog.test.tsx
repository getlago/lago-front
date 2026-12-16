import { act, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { FormDialogProps } from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import { AdminDeactivationReasonEnum, LagoApiError } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { NOTE_REQUIRED_MESSAGE } from '../organizationActivationSchema'
import {
  DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID,
  useDeactivateOrganizationDialog,
} from '../useDeactivateOrganizationDialog'

const ORGANIZATION = { id: 'org', name: 'Acme' }

const mockFormDialogOpen = jest.fn()
const mockDeactivate = jest.fn()

jest.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 56,
    getVirtualItems: () =>
      Array.from({ length: count }, (_, i) => ({
        index: i,
        key: String(i),
        start: i * 56,
        size: 56,
      })),
    scrollToIndex: jest.fn(),
    measureElement: jest.fn(),
  }),
}))

jest.mock('~/components/dialogs/FormDialog', () => ({
  ...jest.requireActual('~/components/dialogs/FormDialog'),
  useFormDialog: () => ({ open: mockFormDialogOpen, close: jest.fn() }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAdminDeactivateOrganizationMutation: () => [mockDeactivate],
}))

const mockOnOutdated = jest.fn().mockResolvedValue(undefined)

const getDialogProps = (): FormDialogProps => mockFormDialogOpen.mock.calls[0][0] as FormDialogProps

const openDialog = (): void => {
  const { result } = renderHook(
    () => useDeactivateOrganizationDialog({ onOutdated: mockOnOutdated }),
    {
      wrapper: AllTheProviders,
    },
  )

  act(() => result.current.openDeactivateOrganizationDialog(ORGANIZATION))
  render(<>{getDialogProps().children}</>)
}

const pickReason = async (label: string): Promise<void> => {
  await userEvent.click(document.querySelector('input[name="reason"]') as HTMLInputElement)
  await userEvent.click(await screen.findByText(label))
}

const typeNote = async (note: string): Promise<void> => {
  await userEvent.type(document.querySelector('textarea[name="note"]') as HTMLElement, note)
}

const submit = async (): Promise<unknown> => {
  let error: unknown = null

  await act(async () => {
    await Promise.resolve(getDialogProps().form.submit()).catch((caught: unknown) => {
      error = caught
    })
  })

  return error
}

describe('useDeactivateOrganizationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockDeactivate.mockResolvedValue({
      data: { adminDeactivateOrganization: { id: ORGANIZATION.id } },
    })
  })

  describe('GIVEN the dialog is opened for an organization', () => {
    it('THEN should name the organization and keep the dialog open on API errors', () => {
      openDialog()

      expect(getDialogProps().title).toBe('Deactivate Acme')
      expect(getDialogProps().closeOnError).toBe(false)
    })
  })

  describe('WHEN submitting without a reason', () => {
    it('THEN should not call the API', async () => {
      openDialog()
      await submit()

      expect(mockDeactivate).not.toHaveBeenCalled()
      expect(getDialogProps().form.didSubmitSucceed?.()).toBe(false)
    })
  })

  describe('WHEN picking a reason that locks the sandbox', () => {
    it('THEN should warn that the sandbox is locked too and deactivate with it', async () => {
      openDialog()
      expect(
        screen.queryByTestId(DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID),
      ).not.toBeInTheDocument()

      await pickReason('Fraud')
      expect(
        screen.getByTestId(DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID),
      ).toBeInTheDocument()

      await submit()

      expect(mockDeactivate).toHaveBeenCalledWith(
        expect.objectContaining({
          variables: {
            input: {
              organizationId: ORGANIZATION.id,
              reason: AdminDeactivationReasonEnum.Fraud,
              note: null,
            },
          },
        }),
      )
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: 'Acme is deactivated.',
      })
    })
  })

  describe('WHEN picking a reason that leaves the sandbox open', () => {
    it('THEN should not warn about the sandbox and send the trimmed note', async () => {
      openDialog()
      await pickReason('Payment overdue')
      await typeNote('  Unpaid since October  ')

      expect(
        screen.queryByTestId(DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID),
      ).not.toBeInTheDocument()

      await submit()

      expect(mockDeactivate.mock.calls[0][0].variables.input).toEqual({
        organizationId: ORGANIZATION.id,
        reason: AdminDeactivationReasonEnum.PaymentOverdue,
        note: 'Unpaid since October',
      })
    })
  })

  describe('WHEN picking the other reason without a note', () => {
    it('THEN should ask for a note and not call the API', async () => {
      openDialog()
      await pickReason('Other')
      await submit()

      expect(mockDeactivate).not.toHaveBeenCalled()
      expect(await screen.findByText(NOTE_REQUIRED_MESSAGE)).toBeInTheDocument()
    })
  })

  describe('WHEN the API refuses the deactivation', () => {
    it('THEN should show the refusal and keep the dialog open', async () => {
      mockDeactivate.mockResolvedValue({
        data: { adminDeactivateOrganization: null },
        errors: [
          {
            message: 'Forbidden',
            extensions: { code: LagoApiError.SandboxCannotBeDeactivated },
          },
        ],
      })
      openDialog()
      await pickReason('Fraud')

      expect(await submit()).toBeInstanceOf(Error)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message: 'A sandbox cannot be deactivated. Deactivate its production organization instead.',
      })
      expect(getDialogProps().form.didSubmitSucceed?.()).toBe(false)
      expect(mockOnOutdated).not.toHaveBeenCalled()
    })
  })

  describe('WHEN the organization was deactivated meanwhile', () => {
    it('THEN should show the refusal, refresh the page and close the dialog', async () => {
      mockDeactivate.mockResolvedValue({
        data: { adminDeactivateOrganization: null },
        errors: [
          {
            message: 'Forbidden',
            extensions: { code: LagoApiError.OrganizationAlreadyDeactivated },
          },
        ],
      })
      openDialog()
      await pickReason('Fraud')

      expect(await submit()).toBeNull()
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message: 'This organization is already deactivated.',
      })
      expect(mockOnOutdated).toHaveBeenCalledTimes(1)
      expect(getDialogProps().form.didSubmitSucceed?.()).toBe(true)
    })
  })

  describe('WHEN the request fails on the network', () => {
    it('THEN should show a toast and keep the dialog open', async () => {
      mockDeactivate.mockRejectedValue(new Error('Network down'))
      openDialog()
      await pickReason('Fraud')

      expect(await submit()).toBeInstanceOf(Error)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message: 'Failed to save the change. Please try again.',
      })
      expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
    })
  })
})
