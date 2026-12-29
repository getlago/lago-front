import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import { generatePath } from 'react-router'
import { z } from 'zod'

import { Alert } from '~/components/designSystem/Alert'
import { Typography } from '~/components/designSystem/Typography'
import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialogOpeningDialog } from '~/components/dialogs/FormDialogOpeningDialog'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import { addToast, hasDefinedGQLError, onNetworkError } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { FONOA_INTEGRATION_DETAILS_ROUTE, useNavigate } from '~/core/router'
import {
  AddFonoaIntegrationDialogFragment,
  FonoaEnvironmentEnum,
  FonoaIntegrationDetailsFragmentDoc,
  LagoApiError,
  useCreateFonoaIntegrationMutation,
  useUpdateFonoaIntegrationMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'
import { FonoaIntegrationDetailsTabs } from '~/pages/settings/FonoaIntegrationDetails'

import { useDestroyFonoaIntegration } from './DeleteFonoaIntegrationDialog'
import {
  applySandboxCredentialsError,
  SANDBOX_FONOA_TEST_ENVIRONMENT_MESSAGE,
} from './sandboxCredentialsError'

gql`
  fragment AddFonoaIntegrationDialog on FonoaIntegration {
    id
    apiKey
    code
    environment
    lookupEnabled
    name
  }

  mutation createFonoaIntegration($input: CreateFonoaIntegrationInput!) {
    createFonoaIntegration(input: $input) {
      ...AddFonoaIntegrationDialog
      ...FonoaIntegrationDetails
    }
  }

  mutation updateFonoaIntegration($input: UpdateFonoaIntegrationInput!) {
    updateFonoaIntegration(input: $input) {
      id
      ...AddFonoaIntegrationDialog
      ...FonoaIntegrationDetails
    }
  }

  ${FonoaIntegrationDetailsFragmentDoc}
`

const ADD_FONOA_FORM_ID = 'form-add-fonoa-integration'

export const FONOA_INVALID_API_KEY_ALERT_TEST_ID = 'fonoa-invalid-api-key-alert'

// The errors this dialog shows itself: the global error link stays silent on them.
const FONOA_ERROR_CONTEXT = {
  silentErrorCodes: [LagoApiError.FonoaTaxCodesNotConfigured, LagoApiError.TooManyProviderRequests],
  silentErrorDetails: [
    LagoApiError.InvalidApiKey,
    LagoApiError.ValueAlreadyExist,
    LagoApiError.SandboxRequiresTestCredentials,
  ],
}

type OpenAddFonoaDialogData = {
  integration?: AddFonoaIntegrationDialogFragment
  deleteDialogCallback?: () => void
}

type FonoaFormValues = {
  apiKey: string
  code: string
  environment: string
  lookupEnabled: boolean
  name: string
}

const defaultFormValues: FonoaFormValues = {
  apiKey: '',
  code: '',
  environment: '',
  lookupEnabled: false,
  name: '',
}

const validationSchema = z.object({
  apiKey: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  code: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  environment: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  lookupEnabled: z.boolean(),
  name: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
})

const toFonoaEnvironment = (value: string): FonoaEnvironmentEnum =>
  value === FonoaEnvironmentEnum.Production
    ? FonoaEnvironmentEnum.Production
    : FonoaEnvironmentEnum.Test

type InvalidApiKeyHandle = {
  setShow: (show: boolean) => void
}

const InvalidApiKeyAlert = forwardRef<InvalidApiKeyHandle>((_, ref) => {
  const [show, setShow] = useState(false)
  const { translate } = useInternationalization()

  useImperativeHandle(ref, () => ({ setShow }), [])

  if (!show) return null

  return (
    <Alert type="warning" data-test={FONOA_INVALID_API_KEY_ALERT_TEST_ID}>
      <div className="flex flex-col">
        <Typography variant="bodyHl" color="grey700">
          {translate('text_1797889460615dpsmk0nsros')}
        </Typography>
        <Typography variant="caption" color="grey600">
          {translate('text_1797889460615ua5vuo9jlwp')}
        </Typography>
      </div>
    </Alert>
  )
})

InvalidApiKeyAlert.displayName = 'InvalidApiKeyAlert'

export const useAddFonoaDialog = () => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { isSandbox } = useSandbox()
  const { hasPermissions } = usePermissions()
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])
  const formDialogOpeningDialog = useFormDialogOpeningDialog()
  const { destroyIntegration } = useDestroyFonoaIntegration()

  const dataRef = useRef<OpenAddFonoaDialogData | null>(null)
  const invalidApiKeyRef = useRef<InvalidApiKeyHandle | null>(null)

  const [createFonoa] = useCreateFonoaIntegrationMutation({
    context: FONOA_ERROR_CONTEXT,
    onCompleted({ createFonoaIntegration }) {
      if (createFonoaIntegration?.id) {
        navigate(
          generatePath(FONOA_INTEGRATION_DETAILS_ROUTE, {
            integrationId: createFonoaIntegration.id,
            tab: FonoaIntegrationDetailsTabs.Settings,
            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
          }),
        )

        addToast({
          message: translate('text_17978894606155ni2bvweicw'),
          severity: 'success',
        })
      }
    },
  })

  const [updateFonoa] = useUpdateFonoaIntegrationMutation({
    context: FONOA_ERROR_CONTEXT,
    onCompleted({ updateFonoaIntegration }) {
      if (updateFonoaIntegration?.id) {
        addToast({
          message: translate('text_1797889460615vqjxzfpawnc'),
          severity: 'success',
        })
      }
    },
  })

  const showErrors = (
    errors: readonly GraphQLFormattedError[] | undefined,
    formApi: Parameters<typeof applyExistingCodeError>[0],
  ) => {
    if (!errors?.length) return

    if (hasDefinedGQLError('InvalidApiKey', errors, 'apiKey')) {
      invalidApiKeyRef.current?.setShow(true)
    } else if (hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
      applyExistingCodeError(formApi)
    } else if (hasDefinedGQLError('SandboxRequiresTestCredentials', errors, 'environment')) {
      // applySandboxCredentialsError already marked the environment field.
    } else if (hasDefinedGQLError('FonoaTaxCodesNotConfigured', errors)) {
      addToast({ severity: 'danger', translateKey: 'text_1797889460615mtvephexzzp' })
    } else if (hasDefinedGQLError('TooManyProviderRequests', errors)) {
      addToast({ severity: 'danger', translateKey: 'text_1797889460615576415rksgm' })
    }
  }

  const form = useAppForm({
    defaultValues: defaultFormValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: validationSchema,
    },
    onSubmitInvalid({ formApi }) {
      scrollToFirstInputError(ADD_FONOA_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi }) => {
      invalidApiKeyRef.current?.setShow(false)

      const integration = dataRef.current?.integration
      const environment = toFonoaEnvironment(value.environment)
      const commonInput = {
        code: value.code,
        environment,
        lookupEnabled: value.lookupEnabled,
        name: value.name,
      }

      const res = await applySandboxCredentialsError({
        formApi,
        field: 'environment',
        message: SANDBOX_FONOA_TEST_ENVIRONMENT_MESSAGE,
        mutate: () =>
          integration
            ? updateFonoa({
                variables: {
                  input: {
                    id: integration.id,
                    ...commonInput,
                    // The stored key comes back obfuscated: send it only when the user typed a new one.
                    ...(value.apiKey !== integration.apiKey ? { apiKey: value.apiKey } : {}),
                  },
                },
              })
            : createFonoa({
                variables: { input: { ...commonInput, apiKey: value.apiKey } },
              }),
      })

      if (res.errors?.length || !res.data) {
        showErrors(res.errors, formApi)
        throw new Error('Fonoa connection refused')
      }
    },
  })

  const openAddFonoaDialog = (data?: OpenAddFonoaDialogData) => {
    dataRef.current = data ?? null
    const integration = data?.integration
    const isEdition = !!integration

    form.reset()
    if (integration) {
      form.setFieldValue('apiKey', integration.apiKey || '')
      form.setFieldValue('code', integration.code || '')
      form.setFieldValue('environment', integration.environment)
      form.setFieldValue('lookupEnabled', !!integration.lookupEnabled)
      form.setFieldValue('name', integration.name || '')
    } else if (isSandbox) {
      form.setFieldValue('environment', FonoaEnvironmentEnum.Test)
    }

    void formDialogOpeningDialog
      .open({
        title: translate(
          isEdition ? 'text_658461066530343fe1808cd9' : 'text_17978894606153t754oibhqe',
          { name: integration?.name },
        ),
        description: translate(
          isEdition ? 'text_179788946061510173t5gu3f' : 'text_1797889460615ocxio9narov',
        ),
        children: (
          <div className="flex flex-col gap-6 p-6">
            <InvalidApiKeyAlert ref={invalidApiKeyRef} />

            <NameAndCodeGroup
              form={form}
              fields={{ name: 'name', code: 'code' }}
              disableAutoGenerateCode={isEdition}
              nameProps={{
                label: translate('text_6584550dc4cec7adf861504d'),
                placeholder: translate('text_6584550dc4cec7adf861504f'),
              }}
              codeProps={{
                label: translate('text_6584550dc4cec7adf8615051'),
                placeholder: translate('text_6584550dc4cec7adf8615053'),
              }}
            />

            <form.AppField name="apiKey">
              {(field) => (
                <field.TextInputField
                  label={translate('text_645d071272418a14c1c76a77')}
                  placeholder={translate('text_645d071272418a14c1c76a83')}
                />
              )}
            </form.AppField>

            <form.AppField
              name="environment"
              listeners={{
                // A key works in one environment only: a new environment needs a new key.
                onChange: ({ value: environment }) => {
                  const editedIntegration = dataRef.current?.integration

                  if (!editedIntegration) return

                  const apiKey = form.getFieldValue('apiKey')
                  const isSavedEnvironment = environment === editedIntegration.environment

                  if (!isSavedEnvironment && apiKey === editedIntegration.apiKey) {
                    form.setFieldValue('apiKey', '')
                  } else if (isSavedEnvironment && !apiKey) {
                    form.setFieldValue('apiKey', editedIntegration.apiKey || '')
                  }
                },
              }}
            >
              {(field) => (
                <field.ComboBoxField
                  PopperProps={{ displayInDialog: true }}
                  disableClearable
                  sortValues={false}
                  virtualized={false}
                  label={translate('text_1795434241689u9e37d7nlyt')}
                  placeholder={translate('text_179313239486959hb2v39qfq')}
                  data={[
                    {
                      value: FonoaEnvironmentEnum.Test,
                      label: translate('text_1797889460615hapjqhgk82s'),
                    },
                    {
                      value: FonoaEnvironmentEnum.Production,
                      label: translate('text_17954342416893m90kxj9h0j'),
                      description: isSandbox
                        ? translate('text_1797889460615peklxsldnr9')
                        : undefined,
                      disabled: isSandbox,
                    },
                  ]}
                />
              )}
            </form.AppField>

            <form.AppField name="lookupEnabled">
              {(field) => (
                <field.SwitchField
                  label={translate('text_1797889460615s2d9qv8hwbg')}
                  subLabel={translate('text_1797889460615zqzov9k6n1u')}
                />
              )}
            </form.AppField>
          </div>
        ),
        closeOnError: false,
        onError: onNetworkError,
        onEntered: focusFirstInput,
        mainAction: (
          <form.AppForm>
            <form.SubmitButton>
              {translate(
                isEdition ? 'text_664c732c264d7eed1c74fdaa' : 'text_17978894606153t754oibhqe',
              )}
            </form.SubmitButton>
          </form.AppForm>
        ),
        form: dialogFormProps(ADD_FONOA_FORM_ID, form),
        canOpenDialog: isEdition && canDeleteIntegration && !!data?.deleteDialogCallback,
        openDialogText: translate('text_65845f35d7d69c3ab4793dad'),
        otherDialogProps: {
          title: translate('text_658461066530343fe1808cd7', { name: integration?.name }),
          description: translate('text_1797889460615ikvsm7obqqu'),
          actionText: translate('text_645d071272418a14c1c76a81'),
          colorVariant: 'danger',
          closeOnError: false,
          onError: onNetworkError,
          onAction: async () => {
            if (!integration) return

            await destroyIntegration(integration.id, data?.deleteDialogCallback)
          },
        },
      })
      .then((response) => {
        if (response.reason === 'close' || response.reason === 'open-other-dialog') {
          form.reset()
          dataRef.current = null
          invalidApiKeyRef.current?.setShow(false)
        }
      })
  }

  return { openAddFonoaDialog }
}
