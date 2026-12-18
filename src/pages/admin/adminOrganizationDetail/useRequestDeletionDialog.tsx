import { gql } from '@apollo/client'
import NiceModal from '@ebay/nice-modal-react'
import { revalidateLogic } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { useRef } from 'react'
import { z } from 'zod'

import { REASON_MODAL_NAME } from '~/components/admin/const'
import { ReasonModalProps } from '~/components/admin/ReasonModal'
import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { DialogResult } from '~/components/dialogs/types'
import {
  addToast,
  AUTH_ERRORS,
  ERROR_LINK_SILENCED_CODES,
  getGraphQLErrorCode,
  hasDefinedGQLError,
  isSilencedGQLError,
} from '~/core/apolloClient'
import { LagoApiError, useAdminRequestOrganizationDeletionMutation } from '~/generated/graphql'
import { useAppForm, withForm } from '~/hooks/forms/useAppform'

gql`
  mutation adminRequestOrganizationDeletion($input: AdminRequestOrganizationDeletionInput!) {
    adminRequestOrganizationDeletion(input: $input) {
      id
    }
  }
`

export const REQUEST_DELETION_FORM_ID = 'admin-request-deletion-form'
const REQUEST_DELETION_SUBMIT_BUTTON_TEST_ID = 'admin-request-deletion-submit-button'

const NAME_MISMATCH_MESSAGE = 'Type the organization name exactly as shown.'

type RequestDeletionFormValues = {
  organizationName: string
}

const DEFAULT_VALUES: RequestDeletionFormValues = {
  organizationName: '',
}

type DeletionTarget = {
  id: string
  name: string
  hasSandbox: boolean
}

const REQUEST_DELETION_SILENT_ERROR_CODES: LagoApiError[] = [
  LagoApiError.NotFound,
  LagoApiError.SandboxManagedByProduction,
  LagoApiError.UnprocessableEntity,
]

const SILENCED_REQUEST_DELETION_ERROR_CODES: LagoApiError[] = [
  ...REQUEST_DELETION_SILENT_ERROR_CODES,
  ...AUTH_ERRORS,
  ...ERROR_LINK_SILENCED_CODES,
]

type RequestDeletionFailure = {
  message: string | null
  isFinal: boolean
}

const getRequestDeletionFailure = (
  errors: readonly GraphQLFormattedError[],
): RequestDeletionFailure => {
  if (hasDefinedGQLError('ValueDoesNotMatch', errors, 'organizationName')) {
    return {
      message: 'The organization name changed. Check the current name and try again.',
      isFinal: true,
    }
  }

  if (hasDefinedGQLError('ValueAlreadyExist', errors, 'organization')) {
    return { message: 'A deletion was already requested for this organization.', isFinal: true }
  }

  if (hasDefinedGQLError('NotFound', errors, 'organization')) {
    return { message: 'The organization does not exist.', isFinal: true }
  }

  const code = getGraphQLErrorCode(errors[0].extensions)

  if (code === LagoApiError.SandboxManagedByProduction) {
    return {
      message:
        'A sandbox is deleted with its production organization. Request the deletion of the production organization instead.',
      isFinal: true,
    }
  }

  if (
    !isSilencedGQLError({
      extensions: errors[0].extensions,
      silentErrorCodes: SILENCED_REQUEST_DELETION_ERROR_CODES,
      silentErrorDetails: [],
    })
  ) {
    return { message: null, isFinal: false }
  }

  return { message: 'Failed to request the deletion. Please try again.', isFinal: false }
}

const getDeletionNotice = ({ name, hasSandbox }: DeletionTarget): string => {
  if (hasSandbox) {
    return `"${name}" and its sandbox close now and are purged 90 days later. This cannot be undone.`
  }

  return `"${name}" closes now and is purged 90 days later. This cannot be undone.`
}

const RequestDeletionForm = withForm({
  defaultValues: DEFAULT_VALUES,
  props: { organizationName: '' },
  render: function Render({ form, organizationName }): JSX.Element {
    return (
      <div className="flex flex-col gap-6 p-8">
        <form.AppField name="organizationName">
          {(field) => (
            <field.TextInputField label="Organization name" placeholder={organizationName} />
          )}
        </form.AppField>
      </div>
    )
  },
})

type UseRequestDeletionDialogProps = {
  onRequested: () => void
}

export const useRequestDeletionDialog = ({
  onRequested,
}: UseRequestDeletionDialogProps): {
  openRequestDeletionDialog: (organization: DeletionTarget) => void
} => {
  const formDialog = useFormDialog()
  const [requestDeletion] = useAdminRequestOrganizationDeletionMutation()
  const targetRef = useRef<DeletionTarget>({ id: '', name: '', hasSandbox: false })
  const isFinalRef = useRef(false)

  const confirmRequest = async (reason: string): Promise<void> => {
    const result = await requestDeletion({
      variables: {
        input: {
          organizationId: targetRef.current.id,
          organizationName: form.state.values.organizationName,
          reason,
        },
      },
      context: { silentErrorCodes: REQUEST_DELETION_SILENT_ERROR_CODES },
      errorPolicy: 'all',
    })

    if (result.errors?.length) {
      const { message, isFinal } = getRequestDeletionFailure(result.errors)

      if (message) addToast({ severity: 'danger', message })
      if (isFinal) {
        isFinalRef.current = true
        onRequested()
      }

      return
    }

    isFinalRef.current = true
    addToast({ severity: 'success', message: 'Deletion requested.' })
    onRequested()
  }

  const openConfirmation = (): void => {
    isFinalRef.current = false

    NiceModal.show<DialogResult, ReasonModalProps>(REASON_MODAL_NAME, {
      title: 'Request deletion',
      description: getDeletionNotice(targetRef.current),
      showNotifyCheckbox: false,
      onConfirm: confirmRequest,
    }).then(() => {
      if (!isFinalRef.current) openNameStep()
    })
  }

  const form = useAppForm({
    defaultValues: DEFAULT_VALUES,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: z.object({
        organizationName: z
          .string()
          .refine((organizationName) => organizationName === targetRef.current.name, {
            message: NAME_MISMATCH_MESSAGE,
          }),
      }),
    },
    onSubmit: openConfirmation,
  })

  const openNameStep = (): void => {
    void formDialog.open({
      title: 'Request deletion',
      description: `${getDeletionNotice(targetRef.current)} Type the organization name to confirm.`,
      children: <RequestDeletionForm form={form} organizationName={targetRef.current.name} />,
      form: dialogFormProps(REQUEST_DELETION_FORM_ID, form),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={REQUEST_DELETION_SUBMIT_BUTTON_TEST_ID}>
            Continue
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  const openRequestDeletionDialog = (organization: DeletionTarget): void => {
    targetRef.current = organization
    form.reset(DEFAULT_VALUES, { keepDefaultValues: true })
    openNameStep()
  }

  return { openRequestDeletionDialog }
}
