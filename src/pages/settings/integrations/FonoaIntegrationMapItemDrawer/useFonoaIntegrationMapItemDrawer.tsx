import { revalidateLogic } from '@tanstack/react-form'
import { useState } from 'react'

import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { IntegrationTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import {
  DEFAULT_MAPPING_KEY,
  isItemMappingForKeyNotForCurrenciesMapping,
} from '~/pages/settings/integrations/common'
import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'
import { submitIntegrationMapItemMappings } from '~/pages/settings/integrations/IntegrationMapItemDrawer'

import { FonoaIntegrationMapItemDrawerContent } from './FonoaIntegrationMapItemDrawerContent'
import { getFonoaTaxCodeFieldErrors } from './getFonoaTaxCodeFieldErrors'
import { FonoaIntegrationMapItemDrawerProps } from './types'
import { useFonoaIntegrationMappingCUD } from './useFonoaIntegrationMappingCUD'
import { useFonoaIntegrationTitleAndDescriptionMapping } from './useFonoaIntegrationTitleAndDescriptionMapping'
import {
  fonoaMappingDefaultValues,
  FonoaMappingFormValues,
  fonoaMappingValidationSchema,
} from './validationSchema'

const FONOA_INTEGRATION_MAP_ITEM_FORM_ID = 'fonoa-integration-map-item-drawer-form'

const FONOA_INTEGRATION_MAP_ITEM_DRAWER_SAVE_TEST_ID = 'fonoa-integration-map-item-drawer-save'

type UseFonoaIntegrationMapItemDrawerReturn = {
  openDrawer: (drawerProps: FonoaIntegrationMapItemDrawerProps) => void
}

const getFormInitialValues = (
  drawerProps: FonoaIntegrationMapItemDrawerProps,
): FonoaMappingFormValues =>
  drawerProps.billingEntities.reduce<FonoaMappingFormValues>((acc, billingEntity) => {
    const billingEntityKey = billingEntity.key || DEFAULT_MAPPING_KEY

    if (
      !isItemMappingForKeyNotForCurrenciesMapping(
        drawerProps,
        drawerProps.itemMappings,
        billingEntityKey,
      )
    ) {
      return acc
    }

    const { itemExternalId, itemExternalName } = drawerProps.itemMappings[billingEntityKey]

    acc[billingEntityKey] = {
      selectedElementValue: itemExternalId
        ? stringifyOptionValue({
            externalId: itemExternalId,
            externalName: itemExternalName || '',
            externalAccountCode: '',
          })
        : '',
    }

    return acc
  }, {})

export const useFonoaIntegrationMapItemDrawer = (): UseFonoaIntegrationMapItemDrawerReturn => {
  const { translate } = useInternationalization()
  const drawer = useFormDrawer()
  const [localData, setLocalData] = useState<FonoaIntegrationMapItemDrawerProps | undefined>(
    undefined,
  )

  const { getTitleAndDescription } = useFonoaIntegrationTitleAndDescriptionMapping()
  const mappingFunctions = useFonoaIntegrationMappingCUD(localData?.type)

  const form = useAppForm({
    defaultValues: fonoaMappingDefaultValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: fonoaMappingValidationSchema,
    },
    onSubmit: async ({ value, formApi }) => {
      const { success, itemMappings, errorsPerBillingEntity } =
        await submitIntegrationMapItemMappings({
          values: Object.fromEntries(
            Object.entries(value).map(([billingEntityKey, { selectedElementValue }]) => [
              billingEntityKey,
              { selectedElementValue: selectedElementValue ?? '' },
            ]),
          ),
          drawerData: localData,
          mappingFunctions,
          provider: IntegrationTypeEnum.Fonoa,
        })

      if (!success) {
        setLocalData((previous) =>
          previous && previous === localData ? { ...previous, itemMappings } : previous,
        )

        const fieldErrors = getFonoaTaxCodeFieldErrors(errorsPerBillingEntity)

        // `setErrorMap` marks the errors as form-owned, so the next validation clears them.
        if (Object.keys(fieldErrors).length) {
          formApi.setErrorMap({ onDynamic: { fields: fieldErrors } })
          scrollToFirstInputError(FONOA_INTEGRATION_MAP_ITEM_FORM_ID, fieldErrors)

          // `setErrorMap` only reaches mounted fields: a billing entity whose tab is not on screen
          // would fail silently, so its refusal is shown as a toast instead.
          const mountedFields = Object.entries(formApi.fieldInfo)
            .filter(([, info]) => info?.instance)
            .map(([name]) => name)
          const hiddenError = Object.entries(fieldErrors).find(
            ([name]) => !mountedFields.includes(name),
          )

          if (hiddenError) {
            addToast({ message: translate(hiddenError[1].message), severity: 'danger' })
          }
        }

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
        FONOA_INTEGRATION_MAP_ITEM_FORM_ID,
        formApi.state.errorMap.onDynamic || {},
      )
    },
  })

  const openDrawer = (drawerProps: FonoaIntegrationMapItemDrawerProps): void => {
    setLocalData(drawerProps)
    form.reset(getFormInitialValues(drawerProps), { keepDefaultValues: true })

    const { title, description } = getTitleAndDescription(drawerProps, drawerProps.type)

    void drawer.open({
      title,
      form: { id: FONOA_INTEGRATION_MAP_ITEM_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: () => form.reset(),
      onEntered: focusFirstInput,
      children: (
        <FonoaIntegrationMapItemDrawerContent
          title={title}
          description={description}
          billingEntities={drawerProps.billingEntities}
          form={form}
          formId={FONOA_INTEGRATION_MAP_ITEM_FORM_ID}
          integrationId={drawerProps.integrationId}
        />
      ),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={FONOA_INTEGRATION_MAP_ITEM_DRAWER_SAVE_TEST_ID}>
            {translate('text_6630e51df0a194013daea624')}
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openDrawer }
}
