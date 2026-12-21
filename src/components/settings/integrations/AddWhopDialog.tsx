import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'
import { generatePath } from 'react-router'
import { z } from 'zod'

import { dialogFormProps } from '~/components/dialogs/dialogFormProps'
import { useFormDialogOpeningDialog } from '~/components/dialogs/FormDialogOpeningDialog'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import { useDeleteWhopIntegrationDialog } from '~/components/settings/integrations/DeleteWhopIntegrationDialog'
import {
  applySandboxCredentialsError,
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_WHOP_CREDENTIALS_MESSAGE,
} from '~/components/settings/integrations/sandboxCredentialsError'
import { addToast, onNetworkError } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useNavigate, WHOP_INTEGRATION_DETAILS_ROUTE } from '~/core/router'
import { zodOptionalUrl } from '~/formValidation/zodCustoms'
import {
  LagoApiError,
  useAddWhopPaymentProviderMutation,
  useGetProviderByCodeForWhopLazyQuery,
  useUpdateWhopPaymentProviderMutation,
  WhopIntegrationDetailsFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { usePermissions } from '~/hooks/usePermissions'
import { useSandbox } from '~/hooks/useSandbox'

gql`
  fragment AddWhopProviderDialog on WhopProvider {
    id
    name
    code
    apiKey
    accountId
    sandbox
    successRedirectUrl
  }

  query getProviderByCodeForWhop($code: String) {
    paymentProvider(code: $code) {
      ... on WhopProvider {
        id
      }
      ... on FlutterwaveProvider {
        id
      }
      ... on CashfreeProvider {
        id
      }
      ... on GocardlessProvider {
        id
      }
      ... on AdyenProvider {
        id
      }
      ... on StripeProvider {
        id
      }
      ... on MoneyhashProvider {
        id
      }
    }
  }

  mutation addWhopPaymentProvider($input: AddWhopPaymentProviderInput!) {
    addWhopPaymentProvider(input: $input) {
      id
      ...AddWhopProviderDialog
    }
  }

  mutation updateWhopPaymentProvider($input: UpdateWhopPaymentProviderInput!) {
    updateWhopPaymentProvider(input: $input) {
      id
      ...AddWhopProviderDialog
    }
  }
`

const ADD_WHOP_FORM_ID = 'form-add-whop-integration'

export const WHOP_NAME_INPUT_TEST_ID = 'whop-name-input'
export const WHOP_CODE_INPUT_TEST_ID = 'whop-code-input'
export const WHOP_API_KEY_INPUT_TEST_ID = 'whop-api-key-input'
export const WHOP_ACCOUNT_ID_INPUT_TEST_ID = 'whop-account-id-input'
export const WHOP_SANDBOX_SWITCH_TEST_ID = 'whop-sandbox-switch'
export const WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID = 'whop-success-redirect-url-input'

type AddWhopFormValues = {
  name: string
  code: string
  apiKey: string
  accountId: string
  sandbox: boolean
  successRedirectUrl: string
}

const defaultFormValues: AddWhopFormValues = {
  name: '',
  code: '',
  apiKey: '',
  accountId: '',
  sandbox: false,
  successRedirectUrl: '',
}

const validationSchema = z.object({
  name: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  code: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  apiKey: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  accountId: z
    .string()
    .min(1, { message: 'text_624ea7c29103fd010732ab7d' })
    .regex(/^biz_\w+$/, { message: 'text_17972336557950wy2fk94nve' }),
  sandbox: z.boolean(),
  successRedirectUrl: z
    .string()
    .trim()
    .pipe(zodOptionalUrl)
    .refine(
      (value) => !z.url().safeParse(value).success || /^https:\/\//i.test(value),
      'text_17977386231587zpu3bb9rjl',
    ),
})

type OpenAddWhopDialogData = {
  provider?: WhopIntegrationDetailsFragment
  deleteCallback?: () => void
}

export const useAddWhopDialog = () => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const formDialogOpeningDialog = useFormDialogOpeningDialog()
  const { isSandbox } = useSandbox()
  const { hasPermissions } = usePermissions()
  const canDeleteIntegration = hasPermissions(['organizationIntegrationsDelete'])
  const { getDeleteWhopIntegrationDialogProps } = useDeleteWhopIntegrationDialog()

  const dataRef = useRef<OpenAddWhopDialogData | null>(null)

  const [addWhopProvider] = useAddWhopPaymentProviderMutation({
    context: SANDBOX_CREDENTIALS_ERROR_CONTEXT,
    onCompleted(data) {
      if (data?.addWhopPaymentProvider) {
        addToast({
          severity: 'success',
          translateKey: 'text_1796937915768m90cylhrbvr',
        })
        navigate(
          generatePath(WHOP_INTEGRATION_DETAILS_ROUTE, {
            integrationId: data.addWhopPaymentProvider.id,
            integrationGroup: IntegrationsTabsOptionsEnum.Community,
          }),
        )
      }
    },
  })

  const [updateWhopProvider] = useUpdateWhopPaymentProviderMutation({
    context: SANDBOX_CREDENTIALS_ERROR_CONTEXT,
    onCompleted(data) {
      if (data?.updateWhopPaymentProvider) {
        addToast({
          severity: 'success',
          translateKey: 'text_1796937915768z75alv500r7',
        })
      }
    },
  })

  const [getProviderByCode] = useGetProviderByCodeForWhopLazyQuery()

  const form = useAppForm({
    defaultValues: defaultFormValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: validationSchema,
    },
    onSubmitInvalid({ formApi }) {
      scrollToFirstInputError(ADD_WHOP_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    // A failure is thrown so the submit is not marked successful and the dialog stays open
    onSubmit: async ({ value, formApi }) => {
      const whopProvider = dataRef.current?.provider
      const isEdition = !!whopProvider
      const { name, code, apiKey, accountId, sandbox } = value
      const successRedirectUrl = value.successRedirectUrl.trim()
      // The API only returns a masked key, so an untouched one is not sent back
      const credentialInput = apiKey === (whopProvider?.apiKey || '') ? {} : { apiKey }

      const res = await getProviderByCode({
        context: { silentErrorCodes: [LagoApiError.NotFound] },
        variables: {
          code,
        },
      })
      const isNotAllowedToMutate =
        (!!res.data?.paymentProvider?.id && !isEdition) ||
        (isEdition &&
          !!res.data?.paymentProvider?.id &&
          res.data?.paymentProvider?.id !== whopProvider?.id)

      if (isNotAllowedToMutate) {
        applyExistingCodeError(formApi)
        throw new Error('Code already used')
      }

      const result = await applySandboxCredentialsError({
        formApi,
        field: 'apiKey',
        message: SANDBOX_WHOP_CREDENTIALS_MESSAGE,
        mutate: () =>
          isEdition
            ? updateWhopProvider({
                variables: {
                  input: {
                    id: whopProvider?.id || '',
                    name,
                    code,
                    ...credentialInput,
                    successRedirectUrl: successRedirectUrl || null,
                  },
                },
              })
            : addWhopProvider({
                variables: {
                  input: {
                    name,
                    code,
                    apiKey,
                    accountId,
                    sandbox,
                    successRedirectUrl: successRedirectUrl || undefined,
                  },
                },
              }),
      })

      if (result.errors?.length || !result.data) {
        throw new Error('Whop connection refused')
      }
    },
  })

  const openAddWhopDialog = (data?: OpenAddWhopDialogData) => {
    dataRef.current = data ?? null
    const whopProvider = data?.provider
    const isEdition = !!whopProvider

    form.reset()
    if (whopProvider) {
      form.setFieldValue('name', whopProvider.name || '')
      form.setFieldValue('code', whopProvider.code || '')
      form.setFieldValue('apiKey', whopProvider.apiKey || '')
      form.setFieldValue('accountId', whopProvider.accountId || '')
      form.setFieldValue('sandbox', whopProvider.sandbox)
      form.setFieldValue('successRedirectUrl', whopProvider.successRedirectUrl || '')
    } else {
      form.setFieldValue('sandbox', isSandbox)
    }

    formDialogOpeningDialog
      .open({
        title: translate(
          isEdition ? 'text_1796937915768snxkm0q1kp8' : 'text_179693791576820e0vtjbvot',
        ),
        description: translate('text_1796937915768fwco1g82h2u'),
        children: (
          <div className="flex flex-col gap-6 p-8">
            <NameAndCodeGroup
              form={form}
              fields={{ name: 'name', code: 'code' }}
              disableAutoGenerateCode={isEdition}
              nameProps={{
                label: translate('text_6584550dc4cec7adf861504d'),
                placeholder: translate('text_6584550dc4cec7adf861504f'),
                inputProps: { 'data-test': WHOP_NAME_INPUT_TEST_ID },
              }}
              codeProps={{
                label: translate('text_6584550dc4cec7adf8615051'),
                placeholder: translate('text_6584550dc4cec7adf8615053'),
                inputProps: { 'data-test': WHOP_CODE_INPUT_TEST_ID },
              }}
            />
            <form.AppField name="apiKey">
              {(field) => (
                <field.TextInputField
                  label={translate('text_17969379157683bz2be1ez61')}
                  placeholder={translate('text_1796937915768cno9ieaprhz')}
                  helperText={translate('text_1796938627014g2xm4wdvusv')}
                  inputProps={{ 'data-test': WHOP_API_KEY_INPUT_TEST_ID }}
                />
              )}
            </form.AppField>
            <form.AppField name="accountId">
              {(field) => (
                <field.TextInputField
                  disabled={isEdition}
                  label={translate('text_1796937915768z05p20y4xtl')}
                  placeholder={translate('text_1796937915768vwf1tyvpmtm')}
                  inputProps={{ 'data-test': WHOP_ACCOUNT_ID_INPUT_TEST_ID }}
                />
              )}
            </form.AppField>
            <form.AppField name="sandbox">
              {(field) => (
                <field.SwitchField
                  dataTest={WHOP_SANDBOX_SWITCH_TEST_ID}
                  disabled={isEdition || isSandbox}
                  label={translate('text_1796937915768airxwxwbg10')}
                  subLabel={translate('text_1796937915768t2nedgx30ez')}
                />
              )}
            </form.AppField>
            <form.AppField name="successRedirectUrl">
              {(field) => (
                <field.TextInputField
                  label={translate('text_65367cb78324b77fcb6af21c')}
                  placeholder={translate('text_1733303818769298k0fvsgcz')}
                  inputProps={{ 'data-test': WHOP_SUCCESS_REDIRECT_URL_INPUT_TEST_ID }}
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
                isEdition ? 'text_65845f35d7d69c3ab4793dac' : 'text_179693791576820e0vtjbvot',
              )}
            </form.SubmitButton>
          </form.AppForm>
        ),
        form: dialogFormProps(ADD_WHOP_FORM_ID, form),
        canOpenDialog: isEdition && canDeleteIntegration,
        openDialogText: translate('text_65845f35d7d69c3ab4793dad'),
        otherDialogProps: getDeleteWhopIntegrationDialogProps({
          provider: whopProvider ?? null,
          callback: data?.deleteCallback,
        }),
      })
      .then((response) => {
        if (response.reason === 'close' || response.reason === 'open-other-dialog') {
          form.reset()
          dataRef.current = null
        }
      })
  }

  return { openAddWhopDialog }
}
