import { gql } from '@apollo/client'
import { AnyFormApi, revalidateLogic, StandardSchemaV1Issue } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react'

import { PRIORITY_RANGE_ERROR } from '~/components/catalogWallets/drawer/validationSchema'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { useCreateMore } from '~/components/drawers/createMore/useCreateMore'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast, hasDefinedGQLError, onNetworkError } from '~/core/apolloClient'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { generateUuid } from '~/core/utils/generateUuid'
import { CurrencyEnum, LagoApiError, useTopUpContractWalletMutation } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { mapFromTopUpFormToInput } from './mappers'
import { TopUpContractWalletDrawerContent } from './TopUpContractWalletDrawerContent'
import {
  CREDIT_AMOUNT_POSITIVE_ERROR,
  EXTERNAL_ID_TOO_LONG_ERROR,
  TOP_UP_FORM_DEFAULTS,
  topUpFormSchema,
  TopUpFormValues,
} from './validationSchema'

gql`
  mutation topUpContractWallet($input: TopUpContractWalletInput!) {
    topUpContractWallet(input: $input) {
      id
    }
  }
`

const TOP_UP_FORM_ID = 'top-up-contract-wallet-drawer-form'

export const TOP_UP_DRAWER_SUBMIT_TEST_ID = 'top-up-drawer-submit'

const TOP_UP_REFETCH_QUERIES = [
  'getContractWalletsForWalletsSection',
  'getContractWalletForDetails',
  'getContractWalletTransactionsForTransactionsSection',
]
const SILENT_ERROR_CODES = [
  LagoApiError.AmountBelowMinimum,
  LagoApiError.AmountAboveMaximum,
  LagoApiError.ValueIsInvalid,
  LagoApiError.ValueIsMandatory,
  LagoApiError.ValueAlreadyExists,
  LagoApiError.ValueIsTooLong,
]
const MUTATION_CONTEXT = {
  silentErrorCodes: [LagoApiError.NotFound],
  silentErrorDetails: SILENT_ERROR_CODES,
}

const EXTERNAL_ID_ALREADY_USED_ERROR = 'text_1798451693524p8novjmux8b'
const EARLIER_ATTEMPT_ERROR = 'text_1798467195188bsr41jl9emw'
const GENERIC_ERROR = 'text_622f7a3dc32ce100c46a5154'
const WALLET_NOT_FOUND_TOAST = 'text_1798024002955qtfbuqc0824'

export type TopUpContractWalletDrawerProps = {
  walletId: string
  currency: CurrencyEnum
  topUpMinAmountCents?: string | number | null
  topUpMaxAmountCents?: string | number | null
}

const hasDetailError = (errors: readonly GraphQLFormattedError[] | undefined): boolean => {
  const details = errors?.[0]?.extensions?.details

  if (!details || typeof details !== 'object') return false

  return Object.values(details).some(
    (codes) => Array.isArray(codes) && SILENT_ERROR_CODES.some((code) => codes.includes(code)),
  )
}

const getFieldErrors = (
  values: TopUpFormValues,
  errors: readonly GraphQLFormattedError[] | undefined,
): Record<string, StandardSchemaV1Issue[]> => {
  const fields: Record<string, StandardSchemaV1Issue[]> = {}

  if (
    hasDefinedGQLError('ValueIsInvalid', errors, 'creditAmount') ||
    hasDefinedGQLError('ValueIsMandatory', errors, 'creditAmount')
  ) {
    fields.creditAmount = [{ message: CREDIT_AMOUNT_POSITIVE_ERROR, path: ['creditAmount'] }]
  }

  if (hasDefinedGQLError('ValueIsInvalid', errors, 'priority')) {
    fields.priority = [{ message: PRIORITY_RANGE_ERROR, path: ['priority'] }]
  }

  if (values.externalId.trim()) {
    if (hasDefinedGQLError('ValueAlreadyExists', errors, 'externalId')) {
      fields.externalId = [{ message: EXTERNAL_ID_ALREADY_USED_ERROR, path: ['externalId'] }]
    } else if (hasDefinedGQLError('ValueIsTooLong', errors, 'externalId')) {
      fields.externalId = [{ message: EXTERNAL_ID_TOO_LONG_ERROR, path: ['externalId'] }]
    }
  }

  return fields
}

const isLimitError = (errors: readonly GraphQLFormattedError[] | undefined): boolean =>
  !!hasDefinedGQLError('AmountBelowMinimum', errors, 'purchaseAmountCents') ||
  !!hasDefinedGQLError('AmountAboveMaximum', errors, 'purchaseAmountCents')

