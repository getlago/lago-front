import { act, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { FormDialogProps } from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { REACTIVATION_NOTE_REQUIRED_MESSAGE } from '../organizationActivationSchema'
import { useReactivateOrganizationDialog } from '../useReactivateOrganizationDialog'

const ORGANIZATION = { id: 'org', name: 'Acme' }

const mockFormDialogOpen = jest.fn()
const mockReactivate = jest.fn()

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
  useAdminReactivateOrganizationMutation: () => [mockReactivate],
}))

const mockOnOutdated = jest.fn().mockResolvedValue(undefined)

const getDialogProps = (): FormDialogProps => mockFormDialogOpen.mock.calls[0][0] as FormDialogProps

const openDialog = (): void => {
  const { result } = renderHook(
    () => useReactivateOrganizationDialog({ onOutdated: mockOnOutdated }),
    {
      wrapper: AllTheProviders,
    },
  )

  act(() => result.current.openReactivateOrganizationDialog(ORGANIZATION))
  render(<>{getDialogProps().children}</>)
}

const typeNote = async (note = 'Bill paid'): Promise<void> => {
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

describe('useReactivateOrganizationDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockReactivate.mockResolvedValue({
      data: { adminReactivateOrganization: { id: ORGANIZATION.id } },
    })
  })

  describe('WHEN submitting with a note', () => {
    it('THEN should reactivate with the trimmed note', async () => {
      openDialog()
      await typeNote(' Bill paid ')
      await submit()

      expect(getDialogProps().title).toBe('Reactivate Acme')
      expect(mockReactivate.mock.calls[0][0].variables.input).toEqual({
        organizationId: ORGANIZATION.id,
        note: 'Bill paid',
      })
      expect(addToast).toHaveBeenCalledWith({
        severity: 'success',
        message: 'Acme is active again.',
      })
    })
  })

  describe('WHEN submitting without a note', () => {
    it('THEN should ask for a note and not call the API', async () => {
      openDialog()
      await submit()

      expect(mockReactivate).not.toHaveBeenCalled()
      expect(await screen.findByText(REACTIVATION_NOTE_REQUIRED_MESSAGE)).toBeInTheDocument()
    })
  })

  describe('WHEN the API refuses a blank note', () => {
    it('THEN should show the reactivation note message on the field', async () => {
      mockReactivate.mockResolvedValue({
        data: { adminReactivateOrganization: null },
        errors: [
          {
            message: 'Unprocessable Entity',
            extensions: {
              code: LagoApiError.UnprocessableEntity,
              details: { note: ['value_is_mandatory'] },
            },
          },
        ],
      })
      openDialog()
      await typeNote()

      expect(await submit()).toBeInstanceOf(Error)
      expect(await screen.findByText(REACTIVATION_NOTE_REQUIRED_MESSAGE)).toBeInTheDocument()
    })
  })

  describe('WHEN the API refuses the reactivation', () => {
    it('THEN should show the refusal and keep the dialog open', async () => {
      mockReactivate.mockResolvedValue({
        data: { adminReactivateOrganization: null },
        errors: [{ message: 'Forbidden', extensions: { code: LagoApiError.SelfServeDisabled } }],
      })
      openDialog()
      await typeNote()

      expect(await submit()).toBeInstanceOf(Error)
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message:
          'Self-serve is not enabled on this deployment, so organizations cannot be deactivated.',
      })
      expect(mockOnOutdated).not.toHaveBeenCalled()
    })
  })

  describe('WHEN the organization was reactivated meanwhile', () => {
    it('THEN should show the refusal, refresh the page and close the dialog', async () => {
      mockReactivate.mockResolvedValue({
        data: { adminReactivateOrganization: null },
        errors: [
          { message: 'Forbidden', extensions: { code: LagoApiError.OrganizationNotDeactivated } },
        ],
      })
      openDialog()
      await typeNote()

      expect(await submit()).toBeNull()
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        message: 'This organization is not deactivated.',
      })
      expect(addToast).not.toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
      expect(mockOnOutdated).toHaveBeenCalledTimes(1)
    })
  })
})
