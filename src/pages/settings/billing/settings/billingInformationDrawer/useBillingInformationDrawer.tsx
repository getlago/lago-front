import { revalidateLogic } from '@tanstack/react-form'

import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { BillingInformationDrawerContent } from './BillingInformationDrawerContent'
import { mapFromApiToForm, mapFromFormToApi } from './mappers'
import { toBillingInformationFormErrors } from './serverErrors'
import {
  BILLING_INFORMATION_FORM_DEFAULTS,
  billingInformationValidationSchema,
} from './validationSchema'

import { getBillingInformationFieldErrors, updateBillingInformation } from '../../common/billingApi'
import { BillingInformation } from '../../common/types'

export const BILLING_INFORMATION_FORM_ID = 'billing-information-drawer-form'
export const BILLING_INFORMATION_DRAWER_SUBMIT_TEST_ID = 'billing-information-drawer-submit'

const SAVED_TOAST_KEY = 'text_1796405859947nz7uufjxjhf'
const SAVE_FAILED_TOAST_KEY = 'text_62b31e1f6a5b8b1b745ece48'

type UseBillingInformationDrawerProps = {
  onSaved: (information: BillingInformation) => void
}

export const useBillingInformationDrawer = ({
  onSaved,
}: UseBillingInformationDrawerProps): {
  openDrawer: (information: BillingInformation) => void
} => {
  const { translate } = useInternationalization()
  const { organization } = useOrganizationInfos()
  const organizationId = organization?.id
  const drawer = useFormDrawer()

  const form = useAppForm({
    defaultValues: BILLING_INFORMATION_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: billingInformationValidationSchema },
    onSubmit: async ({ value, formApi }) => {
      if (!organizationId) return

      let saved: BillingInformation

      try {
        saved = await updateBillingInformation(organizationId, mapFromFormToApi(value))
      } catch (error) {
        const fieldErrors = toBillingInformationFormErrors(getBillingInformationFieldErrors(error))

        if (fieldErrors) {
          formApi.setErrorMap({ onDynamic: { fields: fieldErrors } })
          scrollToFirstInputError(BILLING_INFORMATION_FORM_ID, fieldErrors)

          return
        }

        addToast({ severity: 'danger', translateKey: SAVE_FAILED_TOAST_KEY })

        return
      }

      onSaved(saved)
      drawer.close()
      addToast({ severity: 'success', translateKey: SAVED_TOAST_KEY })
    },
  })

  const openDrawer = (information: BillingInformation): void => {
    form.reset(mapFromApiToForm(information), { keepDefaultValues: true })

    void drawer.open({
      title: translate('text_1796405859947i0xykhxxha1'),
      form: { id: BILLING_INFORMATION_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      withPadding: false,
      fullContentHeight: true,
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={BILLING_INFORMATION_DRAWER_SUBMIT_TEST_ID}>
            {translate('text_17295436903260tlyb1gp1i7')}
          </form.SubmitButton>
        </form.AppForm>
      ),
      children: <BillingInformationDrawerContent form={form} />,
    })
  }

  return { openDrawer }
}
