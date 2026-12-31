import { revalidateLogic } from '@tanstack/react-form'
import { useState } from 'react'

import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import {
  DEFAULT_MAPPING_KEY,
  isItemMappingForKeyNotForCurrenciesMapping,
} from '~/pages/settings/integrations/common'
import { STRIPE_MAPPING_PROVIDER } from '~/pages/settings/integrations/common/const'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { submitIntegrationMapItemMappings } from '~/pages/settings/integrations/IntegrationMapItemDrawer'

import { StripeIntegrationMapItemDrawerContent } from './StripeIntegrationMapItemDrawerContent'
import { StripeIntegrationMapItemDrawerProps } from './types'
import { useStripeIntegrationMappingCRUD } from './useStripeIntegrationMappingCRUD'
import { useStripeIntegrationTitleAndDescriptionMapping } from './useStripeIntegrationTitleAndDescriptionMapping'
import {
  stripeMappingDefaultValues,
  StripeMappingFormValues,
  stripeMappingValidationSchema,
} from './validationSchema'

const STRIPE_INTEGRATION_MAP_ITEM_FORM_ID = 'stripe-integration-map-item-drawer-form'

export const STRIPE_INTEGRATION_MAP_ITEM_SAVE_TEST_ID = 'stripe-integration-map-item-drawer-save'

type UseStripeIntegrationMapItemDrawerReturn = {
  openDrawer: (drawerProps: StripeIntegrationMapItemDrawerProps) => void
}

const getFormInitialValues = (
  drawerProps: StripeIntegrationMapItemDrawerProps,
): StripeMappingFormValues => {
  if (
    !isItemMappingForKeyNotForCurrenciesMapping(
      drawerProps,
      drawerProps.itemMappings,
      DEFAULT_MAPPING_KEY,
    )
  ) {
    return stripeMappingDefaultValues
  }

  const { itemExternalId, itemExternalName } = drawerProps.itemMappings[DEFAULT_MAPPING_KEY]

  return {
    [DEFAULT_MAPPING_KEY]: {
      selectedElementValue:
        itemExternalId && itemExternalName
          ? stringifyOptionValue({
              externalId: itemExternalId,
              externalName: itemExternalName,
              externalAccountCode: '',
            })
          : '',
    },
  }
}

export const useStripeIntegrationMapItemDrawer = (): UseStripeIntegrationMapItemDrawerReturn => {
  const { translate } = useInternationalization()
  const drawer = useFormDrawer()
  const [localData, setLocalData] = useState<StripeIntegrationMapItemDrawerProps | undefined>(
    undefined,
  )

  const { getTitleAndDescription } = useStripeIntegrationTitleAndDescriptionMapping()
  const mappingFunctions = useStripeIntegrationMappingCRUD()

  const form = useAppForm({
    defaultValues: stripeMappingDefaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: stripeMappingValidationSchema,
    },
    onSubmit: async ({ value }) => {
      const { success, itemMappings } = await submitIntegrationMapItemMappings({
        values: Object.fromEntries(
          Object.entries(value).map(([billingEntityKey, { selectedElementValue }]) => [
            billingEntityKey,
            { selectedElementValue: selectedElementValue ?? '' },
          ]),
        ),
        drawerData: localData,
        mappingFunctions,
        provider: STRIPE_MAPPING_PROVIDER,
      })

      // The error link already told why the save failed: the drawer stays open on what was typed.
      if (!success) {
        setLocalData((previous) =>
          previous && previous === localData ? { ...previous, itemMappings } : previous,
        )

        return
      }

      addToast({
        message: translate('text_6630e5923500e7015f190643'),
        severity: 'success',
      })
      setLocalData(undefined)
      drawer.close()
    },
    onSubmitInvalid({ formApi }) {
      scrollToFirstInputError(
        STRIPE_INTEGRATION_MAP_ITEM_FORM_ID,
        formApi.state.errorMap.onDynamic || {},
      )
    },
  })

  const openDrawer = (drawerProps: StripeIntegrationMapItemDrawerProps): void => {
    setLocalData(drawerProps)
    form.reset(getFormInitialValues(drawerProps), { keepDefaultValues: true })

    const { title, description } = getTitleAndDescription(drawerProps.type)

    void drawer.open({
      title,
      form: { id: STRIPE_INTEGRATION_MAP_ITEM_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: () => form.reset(),
      onEntered: focusFirstInput,
      children: (
        <StripeIntegrationMapItemDrawerContent
          title={title}
          description={description}
          form={form}
          integrationId={drawerProps.integrationId}
        />
      ),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={STRIPE_INTEGRATION_MAP_ITEM_SAVE_TEST_ID}>
            {translate('text_6630e51df0a194013daea624')}
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openDrawer }
}
