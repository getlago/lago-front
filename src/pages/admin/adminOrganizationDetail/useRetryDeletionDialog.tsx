import { gql } from '@apollo/client'
import NiceModal from '@ebay/nice-modal-react'
import { GraphQLFormattedError } from 'graphql'

import { REASON_MODAL_NAME } from '~/components/admin/const'
import { ReasonModalProps } from '~/components/admin/ReasonModal'
import { DialogResult } from '~/components/dialogs/types'
import {
  addToast,
  AUTH_ERRORS,
  ERROR_LINK_SILENCED_CODES,
  hasDefinedGQLError,
  isSilencedGQLError,
} from '~/core/apolloClient'
import { LagoApiError, useAdminRetryOrganizationDeletionMutation } from '~/generated/graphql'

gql`
  mutation adminRetryOrganizationDeletion($input: AdminRetryOrganizationDeletionInput!) {
    adminRetryOrganizationDeletion(input: $input) {
      id
      status
    }
  }
`

const RETRY_DELETION_SILENT_ERROR_CODES: LagoApiError[] = [
  LagoApiError.NotFound,
  LagoApiError.UnprocessableEntity,
]

const SILENCED_RETRY_DELETION_ERROR_CODES: LagoApiError[] = [
  ...RETRY_DELETION_SILENT_ERROR_CODES,
  ...AUTH_ERRORS,
  ...ERROR_LINK_SILENCED_CODES,
]

type RetryDeletionFailure = {
  message: string | null
  isFinal: boolean
}

const getRetryDeletionFailure = (
  errors: readonly GraphQLFormattedError[],
): RetryDeletionFailure => {
  if (hasDefinedGQLError('DeletionRequestOnHold', errors, 'status')) {
    return {
      message:
        'An invoice still generating or a payment still pending holds this deletion. Settle it, then retry.',
      isFinal: true,
    }
  }

  if (hasDefinedGQLError('DeletionRequestNotFailed', errors, 'status')) {
    return { message: 'This deletion is no longer failed.', isFinal: true }
  }

  if (hasDefinedGQLError('NotFound', errors, 'deletionRequest')) {
    return { message: 'The deletion request does not exist.', isFinal: true }
  }

  if (hasDefinedGQLError('NotFound', errors, 'organization')) {
    return { message: 'The organization no longer exists.', isFinal: true }
  }

  if (
    !isSilencedGQLError({
      extensions: errors[0].extensions,
      silentErrorCodes: SILENCED_RETRY_DELETION_ERROR_CODES,
      silentErrorDetails: [],
    })
  ) {
    return { message: null, isFinal: false }
  }

  return { message: 'Failed to retry the deletion. Please try again.', isFinal: false }
}

type UseRetryDeletionDialogProps = {
  onRetried: () => void
}

export const useRetryDeletionDialog = ({
  onRetried,
}: UseRetryDeletionDialogProps): {
  openRetryDeletionDialog: (deletionRequestId: string) => void
} => {
  const [retryDeletion] = useAdminRetryOrganizationDeletionMutation()

  const confirmRetry = async (deletionRequestId: string, reason: string): Promise<void> => {
    const result = await retryDeletion({
      variables: { input: { deletionRequestId, reason } },
      context: { silentErrorCodes: RETRY_DELETION_SILENT_ERROR_CODES },
      errorPolicy: 'all',
    })

    if (result.errors?.length) {
      const { message, isFinal } = getRetryDeletionFailure(result.errors)

      if (message) addToast({ severity: 'danger', message })
      if (isFinal) onRetried()

      return
    }

    addToast({ severity: 'success', message: 'Deletion retried.' })
    onRetried()
  }

  const openRetryDeletionDialog = (deletionRequestId: string): void => {
    void NiceModal.show<DialogResult, ReasonModalProps>(REASON_MODAL_NAME, {
      title: 'Retry deletion',
      description: 'The deletion goes back to pending, and its purge starts again within the hour.',
      showNotifyCheckbox: false,
      onConfirm: (reason) => confirmRetry(deletionRequestId, reason),
    })
  }

  return { openRetryDeletionDialog }
}
