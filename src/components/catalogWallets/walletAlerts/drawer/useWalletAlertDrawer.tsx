import { gql } from '@apollo/client'
import { AnyFormApi, revalidateLogic, StandardSchemaV1Issue } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { useRef } from 'react'

import { setThresholdErrors, THRESHOLD_ERROR_MESSAGES } from '~/components/alerts/utils'
import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { CODE_FORMAT_ERROR } from '~/components/catalogWallets/drawer/validationSchema'
import { WalletAlertWallet } from '~/components/catalogWallets/walletAlerts/types'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import {
  addToast,
  hasDefinedGQLError,
  isSilencedGQLError,
  onNetworkError,
} from '~/core/apolloClient'
import { applyExistingCodeError, EXISTING_CODE_FIELD_ERRORS } from '~/core/form/existingCodeError'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useNavigate } from '~/core/router'
import {
  LagoApiError,
  useCreateContractWalletAlertMutation,
  useCreatePlanWalletAlertMutation,
  useUpdateContractWalletAlertMutation,
  useUpdatePlanWalletAlertMutation,
  WalletAlertForDrawerFragment,
  WalletAlertTypeEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { mapFromApiToForm, mapFromFormToApi } from './mappers'
import {
  WALLET_ALERT_FORM_DEFAULTS,
  walletAlertFormSchema,
  WalletAlertFormValues,
} from './validationSchema'
import { WalletAlertDrawerContent } from './WalletAlertDrawerContent'

gql`
  fragment WalletAlertForDrawer on WalletAlert {
    id
    name
    code
    alertType
    thresholds {
      code
      recurring
      value
      notifyOn
    }
  }

  mutation createPlanWalletAlert($input: CreatePlanWalletAlertInput!) {
    createPlanWalletAlert(input: $input) {
      id
    }
  }

  mutation updatePlanWalletAlert($input: UpdatePlanWalletAlertInput!) {
    updatePlanWalletAlert(input: $input) {
      id
      ...WalletAlertForDrawer
    }
  }

  mutation createContractWalletAlert($input: CreateContractWalletAlertInput!) {
    createContractWalletAlert(input: $input) {
      id
    }
  }

  mutation updateContractWalletAlert($input: UpdateContractWalletAlertInput!) {
    updateContractWalletAlert(input: $input) {
      id
      ...WalletAlertForDrawer
    }
  }
`

const WALLET_ALERT_FORM_ID = 'wallet-alert-drawer-form'

export const WALLET_ALERT_DRAWER_SUBMIT_TEST_ID = 'wallet-alert-drawer-submit'

const GENERIC_ERROR = 'text_622f7a3dc32ce100c46a5154'
const WALLET_THRESHOLD_ERROR_MESSAGES = {
  ...THRESHOLD_ERROR_MESSAGES,
  [LagoApiError.ValueIsInvalid]: 'text_1798547015983p8w4xdg3wyz',
}
const SILENT_ERROR_DETAILS = [
  LagoApiError.ValueAlreadyExist,
  ...Object.keys(WALLET_THRESHOLD_ERROR_MESSAGES),
]
const MUTATION_CONTEXT = { silentErrorDetails: SILENT_ERROR_DETAILS }
const UPDATE_MUTATION_CONTEXT = { ...MUTATION_CONTEXT, silentErrorCodes: [LagoApiError.NotFound] }

type WalletAlertDrawerProps = { wallet: WalletAlertWallet } & (
  | { alert: WalletAlertForDrawerFragment; usedAlertTypes?: never }
  | { alert?: never; usedAlertTypes: WalletAlertTypeEnum[] }
)

type MutationOutcome = {
  errors: readonly GraphQLFormattedError[] | undefined
  alertId?: string
}

type SubmitContext = {
  wallet: WalletAlertWallet
  values: WalletAlertFormValues
  formApi: AnyFormApi
  isSameSession: () => boolean
}

const applyFieldErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
): boolean => {
  if (hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
    applyExistingCodeError(formApi)
    scrollToFirstInputError(WALLET_ALERT_FORM_ID, EXISTING_CODE_FIELD_ERRORS)
    return true
  }

  if (hasDefinedGQLError('ValueIsInvalid', errors, 'code')) {
    const fields: Record<string, StandardSchemaV1Issue[]> = {
      code: [{ message: CODE_FORMAT_ERROR, path: ['code'] }],
    }

    formApi.setErrorMap({ onDynamic: { form: fields, fields } })
    scrollToFirstInputError(WALLET_ALERT_FORM_ID, fields)
    return true
  }

  return setThresholdErrors(formApi, errors, WALLET_THRESHOLD_ERROR_MESSAGES)
}

const applyMutationErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
  isSameSession: boolean,
): boolean => {
  if (isSameSession && applyFieldErrors(formApi, errors)) return true

  const isSilenced = isSilencedGQLError({
    extensions: errors?.[0]?.extensions,
    silentErrorCodes: [],
    silentErrorDetails: SILENT_ERROR_DETAILS,
  })

  if (!isSilenced) return false

  addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
  return true
}

