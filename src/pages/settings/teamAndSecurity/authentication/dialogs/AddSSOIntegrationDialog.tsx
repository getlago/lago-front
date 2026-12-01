import { MutationHookOptions, MutationTuple, OperationVariables } from '@apollo/client'
import InputAdornment from '@mui/material/InputAdornment'
import { revalidateLogic } from '@tanstack/react-form'
import { useMemo, useRef } from 'react'
import { ZodObject, ZodType } from 'zod'

import { useFormDialogOpeningDialog } from '~/components/dialogs/FormDialogOpeningDialog'
import { DialogResult } from '~/components/dialogs/types'
import { MultipleComboBox } from '~/components/form/MultipleComboBox/MultipleComboBox'
import { addToast } from '~/core/apolloClient'
import { AuthenticationMethodsEnum, useDestroyIntegrationMutation } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { buildCreateValidationSchema } from './validationSchema'

/** Shared label used by both providers for the edit submit button. */
const EDIT_SUBMIT_TRANSLATION_KEY = 'text_664c732c264d7eed1c74fdaa'

type IntegrationMutationHook<TData, TVariables extends OperationVariables> = (
  baseOptions?: MutationHookOptions<TData, TVariables>,
) => MutationTuple<TData, TVariables>

export type SSOIntegrationField<TFormValues> = {
  name: keyof TFormValues & string
  labelKey: string
  placeholderKey: string
  helperKey?: string
  editHelperKey?: string
  autoFocus?: boolean
  endAdornmentKey?: string
  /** Renders the input as a masked secret field with a show/hide toggle. */
  password?: boolean
  /** Renders a free-text list (one chip per value) bound to a string[] form value. */
  type?: 'text' | 'list'
}

export type AddSSOIntegrationDialogData<TIntegration> = {
  integration?: TIntegration
  callback?: (id: string) => void
  deleteCallback?: () => void
}

export type UseAddSSOIntegrationDialogConfig<
  TFormValues extends Record<string, unknown> & { clientSecret: string },
  TIntegration extends { id: string },
  TCreateData,
  TUpdateData,
  TUpdateVars extends OperationVariables,
> = {
  formId: string
  submitBtnTestId: string
  authenticationMethod: AuthenticationMethodsEnum
  /** GraphQL __typename used to evict the deleted integration from the cache. */
  integrationTypename: 'OktaIntegration' | 'EntraIdIntegration'
  defaultFormValues: TFormValues
  validationSchema: ZodObject & ZodType<TFormValues>
  fields: SSOIntegrationField<TFormValues>[]
  useCreateIntegrationMutation: IntegrationMutationHook<TCreateData, { input: TFormValues }>
  useUpdateIntegrationMutation: IntegrationMutationHook<TUpdateData, TUpdateVars>
  getCreatedIntegrationId: (data: TCreateData) => string | undefined
  getUpdatedIntegrationId: (data: TUpdateData) => string | undefined
  setFormValuesFromIntegration: (
    integration: TIntegration,
    setFieldValue: <TName extends keyof TFormValues & string>(
      name: TName,
      value: TFormValues[TName],
    ) => void,
  ) => void
  translations: {
    createTitle: string
    editTitle: string
    createDescription: string
    editDescription: string
    createSubmit: string
    createSuccess: string
    updateSuccess: string
    integrationName: string
    deleteDialogTitle: string
    deleteDialogDescription: string
    deleteSuccess: string
  }
}

export const useAddSSOIntegrationDialog = <
  TFormValues extends Record<string, unknown> & { clientSecret: string },
  TIntegration extends { id: string },
  TCreateData,
  TUpdateData,
  TUpdateVars extends OperationVariables,
