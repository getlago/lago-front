import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'
import { generatePath } from 'react-router'
import { z } from 'zod'

import { useFormDialogOpeningDialog } from '~/components/dialogs/FormDialogOpeningDialog'
import { DialogResult } from '~/components/dialogs/types'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { useDeleteStripeIntegrationDialog } from '~/components/settings/integrations/DeleteStripeIntegrationDialog'
import {
  applySandboxCredentialsError,
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_STRIPE_TEST_KEYS_MESSAGE,
} from '~/components/settings/integrations/sandboxCredentialsError'
import { addToast } from '~/core/apolloClient'
import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { STRIPE_INTEGRATION_DETAILS_ROUTE, useNavigate } from '~/core/router'
import {
  AddStripePaymentProviderInput,
  AddStripeProviderDialogFragment,
  FeatureFlagEnum,
  LagoApiError,
  PremiumIntegrationTypeEnum,
  StripeIntegrationDetailsFragmentDoc,
  useAddStripeApiKeyMutation,
  useGetProviderByCodeForStripeLazyQuery,
  useUpdateStripeApiKeyMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'

import { IntegrationConnectionHeader } from './IntegrationConnectionHeader'

gql`
  fragment AddStripeProviderDialog on StripeProvider {
    id
    name
    code
    secretKey
    supports3ds
    requireTermsOfServiceConsent
    invoiceInStripe
    sellerProfile
  }

  query getProviderByCodeForStripe($code: String) {
    paymentProvider(code: $code) {
      ... on StripeProvider {
        id
      }
      ... on GocardlessProvider {
        id
      }
      ... on FlutterwaveProvider {
        id
      }
      ... on WhopProvider {
        id
      }
      ... on CashfreeProvider {
        id
      }
      ... on AdyenProvider {
        id
      }
      ... on MoneyhashProvider {
        id
      }
    }
  }

  mutation addStripeApiKey($input: AddStripePaymentProviderInput!) {
    addStripePaymentProvider(input: $input) {
      id
      ...AddStripeProviderDialog
      ...StripeIntegrationDetails
    }
  }

  mutation updateStripeApiKey($input: UpdateStripePaymentProviderInput!) {
    updateStripePaymentProvider(input: $input) {
      id
      ...AddStripeProviderDialog
      ...StripeIntegrationDetails
    }
  }

  ${StripeIntegrationDetailsFragmentDoc}
`

const ADD_STRIPE_FORM_ID = 'form-add-stripe-integration'

type OpenAddStripeDialogData = {
  provider?: AddStripeProviderDialogFragment
  deleteCallback?: () => void
}

const defaultFormValues: AddStripePaymentProviderInput = {
  name: '',
  code: '',
  secretKey: '',
  supports3ds: false,
  requireTermsOfServiceConsent: false,
  invoiceInStripe: false,
  sellerProfile: '',
}

const validationSchema = z.object({
  name: z.string(),
  code: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  secretKey: z.string().min(1, { message: 'text_624ea7c29103fd010732ab7d' }),
  supports3ds: z.boolean().optional(),
  requireTermsOfServiceConsent: z.boolean().optional(),
  invoiceInStripe: z.boolean(),
  sellerProfile: z.string().optional(),
})

export const useAddStripeDialog = () => {
  const formDialogOpeningDialog = useFormDialogOpeningDialog()
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const { hasFeatureFlag, hasOrganizationPremiumAddon } = useOrganizationInfos()
  // Stripe only gets the invoices of the product catalog.
  const canInvoiceInStripe = hasFeatureFlag(FeatureFlagEnum.ProductCatalog)
  const { getDeleteStripeIntegrationDialogProps } = useDeleteStripeIntegrationDialog()

  const isStorefrontEnabled = hasOrganizationPremiumAddon(
    PremiumIntegrationTypeEnum.AgentStorefront,
  )

  const dataRef = useRef<OpenAddStripeDialogData | null>(null)
  const successRef = useRef(false)

  const [addApiKey] = useAddStripeApiKeyMutation({
    context: SANDBOX_CREDENTIALS_ERROR_CONTEXT,
    onCompleted({ addStripePaymentProvider }) {
      if (addStripePaymentProvider?.id) {
        successRef.current = true
        navigate(
          generatePath(STRIPE_INTEGRATION_DETAILS_ROUTE, {
            integrationId: addStripePaymentProvider.id,
            integrationGroup: IntegrationsTabsOptionsEnum.Lago,
          }),
        )

        addToast({
          message: translate('text_62b1edddbf5f461ab9712743'),
          severity: 'success',
        })
      }
    },
  })

  const [updateApiKey] = useUpdateStripeApiKeyMutation({
    context: SANDBOX_CREDENTIALS_ERROR_CONTEXT,
    onCompleted({ updateStripePaymentProvider }) {
      if (updateStripePaymentProvider?.id) {
        successRef.current = true
        addToast({
          message: translate('text_62b1edddbf5f461ab97126f6'),
          severity: 'success',
        })
      }
    },
  })

  const [getStripeProviderByCode] = useGetProviderByCodeForStripeLazyQuery()

  const form = useAppForm({
    defaultValues: defaultFormValues,
    validationLogic: revalidateLogic(),
    validators: {
      onDynamic: validationSchema,
    },
    onSubmit: async ({ value, formApi }) => {
      const stripeProvider = dataRef.current?.provider
      const isEdition = !!stripeProvider

      const res = await getStripeProviderByCode({
        context: { silentErrorCodes: [LagoApiError.NotFound] },
        variables: {
          code: value.code,
        },
      })
      const isNotAllowedToMutate =
        (!!res.data?.paymentProvider?.id && !isEdition) ||
        (isEdition &&
          !!res.data?.paymentProvider?.id &&
          res.data?.paymentProvider?.id !== stripeProvider?.id)

      if (isNotAllowedToMutate) {
        applyExistingCodeError(formApi)
        return
      }

      const { secretKey, sellerProfile, ...values } = value
      const rest = isStorefrontEnabled ? { ...values, sellerProfile } : values
      const credentialInput = secretKey === (stripeProvider?.secretKey || '') ? {} : { secretKey }

      await applySandboxCredentialsError({
        formApi,
        field: 'secretKey',
        message: SANDBOX_STRIPE_TEST_KEYS_MESSAGE,
        mutate: () =>
          isEdition
            ? updateApiKey({
                variables: {
                  input: {
                    ...rest,
                    ...credentialInput,
                    id: stripeProvider?.id || '',
                  },
                },
              })
            : addApiKey({
                variables: {
                  input: { ...rest, secretKey },
                },
              }),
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

  const openAddStripeDialog = (data?: OpenAddStripeDialogData) => {
    dataRef.current = data ?? null
    const stripeProvider = data?.provider
    const isEdition = !!stripeProvider

    form.reset()
    if (stripeProvider) {
      form.setFieldValue('name', stripeProvider.name || '')
      form.setFieldValue('code', stripeProvider.code || '')
      form.setFieldValue('secretKey', stripeProvider.secretKey || '')
      form.setFieldValue('supports3ds', stripeProvider.supports3ds || false)
      form.setFieldValue(
        'requireTermsOfServiceConsent',
        stripeProvider.requireTermsOfServiceConsent || false,
      )
      form.setFieldValue('invoiceInStripe', stripeProvider.invoiceInStripe)
      form.setFieldValue('sellerProfile', stripeProvider.sellerProfile || '')
    }

    formDialogOpeningDialog
      .open({
        title: translate(
          isEdition ? 'text_658461066530343fe1808cd9' : 'text_6584550dc4cec7adf8615049',
          {
            name: stripeProvider?.name,
          },
        ),
        description: translate(
          isEdition ? 'text_6584697bc905b246e70e5528' : 'text_6584550dc4cec7adf861504b',
        ),
        children: (
          <div className="flex flex-col gap-6 p-8">
            <IntegrationConnectionHeader
              form={form}
              fields={{ name: 'name', code: 'code' }}
              isEdition={isEdition}
            />

            <form.AppField name="secretKey">
              {(field) => (
                <field.TextInputField
                  label={translate('text_62b1edddbf5f461ab9712748')}
                  placeholder={translate('text_62b1edddbf5f461ab9712756')}
                />
              )}
            </form.AppField>

            <form.AppField name="supports3ds">
              {(field) => (
                <field.SwitchField
                  label={translate('text_1764107468210ibi78qsrukx')}
                  subLabel={translate('text_1764107468210lbhkj5no1vh')}
                />
              )}
            </form.AppField>

            <form.AppField name="requireTermsOfServiceConsent">
              {(field) => (
                <field.SwitchField
                  label={translate('text_1784801513985pk4c5o9i14q')}
                  subLabel={translate('text_1784801513985p5jt63f9cnp')}
                />
              )}
            </form.AppField>

            {canInvoiceInStripe && (
              <form.AppField name="invoiceInStripe">
                {(field) => (
                  <field.SwitchField
                    label={translate('text_1798651489625m2qudx20nwa')}
                    subLabel={translate('text_1798651489626fd9p0diwy63')}
                  />
                )}
              </form.AppField>
            )}

            {isStorefrontEnabled && (
              <form.AppField name="sellerProfile">
                {(field) => (
                  <field.TextInputField
                    isOptional
                    label={translate('text_1795096449973mbkfov6tzw0')}
                    helperText={translate('text_1795096449973kpxr8rjzq1b')}
                  />
                )}
              </form.AppField>
            )}
          </div>
        ),
        closeOnError: false,
        onEntered: focusFirstInput,
        mainAction: (
          <form.AppForm>
            <form.SubmitButton>
              {translate(
                isEdition ? 'text_62b1edddbf5f461ab9712769' : 'text_62b1edddbf5f461ab9712773',
              )}
            </form.SubmitButton>
          </form.AppForm>
        ),
        form: {
          id: ADD_STRIPE_FORM_ID,
          submit: handleSubmit,
        },
        canOpenDialog: isEdition,
        openDialogText: translate('text_65845f35d7d69c3ab4793dad'),
        otherDialogProps: getDeleteStripeIntegrationDialogProps({
          provider: stripeProvider ?? null,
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

  return { openAddStripeDialog }
}
