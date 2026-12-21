import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { useRef } from 'react'
import { z } from 'zod'

import { Typography } from '~/components/designSystem/Typography'
import { useCentralizedDialog } from '~/components/dialogs/CentralizedDialog'
import { useFormDialog } from '~/components/dialogs/FormDialog'
import { DialogResult } from '~/components/dialogs/types'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import {
  notifySandboxCredentialsError,
  SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE,
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_FLUTTERWAVE_TEST_KEYS_MESSAGE,
  SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
  SANDBOX_STRIPE_TEST_KEYS_MESSAGE,
  SANDBOX_WHOP_CREDENTIALS_MESSAGE,
} from '~/components/settings/integrations/sandboxCredentialsError'
import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { ADYEN_SUCCESS_LINK_SPEC_URL } from '~/core/constants/externalUrls'
import { zodRequiredUrl } from '~/formValidation/zodCustoms'
import {
  AdyenForCreateAndEditSuccessRedirectUrlFragment,
  CashfreeForCreateAndEditSuccessRedirectUrlFragment,
  FlutterwaveForCreateAndEditSuccessRedirectUrlFragment,
  GocardlessForCreateAndEditSuccessRedirectUrlFragment,
  LagoApiError,
  MoneyhashForCreateAndEditSuccessRedirectUrlFragment,
  StripeForCreateAndEditSuccessRedirectUrlFragment,
  useUpdateAdyenPaymentProviderMutation,
  useUpdateCashfreePaymentProviderMutation,
  useUpdateFlutterwavePaymentProviderSuccessRedirectUrlMutation,
  useUpdateGocardlessPaymentProviderMutation,
  useUpdateMoneyhashPaymentProviderMutation,
  useUpdateStripePaymentProviderMutation,
  useUpdateWhopPaymentProviderSuccessRedirectUrlMutation,
  WhopForCreateAndEditSuccessRedirectUrlFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

gql`
  fragment AdyenForCreateAndEditSuccessRedirectUrl on AdyenProvider {
    id
    successRedirectUrl
  }

  fragment CashfreeForCreateAndEditSuccessRedirectUrl on CashfreeProvider {
    id
    successRedirectUrl
  }

  fragment FlutterwaveForCreateAndEditSuccessRedirectUrl on FlutterwaveProvider {
    id
    successRedirectUrl
  }

  fragment gocardlessForCreateAndEditSuccessRedirectUrl on GocardlessProvider {
    id
    successRedirectUrl
  }

  fragment StripeForCreateAndEditSuccessRedirectUrl on StripeProvider {
    id
    successRedirectUrl
  }

  fragment MoneyhashForCreateAndEditSuccessRedirectUrl on MoneyhashProvider {
    id
    flowId
    successRedirectUrl
  }

  fragment WhopForCreateAndEditSuccessRedirectUrl on WhopProvider {
    id
    successRedirectUrl
  }

  mutation updateAdyenPaymentProvider($input: UpdateAdyenPaymentProviderInput!) {
    updateAdyenPaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }

  mutation updateCashfreePaymentProvider($input: UpdateCashfreePaymentProviderInput!) {
    updateCashfreePaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }

  mutation updateFlutterwavePaymentProviderSuccessRedirectUrl(
    $input: UpdateFlutterwavePaymentProviderInput!
  ) {
    updateFlutterwavePaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }

  mutation updateGocardlessPaymentProvider($input: UpdateGocardlessPaymentProviderInput!) {
    updateGocardlessPaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }

  mutation updateStripePaymentProvider($input: UpdateStripePaymentProviderInput!) {
    updateStripePaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }

  mutation updateMoneyhashPaymentProvider($input: UpdateMoneyhashPaymentProviderInput!) {
    updateMoneyhashPaymentProvider(input: $input) {
      id
      flowId
    }
  }

  mutation updateWhopPaymentProviderSuccessRedirectUrl($input: UpdateWhopPaymentProviderInput!) {
    updateWhopPaymentProvider(input: $input) {
      id
      successRedirectUrl
    }
  }
`

const SUCCESS_REDIRECT_URL_FORM_ID = 'success-redirect-url-form'

const SuccessRedirectUrlProviderType = {
  Adyen: 'Adyen',
  Stripe: 'Stripe',
  GoCardless: 'GoCardless',
  Cashfree: 'Cashfree',
  Flutterwave: 'Flutterwave',
  Moneyhash: 'Moneyhash',
  Whop: 'Whop',
} as const

type SuccessRedirectUrlProviderTypeKey = keyof typeof SuccessRedirectUrlProviderType

type SuccessRedirectUrlProviderFragment =
  | AdyenForCreateAndEditSuccessRedirectUrlFragment
  | CashfreeForCreateAndEditSuccessRedirectUrlFragment
  | FlutterwaveForCreateAndEditSuccessRedirectUrlFragment
  | GocardlessForCreateAndEditSuccessRedirectUrlFragment
  | StripeForCreateAndEditSuccessRedirectUrlFragment
  | MoneyhashForCreateAndEditSuccessRedirectUrlFragment
  | WhopForCreateAndEditSuccessRedirectUrlFragment

type AddEditSuccessRedirectUrlDialogData = {
  mode: 'Add' | 'Edit'
  type: SuccessRedirectUrlProviderTypeKey
  provider?: SuccessRedirectUrlProviderFragment | null
}

type DeleteSuccessRedirectUrlDialogData = {
  type: SuccessRedirectUrlProviderTypeKey
  provider?: SuccessRedirectUrlProviderFragment | null
}

type MutationResult = {
  errors?: readonly GraphQLFormattedError[] | null
  data?: Record<string, unknown> | null | undefined
}

const SANDBOX_REFUSAL_MESSAGES: Partial<Record<SuccessRedirectUrlProviderTypeKey, string>> = {
  Adyen: SANDBOX_ADYEN_TEST_ENVIRONMENT_MESSAGE,
  Stripe: SANDBOX_STRIPE_TEST_KEYS_MESSAGE,
  GoCardless: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
  Flutterwave: SANDBOX_FLUTTERWAVE_TEST_KEYS_MESSAGE,
  Moneyhash: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
  Whop: SANDBOX_WHOP_CREDENTIALS_MESSAGE,
}

const useSuccessRedirectUrlMutations = () => {
  const mutationOptions = {
    context: {
      ...SANDBOX_CREDENTIALS_ERROR_CONTEXT,
      silentErrorDetails: [LagoApiError.UrlIsInvalid],
    },
  }
  const [updateAdyenProvider] = useUpdateAdyenPaymentProviderMutation(mutationOptions)
  const [updateCashfreeProvider] = useUpdateCashfreePaymentProviderMutation(mutationOptions)
  const [updateFlutterwaveProvider] =
    useUpdateFlutterwavePaymentProviderSuccessRedirectUrlMutation(mutationOptions)
  const [updateGocardlessProvider] = useUpdateGocardlessPaymentProviderMutation(mutationOptions)
  const [updateStripeProvider] = useUpdateStripePaymentProviderMutation(mutationOptions)
  const [updateMoneyhashProvider] = useUpdateMoneyhashPaymentProviderMutation(mutationOptions)
  const [updateWhopProvider] =
    useUpdateWhopPaymentProviderSuccessRedirectUrlMutation(mutationOptions)

  const sendUpdate = ({
    type,
    id,
    successRedirectUrl,
  }: {
    type: SuccessRedirectUrlProviderTypeKey
    id: string
    successRedirectUrl: string | null
  }): Promise<MutationResult> => {
    const input = { id, successRedirectUrl }

    switch (type) {
      case SuccessRedirectUrlProviderType.Adyen:
        return updateAdyenProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.Stripe:
        return updateStripeProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.GoCardless:
        return updateGocardlessProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.Cashfree:
        return updateCashfreeProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.Flutterwave:
        return updateFlutterwaveProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.Moneyhash:
        return updateMoneyhashProvider({ variables: { input } })
      case SuccessRedirectUrlProviderType.Whop:
        return updateWhopProvider({ variables: { input } })
    }
  }

  const submit = (params: Parameters<typeof sendUpdate>[0]): Promise<MutationResult> =>
    notifySandboxCredentialsError({
      message: SANDBOX_REFUSAL_MESSAGES[params.type],
      mutate: () => sendUpdate(params),
    })

  return { submit }
}

const HELPER_TEXT_KEYS: Partial<Record<SuccessRedirectUrlProviderTypeKey, string>> = {
  Adyen: 'text_65367cb78324b77fcb6af2e9',
  Whop: 'text_1797739464178ctf5vjb1jzy',
}

const URL_INVALID_MESSAGE_KEYS: Partial<Record<SuccessRedirectUrlProviderTypeKey, string>> = {
  Whop: 'text_17977386231587zpu3bb9rjl',
}

const validationSchema = z.object({
  successRedirectUrl: z.string().trim().pipe(zodRequiredUrl),
})

type FormValues = { successRedirectUrl: string }

const initialValues: FormValues = { successRedirectUrl: '' }

export const useAddEditSuccessRedirectUrlDialog = () => {
  const formDialog = useFormDialog()
  const { translate } = useInternationalization()
  const { submit } = useSuccessRedirectUrlMutations()
  const dataRef = useRef<AddEditSuccessRedirectUrlDialogData | null>(null)
  const successRef = useRef(false)

  const form = useAppForm({
    defaultValues: initialValues,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: validationSchema },
    onSubmit: async ({ value, formApi }) => {
      const currentData = dataRef.current

      if (!currentData) return

      const res = await submit({
        type: currentData.type,
        id: currentData.provider?.id ?? '',
        successRedirectUrl: value.successRedirectUrl.trim(),
      })

      if (res.errors) {
        if (hasDefinedGQLError('UrlIsInvalid', res.errors ?? undefined)) {
          const message =
            currentData.type === SuccessRedirectUrlProviderType.Adyen
              ? translate('text_65367cb78324b77fcb6af2eb', { href: ADYEN_SUCCESS_LINK_SPEC_URL })
              : translate(
                  URL_INVALID_MESSAGE_KEYS[currentData.type] ?? 'text_6538d6f6c43ecb00706e6ab6',
                )

          formApi.setErrorMap({
            onDynamic: {
              fields: {
                successRedirectUrl: {
                  message,
                  path: ['successRedirectUrl'],
                },
              },
            },
          })
        }
        return
      }

      successRef.current = true
      addToast({
        message: translate(
          currentData.mode === 'Add'
            ? 'text_65367cb78324b77fcb6af261'
            : 'text_65367cb78324b77fcb6af28f',
        ),
        severity: 'success',
      })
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

  const openAddEditSuccessRedirectUrlDialog = (data: AddEditSuccessRedirectUrlDialogData) => {
    dataRef.current = data

    form.reset()
    form.setFieldValue('successRedirectUrl', data.provider?.successRedirectUrl ?? '')

    const helperTextKey = HELPER_TEXT_KEYS[data.type] ?? 'text_6538d6c00f753e0085cbd4ba'

    formDialog
      .open({
        title: translate(
          data.mode === 'Edit' ? 'text_65367cb78324b77fcb6af216' : 'text_65367cb78324b77fcb6af1b4',
        ),
        description: translate('text_65367cb78324b77fcb6af224', {
          connectionName: data.type,
        }),
        closeOnError: false,
        onEntered: focusFirstInput,
        children: (
          <div className="p-8">
            <form.AppField name="successRedirectUrl">
              {(field) => (
                <field.TextInputField
                  label={translate('text_65367cb78324b77fcb6af1c6')}
                  placeholder={translate('text_65367cb78324b77fcb6af1d0')}
                  helperText={
                    <Typography
                      variant="caption"
                      color="grey600"
                      html={translate(helperTextKey, { href: ADYEN_SUCCESS_LINK_SPEC_URL })}
                    />
                  }
                />
              )}
            </form.AppField>
          </div>
        ),
        mainAction: (
          <form.AppForm>
            <form.SubmitButton>
              {translate(
                data.mode === 'Edit'
                  ? 'text_65367cb78324b77fcb6af249'
                  : 'text_65367cb78324b77fcb6af1ec',
              )}
            </form.SubmitButton>
          </form.AppForm>
        ),
        form: {
          id: SUCCESS_REDIRECT_URL_FORM_ID,
          submit: handleSubmit,
        },
      })
      .then((response) => {
        if (response.reason === 'close') {
          form.reset()
          dataRef.current = null
        }
      })
  }

  return { openAddEditSuccessRedirectUrlDialog }
}

export const useDeleteSuccessRedirectUrlDialog = () => {
  const centralizedDialog = useCentralizedDialog()
  const { translate } = useInternationalization()
  const { submit } = useSuccessRedirectUrlMutations()

  const openDeleteSuccessRedirectUrlDialog = (data: DeleteSuccessRedirectUrlDialogData) => {
    centralizedDialog.open({
      title: translate('text_65367cb78324b77fcb6af200'),
      description: translate('text_65367cb78324b77fcb6af218', {
        connectionName: data.type,
      }),
      colorVariant: 'danger',
      actionText: translate('text_65367cb78324b77fcb6af255'),
      onAction: async () => {
        const res = await submit({
          type: data.type,
          id: data.provider?.id ?? '',
          successRedirectUrl: null,
        })

        if (!res.errors) {
          addToast({
            message: translate('text_65367cb78324b77fcb6af2c1'),
            severity: 'success',
          })
        }
      },
    })
  }

  return { openDeleteSuccessRedirectUrlDialog }
}