>(
  config: UseAddSSOIntegrationDialogConfig<
    TFormValues,
    TIntegration,
    TCreateData,
    TUpdateData,
    TUpdateVars
  >,
) => {
  const {
    formId,
    submitBtnTestId,
    authenticationMethod,
    integrationTypename,
    defaultFormValues,
    validationSchema,
    fields,
    useCreateIntegrationMutation,
    useUpdateIntegrationMutation,
    getCreatedIntegrationId,
    getUpdatedIntegrationId,
    setFormValuesFromIntegration,
    translations,
  } = config

  const formDialogOpeningDialog = useFormDialogOpeningDialog()
  const { translate } = useInternationalization()
  const { organization } = useOrganizationInfos()

  const dataRef = useRef<AddSSOIntegrationDialogData<TIntegration> | null>(null)
  const successRef = useRef(false)

  const [createIntegration] = useCreateIntegrationMutation({
    onCompleted: (res) => {
      const id = getCreatedIntegrationId(res)

      if (!id) return

      successRef.current = true
      dataRef.current?.callback?.(id)
      addToast({
        severity: 'success',
        message: translate(translations.createSuccess, {
          integration: translate(translations.integrationName),
        }),
      })
    },
  })

  const [updateIntegration] = useUpdateIntegrationMutation({
    onCompleted: (res) => {
      const id = getUpdatedIntegrationId(res)

      if (!id) return

      successRef.current = true
      dataRef.current?.callback?.(id)
      addToast({
        severity: 'success',
        message: translate(translations.updateSuccess, {
          integration: translate(translations.integrationName),
        }),
      })
    },
  })

  const [deleteIntegration] = useDestroyIntegrationMutation()

  const createValidationSchema = useMemo(
    () => buildCreateValidationSchema(validationSchema),
    [validationSchema],
  )

  const form = useAppForm({
    defaultValues: defaultFormValues,
    validationLogic: revalidateLogic(),
    validators: {
      // The generic form value type prevents statically relating the provider
      // schema to the form, so it is cast.
      onDynamic: ({ formApi }) =>
        formApi.parseValuesWithSchema(
          (dataRef.current?.integration
            ? validationSchema
            : createValidationSchema) as unknown as never,
        ),
    },
    onSubmit: async ({ value }) => {
      // The only fields the API 422s on surrounding whitespace (EntraIdIntegration
      // #validate_tenant_id_and_host_format, OktaIntegration#validate_organization_name_format).
      const tenantId = value['tenantId']
      const organizationName = value['organizationName']
      const trimmedValue = {
        ...value,
        ...(typeof tenantId === 'string' ? { tenantId: tenantId.trim() } : {}),
        ...(typeof organizationName === 'string'
          ? { organizationName: organizationName.trim() }
          : {}),
      }

      const integration = dataRef.current?.integration

      if (integration) {
        const { clientSecret, ...rest } = trimmedValue

        // The update input is a distinct generated type from the form values
        // (partial fields + id), so the variables shape can't be inferred from
        // TFormValues and is cast to the mutation's own variables type.
        await updateIntegration({
          variables: {
            input: {
              ...rest,
              ...(clientSecret ? { clientSecret } : {}),
              id: integration.id,
            },
          } as unknown as TUpdateVars,
        })
      } else {
        await createIntegration({ variables: { input: trimmedValue } })
      }
    },
  })

  const handleSubmit = async (): Promise<DialogResult> => {
    successRef.current = false
    await form.handleSubmit()

    if (!successRef.current) {
      throw new Error('Submit failed')
    }

    return { reason: 'success' }
  }

  const openDialog = (data?: AddSSOIntegrationDialogData<TIntegration>) => {
    dataRef.current = data ?? null
    const integration = data?.integration
    const isEdition = !!integration

    const hasOtherAuthenticationMethods = organization?.authenticationMethods.some(
      (method) => method !== authenticationMethod,
    )

    form.reset()
    if (integration) {
      setFormValuesFromIntegration(integration, (name, fieldValue) =>
        form.setFieldValue(name, fieldValue as never),
      )
    }

    formDialogOpeningDialog
      .open({
        title: translate(isEdition ? translations.editTitle : translations.createTitle),
        description: translate(
          isEdition ? translations.editDescription : translations.createDescription,
        ),
        children: (
          <div className="flex flex-col gap-6 p-8">
            {fields.map((fieldConfig) => {
              const helperKey =
                isEdition && fieldConfig.editHelperKey
                  ? fieldConfig.editHelperKey
                  : fieldConfig.helperKey

              if (fieldConfig.type === 'list') {
                return (
                  <form.AppField key={fieldConfig.name} name={fieldConfig.name}>
                    {(field) => {
                      const values = (field.state.value as string[] | undefined) ?? []
                      const errors = field.state.meta.errors as Array<
                        string | { message?: string } | undefined
                      >
                      const error = errors
                        .map((fieldError) =>
                          typeof fieldError === 'string' ? fieldError : fieldError?.message,
                        )
                        .find(Boolean)

                      return (
                        <MultipleComboBox
                          freeSolo
                          data={[]}
                          name={fieldConfig.name}
                          label={translate(fieldConfig.labelKey)}
                          placeholder={translate(fieldConfig.placeholderKey)}
                          helperText={helperKey ? translate(helperKey) : undefined}
                          error={error}
                          PopperProps={{ displayInDialog: true }}
                          value={values.map((value) => ({ value }))}
                          onChange={(selected) =>
                            field.handleChange(
                              selected.map(({ value }) => value.trim()).filter(Boolean) as never,
                            )
                          }
                        />
                      )
                    }}
                  </form.AppField>
                )
              }

              return (
                <form.AppField key={fieldConfig.name} name={fieldConfig.name}>
                  {(field) => (
                    <field.TextInputField
                      // eslint-disable-next-line jsx-a11y/no-autofocus
                      autoFocus={fieldConfig.autoFocus}
                      password={fieldConfig.password}
                      label={translate(fieldConfig.labelKey)}
                      placeholder={translate(fieldConfig.placeholderKey)}
                      helperText={helperKey ? translate(helperKey) : undefined}
                      InputProps={
                        fieldConfig.endAdornmentKey
                          ? {
                              endAdornment: (
                                <InputAdornment position="end">
                                  {translate(fieldConfig.endAdornmentKey)}
                                </InputAdornment>
                              ),
                            }
                          : undefined
                      }
                    />
                  )}
                </form.AppField>
              )
            })}
          </div>
        ),
        closeOnError: false,
        mainAction: (
          <form.AppForm>
            <form.SubmitButton dataTest={submitBtnTestId}>
              {translate(isEdition ? EDIT_SUBMIT_TRANSLATION_KEY : translations.createSubmit)}
            </form.SubmitButton>
          </form.AppForm>
        ),
        form: {
          id: formId,
          submit: handleSubmit,
        },
        canOpenDialog: isEdition && !!data?.deleteCallback && !!hasOtherAuthenticationMethods,
        openDialogText: translate('text_65845f35d7d69c3ab4793dad'),
        otherDialogProps: {
          title: translate(translations.deleteDialogTitle),
          description: translate(translations.deleteDialogDescription),
          colorVariant: 'danger',
          actionText: translate('text_645d071272418a14c1c76a81'),
          onAction: async () => {
            const result = await deleteIntegration({
              variables: {
                input: {
                  id: integration?.id ?? '',
                },
              },
              update(cache) {
                cache.evict({ id: `${integrationTypename}:${integration?.id}` })
              },
            })

            if (result.data?.destroyIntegration) {
              data?.deleteCallback?.()
              addToast({
                message: translate(translations.deleteSuccess, {
                  integration: translate(translations.integrationName),
                }),
                severity: 'success',
              })
            }
          },
        },
      })
      .then((response) => {
        if (response.reason === 'close' || response.reason === 'open-other-dialog') {
          form.reset()
          dataRef.current = null
        }
      })
  }

  return { openDialog }
}
