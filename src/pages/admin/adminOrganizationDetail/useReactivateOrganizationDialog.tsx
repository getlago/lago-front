import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'

import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import {
  AdminOrganizationActivationFragmentDoc,
  useAdminReactivateOrganizationMutation,
} from '~/generated/graphql'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  ACTIVATION_SILENT_ERROR_CODES,
  isOutdatedActivationState,
  reportActivationErrors,
  toastActivationNetworkError,
} from './organizationActivationErrors'
import {
  DEACTIVATION_NOTE_MAX_LENGTH,
  reactivateOrganizationDefaultValues,
  reactivateOrganizationSchema,
} from './organizationActivationSchema'

gql`
  mutation adminReactivateOrganization($input: AdminReactivateOrganizationInput!) {
    adminReactivateOrganization(input: $input) {
      id
      ...AdminOrganizationActivation
    }
  }

  ${AdminOrganizationActivationFragmentDoc}
`

export const REACTIVATE_ORGANIZATION_FORM_ID = 'admin-reactivate-organization-form'
export const REACTIVATE_ORGANIZATION_SUBMIT_BUTTON_TEST_ID =
  'admin-reactivate-organization-submit-button'

type ReactivatedOrganization = { id: string; name: string }

type UseReactivateOrganizationDialogProps = {
  onOutdated: () => Promise<unknown>
}

export const useReactivateOrganizationDialog = ({
  onOutdated,
}: UseReactivateOrganizationDialogProps): {
  openReactivateOrganizationDialog: (organization: ReactivatedOrganization) => void
} => {
  const formDialog = useFormDialog()
  const organizationRef = useRef<ReactivatedOrganization | null>(null)
  const [reactivateOrganization] = useAdminReactivateOrganizationMutation()

  const form = useAppForm({
    defaultValues: reactivateOrganizationDefaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: reactivateOrganizationSchema },
    onSubmit: async ({ value, formApi }) => {
      const organization = organizationRef.current

      if (!organization) throw new Error('Reactivation submitted without an organization')

      const result = await reactivateOrganization({
        variables: { input: { organizationId: organization.id, note: value.note.trim() } },
        context: { silentErrorCodes: ACTIVATION_SILENT_ERROR_CODES },
      }).catch(toastActivationNetworkError)

      if (result.errors?.length) {
        reportActivationErrors(
          result.errors,
          (message) =>
            formApi.setErrorMap({ onDynamic: { fields: { note: { message, path: ['note'] } } } }),
          { reactivation: true },
        )

        if (isOutdatedActivationState(result.errors)) {
          await onOutdated()

          return
        }

        throw new Error('Reactivation refused')
      }

      addToast({ severity: 'success', message: `${organization.name} is active again.` })
    },
  })

  const openReactivateOrganizationDialog = (organization: ReactivatedOrganization): void => {
    organizationRef.current = organization
    form.reset(reactivateOrganizationDefaultValues, { keepDefaultValues: true })

    void formDialog.open({
      title: `Reactivate ${organization.name}`,
      description:
        'It opens as active: its API, app and billing restart, and billing picks up at the next billing date. Its admins are emailed.',
      closeOnError: false,
      children: (
        <div className="p-8">
          <form.AppField name="note">
            {(field) => (
              <field.TextInputField
                multiline
                rows={3}
                label="Note"
                placeholder={`Why it reopens, up to ${DEACTIVATION_NOTE_MAX_LENGTH} characters`}
              />
            )}
          </form.AppField>
        </div>
      ),
      form: dialogFormProps(REACTIVATE_ORGANIZATION_FORM_ID, form),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={REACTIVATE_ORGANIZATION_SUBMIT_BUTTON_TEST_ID}>
            Reactivate
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openReactivateOrganizationDialog }
}
