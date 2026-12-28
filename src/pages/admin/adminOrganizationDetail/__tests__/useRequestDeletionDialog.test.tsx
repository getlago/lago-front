import NiceModal from '@ebay/nice-modal-react'
import { act, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { REASON_MODAL_NAME } from '~/components/admin/const'
import { ReasonModalProps } from '~/components/admin/ReasonModal'
import { FormDialogProps } from '~/components/dialogs/FormDialog'
import { DialogResult } from '~/components/dialogs/types'
import { addToast } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'
import { AllTheProviders, render } from '~/test-utils'

import { REQUEST_DELETION_FORM_ID, useRequestDeletionDialog } from '../useRequestDeletionDialog'

type Deferred<T> = { promise: Promise<T>; resolve: (value: T) => void }

const createDeferred = <T,>(): Deferred<T> => {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((res) => {
    resolve = res
  })

  return { promise, resolve }
}

const ORGANIZATION = { id: 'production-org', name: 'Acme', hasSandbox: true }
const ORGANIZATION_WITHOUT_SANDBOX = { ...ORGANIZATION, hasSandbox: false }
const REASON = 'Customer asked for the GDPR deletion of their data'

const mockFormDialogOpen = jest.fn()
const mockRequestDeletion = jest.fn()
const mockOnRequested = jest.fn()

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
  useAdminRequestOrganizationDeletionMutation: () => [mockRequestDeletion],
}))

const getNameStepCall = (index: number): FormDialogProps =>
  mockFormDialogOpen.mock.calls[index][0] as FormDialogProps

const getLastNameStepCall = (): FormDialogProps =>
  getNameStepCall(mockFormDialogOpen.mock.calls.length - 1)

const getReasonModalProps = (): ReasonModalProps =>
  jest.mocked(NiceModal.show).mock.calls[0][1] as ReasonModalProps

const openRequestDeletionDialog = (organization = ORGANIZATION): void => {
  const { result } = renderHook(() => useRequestDeletionDialog({ onRequested: mockOnRequested }), {
    wrapper: AllTheProviders,
  })

  act(() => result.current.openRequestDeletionDialog(organization))
}

const getNameInput = (): HTMLInputElement =>
  document.querySelector('input[name="organizationName"]') as HTMLInputElement

const submitNameStep = async (): Promise<void> => {
  await act(async () => {
    await getLastNameStepCall().form.submit()
  })
}

const didNameStepSubmitSucceed = (): boolean | undefined =>
  getLastNameStepCall().form.didSubmitSucceed?.()

const submitValidNameStep = async (organization = ORGANIZATION): Promise<void> => {
  openRequestDeletionDialog(organization)
  const { unmount } = render(<>{getLastNameStepCall().children}</>)

  await userEvent.type(getNameInput(), organization.name)
  await submitNameStep()

  unmount()
}

const confirmReason = async (reasonModal: Deferred<DialogResult>): Promise<void> => {
  await act(() => getReasonModalProps().onConfirm(REASON, false))
  await act(async () => reasonModal.resolve({ reason: 'success' }))
}

const buildErrorResult = (code: string, details?: Record<string, unknown>) => ({
  data: null,
  errors: [{ message: code, extensions: { code, ...(details && { details }) } }],
})

