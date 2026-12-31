import NiceModal from '@ebay/nice-modal-react'
import { act, renderHook } from '@testing-library/react'

import { REASON_MODAL_NAME } from '~/components/admin/const'
import { ReasonModalError, ReasonModalProps } from '~/components/admin/ReasonModal'
import { addToast } from '~/core/apolloClient'
import { LagoApiError } from '~/generated/graphql'
import { AllTheProviders } from '~/test-utils'

import { useRetryDeletionDialog } from '../useRetryDeletionDialog'

const DELETION_REQUEST_ID = 'deletion-request'
const REASON = 'The blocking invoice was finalized'

const mockRetryDeletion = jest.fn()
const mockOnRetried = jest.fn()

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAdminRetryOrganizationDeletionMutation: () => [mockRetryDeletion],
}))

const getReasonModalCall = () => jest.mocked(NiceModal.show).mock.calls[0]

const getReasonModalProps = (): ReasonModalProps => getReasonModalCall()[1] as ReasonModalProps

const openRetryDeletionDialog = (): void => {
  const { result } = renderHook(() => useRetryDeletionDialog({ onRetried: mockOnRetried }), {
    wrapper: AllTheProviders,
  })

  act(() => result.current.openRetryDeletionDialog(DELETION_REQUEST_ID))
}

const confirmReason = async (): Promise<void> => {
  await act(() => getReasonModalProps().onConfirm(REASON, false))
}

const buildErrorResult = (code: string, details?: Record<string, unknown>) => ({
  data: null,
  errors: [{ message: code, extensions: { code, ...(details && { details }) } }],
})

describe('useRetryDeletionDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(NiceModal, 'show').mockResolvedValue(undefined)
    mockRetryDeletion.mockResolvedValue({
      data: { adminRetryOrganizationDeletion: { id: DELETION_REQUEST_ID, status: 'pending' } },
    })
  })

  afterEach(() => jest.restoreAllMocks())

  describe('GIVEN the dialog is opened for a failed deletion request', () => {
    describe('WHEN it renders', () => {
      it('THEN should ask for a reason and say the purge starts again within the hour', () => {
        openRetryDeletionDialog()

        expect(getReasonModalCall()[0]).toBe(REASON_MODAL_NAME)
        expect(getReasonModalProps()).toEqual(
          expect.objectContaining({
            title: 'Retry deletion',
            description:
              'The deletion goes back to pending, and its purge starts again within the hour.',
            showNotifyCheckbox: false,
          }),
        )
        expect(mockRetryDeletion).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the reason is confirmed and the retry succeeds', () => {
      beforeEach(async () => {
        openRetryDeletionDialog()
        await confirmReason()
      })

      it('THEN should run the mutation with the deletion request, the reason and silenced errors', () => {
        expect(mockRetryDeletion).toHaveBeenCalledWith({
          variables: { input: { deletionRequestId: DELETION_REQUEST_ID, reason: REASON } },
          context: {
            silentErrorCodes: [LagoApiError.NotFound, LagoApiError.UnprocessableEntity],
          },
          errorPolicy: 'all',
        })
      })

      it('THEN should show a success toast and call onRetried', () => {
        expect(addToast).toHaveBeenCalledWith({ severity: 'success', message: 'Deletion retried.' })
        expect(mockOnRetried).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the retry is refused for good', () => {
      it.each([
        [
          'an invoice or a payment still holds the deletion',
          LagoApiError.UnprocessableEntity,
          { status: ['deletion_request_on_hold'] },
          'The billing of this organization is not settled yet and holds this deletion. Settle it, then retry.',
        ],
        [
          'the deletion is no longer failed',
          LagoApiError.UnprocessableEntity,
          { status: ['deletion_request_not_failed'] },
          'This deletion is no longer failed.',
        ],
        [
          'the deletion request is not found',
          LagoApiError.NotFound,
          { deletionRequest: ['not_found'] },
          'The deletion request does not exist.',
        ],
        [
          'the organization no longer exists',
          LagoApiError.NotFound,
          { organization: ['not_found'] },
          'The organization no longer exists.',
        ],
      ])('THEN should explain that %s and refresh the page', async (_, code, details, message) => {
        mockRetryDeletion.mockResolvedValue(buildErrorResult(code, details))

        openRetryDeletionDialog()
        await confirmReason()

        expect(addToast).toHaveBeenCalledWith({ severity: 'danger', message })
        expect(mockOnRetried).toHaveBeenCalledTimes(1)
      })
    })

    describe('WHEN the retry fails in a way the admin can try again', () => {
      it.each([
        [
          'the validation error is unknown',
          LagoApiError.UnprocessableEntity,
          { reason: ['value_is_mandatory'] },
        ],
        ['the error link silences the error', LagoApiError.Forbidden, undefined],
      ])(
        'THEN should keep the modal open with the explanation when %s, without refreshing',
        async (_, code, details) => {
          mockRetryDeletion.mockResolvedValue(buildErrorResult(code, details))

          openRetryDeletionDialog()

          const confirm = getReasonModalProps().onConfirm(REASON, false)

          await expect(confirm).rejects.toThrow(ReasonModalError)
          await expect(confirm).rejects.toThrow('Failed to retry the deletion. Please try again.')
          expect(addToast).not.toHaveBeenCalled()
          expect(mockOnRetried).not.toHaveBeenCalled()
        },
      )

      it('THEN should leave an unknown error code to the global error toast', async () => {
        mockRetryDeletion.mockResolvedValue(buildErrorResult('internal_error'))

        openRetryDeletionDialog()
        await confirmReason()

        expect(addToast).not.toHaveBeenCalled()
        expect(mockOnRetried).not.toHaveBeenCalled()
      })
    })
  })
})