export const useWalletAlertDrawer = (): {
  openDrawer: (props: WalletAlertDrawerProps) => void
} => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const drawer = useFormDrawer()
  const openContextRef = useRef<WalletAlertDrawerProps | null>(null)

  const [createPlanAlert] = useCreatePlanWalletAlertMutation({
    refetchQueries: ['getPlanWalletAlertsForSection', 'getPlanWalletAlertsCountForNav'],
    context: MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [updatePlanAlert] = useUpdatePlanWalletAlertMutation({
    context: UPDATE_MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [createContractAlert] = useCreateContractWalletAlertMutation({
    refetchQueries: ['getContractWalletAlertsForSection', 'getContractWalletAlertsCountForNav'],
    context: MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [updateContractAlert] = useUpdateContractWalletAlertMutation({
    context: UPDATE_MUTATION_CONTEXT,
    onError: onNetworkError,
  })

  const createAlert = async (
    { owner, walletId, currency }: WalletAlertWallet,
    values: WalletAlertFormValues,
    alertType: WalletAlertTypeEnum,
  ): Promise<MutationOutcome> => {
    const fields = { ...mapFromFormToApi(values, currency), code: values.code.trim(), alertType }

    if (owner === 'contract') {
      const { data, errors } = await createContractAlert({
        variables: { input: { contractWalletId: walletId, ...fields } },
      })

      return { errors, alertId: data?.createContractWalletAlert?.id }
    }

    const { data, errors } = await createPlanAlert({
      variables: { input: { planWalletId: walletId, ...fields } },
    })

    return { errors, alertId: data?.createPlanWalletAlert?.id }
  }

  const updateAlert = async (
    { owner, currency }: WalletAlertWallet,
    id: string,
    values: WalletAlertFormValues,
  ): Promise<MutationOutcome> => {
    const variables = { input: { id, ...mapFromFormToApi(values, currency) } }

    if (owner === 'contract') {
      const { data, errors } = await updateContractAlert({ variables })

      return { errors, alertId: data?.updateContractWalletAlert?.id }
    }

    const { data, errors } = await updatePlanAlert({ variables })

    return { errors, alertId: data?.updatePlanWalletAlert?.id }
  }

  const resetDrawerState = (): void => {
    openContextRef.current = null
    form.reset(WALLET_ALERT_FORM_DEFAULTS)
  }

  const closeDrawer = (): void => {
    drawer.close()
    resetDrawerState()
  }

  const submitUpdate = async (
    id: string,
    { wallet, values, formApi, isSameSession }: SubmitContext,
  ): Promise<void> => {
    const { errors, alertId } = await updateAlert(wallet, id, values)

    if (hasDefinedGQLError('NotFound', errors, 'alert')) {
      addToast({ severity: 'danger', translateKey: 'text_1737477631498hwm4np3kbnd' })
      if (isSameSession()) closeDrawer()
      return
    }

    if (applyMutationErrors(formApi, errors, isSameSession())) return

    if (hasDefinedGQLError('NotFound', errors)) {
      addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
      return
    }

    if (!alertId) return

    addToast({ severity: 'success', translateKey: 'text_1746623860224qwhtxyuophr' })
    if (isSameSession()) closeDrawer()
  }

  const submitCreate = async (
    alertType: WalletAlertTypeEnum,
    { wallet, values, formApi, isSameSession }: SubmitContext,
  ): Promise<void> => {
    const { errors, alertId } = await createAlert(wallet, values, alertType)

    if (applyMutationErrors(formApi, errors, isSameSession())) return

    if (!alertId) return

    addToast({ severity: 'success', translateKey: 'text_1746611635509ov7jepx55bz' })

    if (!isSameSession()) return

    const { owner, parentId, walletId } = wallet

    closeDrawer()
    navigate(WALLET_DETAILS_CONFIG[owner].buildWalletAlertPath({ parentId, walletId, alertId }))
  }

  const form = useAppForm({
    defaultValues: WALLET_ALERT_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: walletAlertFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(WALLET_ALERT_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi }) => {
      const openContext = openContextRef.current

      if (!openContext || !value.alertType) return

      const submitContext: SubmitContext = {
        wallet: openContext.wallet,
        values: value,
        formApi,
        isSameSession: () => openContextRef.current === openContext,
      }

      if (openContext.alert) {
        await submitUpdate(openContext.alert.id, submitContext)
        return
      }

      await submitCreate(value.alertType, submitContext)
    },
  })

  const openDrawer = (props: WalletAlertDrawerProps): void => {
    const { wallet, alert, usedAlertTypes = [] } = props

    openContextRef.current = props
    form.reset(alert ? mapFromApiToForm(alert, wallet.currency) : WALLET_ALERT_FORM_DEFAULTS, {
      keepDefaultValues: true,
    })

    void drawer.open({
      title: translate(alert ? 'text_1798639779908mlca3gh9zz1' : 'text_1798639779908hw7f5b85mmm'),
      form: { id: WALLET_ALERT_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: resetDrawerState,
      children: (
        <WalletAlertDrawerContent
          form={form}
          isEdition={!!alert}
          currency={wallet.currency}
          usedAlertTypes={usedAlertTypes}
        />
      ),
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest={WALLET_ALERT_DRAWER_SUBMIT_TEST_ID}>
            {translate(alert ? 'text_17295436903260tlyb1gp1i7' : 'text_1747917472538el8fg31n3i8')}
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openDrawer }
}