describe('useRequestDeletionDialog', () => {
  let reasonModal: Deferred<DialogResult>

  beforeEach(() => {
    jest.clearAllMocks()
    mockFormDialogOpen.mockResolvedValue({ reason: 'close' })
    reasonModal = createDeferred<DialogResult>()
    jest.spyOn(NiceModal, 'show').mockImplementation(() => reasonModal.promise)
    mockRequestDeletion.mockResolvedValue({
      data: { adminRequestOrganizationDeletion: { id: ORGANIZATION.id } },
    })
  })

  afterEach(() => jest.restoreAllMocks())

  describe('GIVEN the dialog is opened for an organization', () => {
    describe('WHEN the name step renders', () => {
      it('THEN should open the form dialog wired to the request deletion form', () => {
        openRequestDeletionDialog()

        expect(mockFormDialogOpen).toHaveBeenCalledTimes(1)
        expect(getLastNameStepCall().form).toEqual({
          id: REQUEST_DELETION_FORM_ID,
          submit: expect.any(Function),
          didSubmitSucceed: expect.any(Function),
        })
      })

      it('THEN should warn that the organization and its sandbox close now, are purged once their billing is settled and cannot be restored', () => {
        openRequestDeletionDialog()

        expect(getLastNameStepCall().description).toBe(
          '"Acme" and its sandbox close now and are purged as soon as their billing is settled. Draft invoices are deleted. This cannot be undone. Type the organization name to confirm.',
        )
      })

      it('THEN should not mention a sandbox when the organization has none', () => {
        openRequestDeletionDialog(ORGANIZATION_WITHOUT_SANDBOX)

        expect(getLastNameStepCall().description).toBe(
          '"Acme" closes now and is purged as soon as its billing is settled. Draft invoices are deleted. This cannot be undone. Type the organization name to confirm.',
        )
      })

      it('THEN should start with an empty name field showing the organization name as placeholder', () => {
        openRequestDeletionDialog()
        render(<>{getLastNameStepCall().children}</>)

        expect(getNameInput()).toHaveValue('')
        expect(getNameInput()).toHaveAttribute('placeholder', ORGANIZATION.name)
      })
    })

    describe.each([
      ['empty', ''],
      ['a different case', 'acme'],
      ['a trailing space', 'Acme '],
    ])('WHEN the retyped name is %s', (_, typedName) => {
      it('THEN should keep the name step open with a mismatch message and not ask for a reason', async () => {
        openRequestDeletionDialog()
        render(<>{getLastNameStepCall().children}</>)

        if (typedName) await userEvent.type(getNameInput(), typedName)
        await submitNameStep()

        expect(didNameStepSubmitSucceed()).toBe(false)
        expect(NiceModal.show).not.toHaveBeenCalled()
        expect(
          await screen.findByText('Type the organization name exactly as shown.'),
        ).toBeInTheDocument()
      })
    })

    describe('WHEN the retyped name matches exactly', () => {
      it('THEN should open the reason modal with the deletion warning', async () => {
        await submitValidNameStep()

        expect(didNameStepSubmitSucceed()).toBe(true)
        expect(NiceModal.show).toHaveBeenCalledTimes(1)
        expect(NiceModal.show).toHaveBeenCalledWith(REASON_MODAL_NAME, {
          title: 'Request deletion',
          description:
            '"Acme" and its sandbox close now and are purged as soon as their billing is settled. Draft invoices are deleted. This cannot be undone.',
          showNotifyCheckbox: false,
          onConfirm: expect.any(Function),
        })
      })
    })
  })

  describe('GIVEN the reason modal is open', () => {
    describe('WHEN the reason is confirmed and the request succeeds', () => {
      beforeEach(async () => {
        await submitValidNameStep()
        await confirmReason(reasonModal)
      })

      it('THEN should run the mutation with the organization, the retyped name, the reason and silenced errors', () => {
        expect(mockRequestDeletion).toHaveBeenCalledWith({
          variables: {
            input: {
              organizationId: ORGANIZATION.id,
              organizationName: ORGANIZATION.name,
              reason: REASON,
            },
          },
          context: {
            silentErrorCodes: [
              LagoApiError.NotFound,
              LagoApiError.SandboxManagedByProduction,
              LagoApiError.UnprocessableEntity,
            ],
          },
          errorPolicy: 'all',
        })
      })

      it('THEN should show a success toast and call onRequested', () => {
        expect(addToast).toHaveBeenCalledWith({
          severity: 'success',
          message: 'Deletion requested.',
        })
        expect(mockOnRequested).toHaveBeenCalledTimes(1)
      })

      it('THEN should not reopen the name step', () => {
        expect(mockFormDialogOpen).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the reason modal is cancelled', () => {
      it('THEN should not request the deletion and reopen the name step with the typed name kept', async () => {
        await submitValidNameStep()
        await act(async () => reasonModal.resolve({ reason: 'close' }))

        expect(mockRequestDeletion).not.toHaveBeenCalled()
        expect(mockFormDialogOpen).toHaveBeenCalledTimes(2)

        render(<>{getNameStepCall(1).children}</>)

        expect(getNameInput()).toHaveValue(ORGANIZATION.name)
      })
    })

    describe('WHEN the request is refused for good', () => {
      it.each([
        [
          'a deletion was already requested',
          LagoApiError.UnprocessableEntity,
          { organization: ['value_already_exist'] },
          'A deletion was already requested for this organization.',
        ],
        [
          'the organization was renamed meanwhile',
          LagoApiError.UnprocessableEntity,
          { organizationName: ['value_does_not_match'] },
          'The organization name changed. Check the current name and try again.',
        ],
        [
          'the organization is not found',
          LagoApiError.NotFound,
          { organization: ['not_found'] },
          'The organization does not exist.',
        ],
        [
          'the organization is a sandbox',
          LagoApiError.SandboxManagedByProduction,
          undefined,
          'A sandbox is deleted with its production organization. Request the deletion of the production organization instead.',
        ],
      ])(
        'THEN should explain that %s, refresh the page and not reopen the name step',
        async (_, code, details, message) => {
          mockRequestDeletion.mockResolvedValue(buildErrorResult(code, details))

          await submitValidNameStep()
          await confirmReason(reasonModal)

          expect(addToast).toHaveBeenCalledWith({ severity: 'danger', message })
          expect(mockOnRequested).toHaveBeenCalledTimes(1)
          expect(mockFormDialogOpen).toHaveBeenCalledTimes(1)
        },
      )
    })

    describe('WHEN the request fails in a way the admin can retry', () => {
      it.each([
        [
          'the validation error is unknown',
          LagoApiError.UnprocessableEntity,
          { reason: ['value_is_mandatory'] },
          'Failed to request the deletion. Please try again.',
        ],
        [
          'the error link silences the error',
          LagoApiError.Forbidden,
          undefined,
          'Failed to request the deletion. Please try again.',
        ],
      ])(
        'THEN should explain that %s and reopen the name step',
        async (_, code, details, message) => {
          mockRequestDeletion.mockResolvedValue(buildErrorResult(code, details))

          await submitValidNameStep()
          await confirmReason(reasonModal)

          expect(addToast).toHaveBeenCalledTimes(1)
          expect(addToast).toHaveBeenCalledWith({ severity: 'danger', message })
          expect(mockOnRequested).not.toHaveBeenCalled()
          expect(mockFormDialogOpen).toHaveBeenCalledTimes(2)
        },
      )

      it('THEN should leave an unknown error code to the global error toast and reopen the name step', async () => {
        mockRequestDeletion.mockResolvedValue(buildErrorResult('internal_error'))

        await submitValidNameStep()
        await confirmReason(reasonModal)

        expect(addToast).not.toHaveBeenCalled()
        expect(mockOnRequested).not.toHaveBeenCalled()
        expect(mockFormDialogOpen).toHaveBeenCalledTimes(2)
      })
    })
  })
})