export const useTopUpContractWalletDrawer = (): {
  openDrawer: (props: TopUpContractWalletDrawerProps) => void
} => {
  const { translate } = useInternationalization()
  const drawer = useFormDrawer()
  const { update: updateDrawer } = drawer
  const { createMoreControl, isCreateMoreEnabled, resetCreateMore, resetSignal, notifyReset } =
    useCreateMore()
  const [openContext, setOpenContext] = useState<TopUpContractWalletDrawerProps | null>(null)
  const [limitErrorPurchaseAmount, setLimitErrorPurchaseAmount] = useState<
    TopUpFormValues['purchaseAmount'] | null
  >(null)
  const generatedExternalIdRef = useRef('')

  const [topUpContractWallet] = useTopUpContractWalletMutation({
    refetchQueries: TOP_UP_REFETCH_QUERIES,
    context: MUTATION_CONTEXT,
    onError: onNetworkError,
  })

  const applyMutationErrors = (
    formApi: AnyFormApi,
    values: TopUpFormValues,
    errors: readonly GraphQLFormattedError[] | undefined,
  ): boolean => {
    if (isLimitError(errors)) {
      setLimitErrorPurchaseAmount(values.purchaseAmount)
      return true
    }

    const fields = getFieldErrors(values, errors)

    if (Object.keys(fields).length) {
      formApi.setErrorMap({ onDynamic: { form: fields, fields } })
      scrollToFirstInputError(TOP_UP_FORM_ID, fields)
      return true
    }

    if (!hasDetailError(errors)) return false

    const isGeneratedExternalIdUsed = hasDefinedGQLError('ValueAlreadyExists', errors, 'externalId')

    addToast({
      severity: 'danger',
      translateKey: isGeneratedExternalIdUsed ? EARLIER_ATTEMPT_ERROR : GENERIC_ERROR,
    })
    return true
  }

  const resetFormSession = (): void => {
    form.reset(TOP_UP_FORM_DEFAULTS)
    setLimitErrorPurchaseAmount(null)
    generatedExternalIdRef.current = generateUuid()
  }

  const form = useAppForm({
    defaultValues: TOP_UP_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: topUpFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(TOP_UP_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi }) => {
      if (!openContext) return

      const generatedExternalId = generatedExternalIdRef.current
      const { data, errors } = await topUpContractWallet({
        variables: {
          input: mapFromTopUpFormToInput(value, {
            walletId: openContext.walletId,
            currency: openContext.currency,
            generatedExternalId,
          }),
        },
      })

      // A new id means the drawer was closed, and maybe reopened, while the request was pending.
      const isSameSession = generatedExternalIdRef.current === generatedExternalId

      if (hasDefinedGQLError('NotFound', errors, 'contractWallet')) {
        addToast({ severity: 'danger', translateKey: WALLET_NOT_FOUND_TOAST })
        if (isSameSession) closeDrawer()
        return
      }

      if (!isSameSession && hasDetailError(errors)) {
        addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
        return
      }

      if (applyMutationErrors(formApi, value, errors)) return

      if (!data?.topUpContractWallet) return

      addToast({ severity: 'success', translateKey: 'text_17984516935241d1hxez55z4' })

      if (!isSameSession) return

      if (isCreateMoreEnabled()) {
        resetFormSession()
        notifyReset()
        return
      }

      closeDrawer()
    },
  })

  const renderChildren = useCallback(
    (
      context: TopUpContractWalletDrawerProps,
      limitErrorAmount: typeof limitErrorPurchaseAmount,
    ) => (
      <CreateMoreResetBoundary resetSignal={resetSignal}>
        <TopUpContractWalletDrawerContent
          form={form}
          currency={context.currency}
          topUpMinAmountCents={context.topUpMinAmountCents}
          topUpMaxAmountCents={context.topUpMaxAmountCents}
          limitErrorPurchaseAmount={limitErrorAmount}
        />
      </CreateMoreResetBoundary>
    ),
    [form, resetSignal],
  )

  const mainAction: ReactNode = (
    <form.AppForm>
      <form.SubmitButton dataTest={TOP_UP_DRAWER_SUBMIT_TEST_ID}>
        {translate('text_1741103892833yi7redcuhoc')}
      </form.SubmitButton>
    </form.AppForm>
  )

  useEffect(() => {
    if (!openContext) return

    updateDrawer({ children: renderChildren(openContext, limitErrorPurchaseAmount) })
  }, [openContext, limitErrorPurchaseAmount, renderChildren, updateDrawer])

  const resetDrawerState = (): void => {
    resetFormSession()
    setOpenContext(null)
  }

  const closeDrawer = (): void => {
    drawer.close()
    resetDrawerState()
  }

  const openDrawer = (props: TopUpContractWalletDrawerProps): void => {
    setOpenContext(props)
    resetCreateMore()
    resetFormSession()

    void drawer.open({
      title: translate('text_1741103892833yi7redcuhoc'),
      form: { id: TOP_UP_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: resetDrawerState,
      secondaryAction: createMoreControl,
      children: renderChildren(props, null),
      mainAction,
    })
  }

  return { openDrawer }
}
