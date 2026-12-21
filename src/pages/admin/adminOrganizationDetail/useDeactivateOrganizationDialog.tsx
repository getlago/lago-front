import { gql } from '@apollo/client'
import { revalidateLogic, useStore } from '@tanstack/react-form'
import { useRef } from 'react'

import { Alert } from '~/components/designSystem/Alert'
import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import {
  AdminDeactivationReasonEnum,
  AdminOrganizationActivationFragmentDoc,
  useAdminDeactivateOrganizationMutation,
} from '~/generated/graphql'
import { useAppForm, withForm } from '~/hooks/forms/useAppform'

import { DEACTIVATION_REASONS, isDeactivationReason } from './deactivationReasons'
import {
  ACTIVATION_SILENT_ERROR_CODES,
  isOutdatedActivationState,
  reportActivationErrors,
  toastActivationNetworkError,
} from './organizationActivationErrors'
import {
  deactivateOrganizationDefaultValues,
  deactivateOrganizationSchema,
  DEACTIVATION_NOTE_MAX_LENGTH,
  mapNoteToApi,
} from './organizationActivationSchema'

gql`
  mutation adminDeactivateOrganization($input: AdminDeactivateOrganizationInput!) {
    adminDeactivateOrganization(input: $input) {
      id
      ...AdminOrganizationActivation
    }
  }

  ${AdminOrganizationActivationFragmentDoc}
`

export const DEACTIVATE_ORGANIZATION_FORM_ID = 'admin-deactivate-organization-form'
export const DEACTIVATE_ORGANIZATION_SUBMIT_BUTTON_TEST_ID =
  'admin-deactivate-organization-submit-button'
export const DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID =
  'admin-deactivate-organization-sandbox-locked-alert'

const REASON_OPTIONS = Object.values(AdminDeactivationReasonEnum).map((reason) => ({
  value: reason,
  label: DEACTIVATION_REASONS[reason].label,
  description: DEACTIVATION_REASONS[reason].description,
}))

const DeactivateOrganizationForm = withForm({
  defaultValues: deactivateOrganizationDefaultValues,
  render: function Render({ form }): JSX.Element {
    const reason = useStore(form.store, (state) => state.values.reason)
    const locksSandbox = isDeactivationReason(reason) && DEACTIVATION_REASONS[reason].locksSandbox

    return (
      <div className="flex flex-col gap-6 p-8">
        <form.AppField name="reason">
          {(field) => (
            <field.ComboBoxField
              label="Reason"
              placeholder="Pick a reason"
              data={REASON_OPTIONS}
              PopperProps={{ displayInDialog: true }}
            />
          )}
        </form.AppField>
        {locksSandbox && (
          <Alert type="warning" data-test={DEACTIVATE_ORGANIZATION_SANDBOX_LOCKED_ALERT_TEST_ID}>
            This reason locks the organization&apos;s sandbox too: its members and API keys are
            refused there as well.
          </Alert>
        )}
        <form.AppField name="note">
          {(field) => (
            <field.TextInputField
              multiline
              rows={3}
              label="Note"
              placeholder={`Required for the other reason, up to ${DEACTIVATION_NOTE_MAX_LENGTH} characters`}
            />
          )}
        </form.AppField>
      </div>
    )
  },
})

type DeactivatedOrganization = { id: string; name: string }

type UseDeactivateOrganizationDialogProps = {
  onOutdated: () => Promise<unknown>
}

export const useDeactivateOrganizationDialog = ({
  onOutdated,
}: UseDeactivateOrganizationDialogProps): {
  openDeactivateOrganizationDialog: (organization: DeactivatedOrganization) => void
} => {
  const formDialog = useFormDialog()
  const organizationRef = useRef<DeactivatedOrganization | null>(null)
  const [deactivateOrganization] = useAdminDeactivateOrganizationMutation()

  const form = useAppForm({
    defaultValues: deactivateOrganizationDefaultValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: deactivateOrganizationSchema },
    onSubmit: async ({ value, formApi }) => {
      const organization = organizationRef.current

      if (!organization || !isDeactivationReason(value.reason)) {
        throw new Error('Deactivation submitted without an organization or a reason')
      }

      const result = await deactivateOrganization({
        variables: {
          input: {
            organizationId: organization.id,
            reason: value.reason,
            note: mapNoteToApi(value.note),
          },
        },
        context: { silentErrorCodes: ACTIVATION_SILENT_ERROR_CODES },
      }).catch(toastActivationNetworkError)

      if (result.errors?.length) {
        reportActivationErrors(result.errors, (message) =>
          formApi.setErrorMap({ onDynamic: { fields: { note: { message, path: ['note'] } } } }),
        )

        if (isOutdatedActivationState(result.errors)) {
          await onOutdated()

          return
        }

        throw new Error('Deactivation refused')
      }

      addToast({ severity: 'success', message: `${organization.name} is deactivated.` })
    },
  })

  const openDeactivateOrganizationDialog = (organization: DeactivatedOrganization): void => {
    organizationRef.current = organization
    form.reset(deactivateOrganizationDefaultValues, { keepDefaultValues: true })

    void formDialog.open({
      title: `Deactivate ${organization.name}`,
      description:
        'Its API, app and billing stop until it is reactivated. Its admins are emailed, except for fraud or security reasons.',
      closeOnError: false,
      children: <DeactivateOrganizationForm form={form} />,
      form: dialogFormProps(DEACTIVATE_ORGANIZATION_FORM_ID, form),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton danger dataTest={DEACTIVATE_ORGANIZATION_SUBMIT_BUTTON_TEST_ID}>
            Deactivate
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openDeactivateOrganizationDialog }
}
