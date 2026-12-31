import { gql } from '@apollo/client'
import { AnyFormApi, revalidateLogic, StandardSchemaV1Issue } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { ReactNode, useCallback, useEffect, useMemo, useState } from 'react'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { deriveWalletScopeOptions } from '~/components/catalogWallets/walletScope'
import { WALLET_SCOPE_LIST_TEST_ID } from '~/components/catalogWallets/WalletScopeFields'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { useCreateMore } from '~/components/drawers/createMore/useCreateMore'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import { applyExistingCodeError, EXISTING_CODE_FIELD_ERRORS } from '~/core/form/existingCodeError'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useNavigate } from '~/core/router'
import {
  ContractWalletForWalletDrawerFragment,
  CurrencyEnum,
  LagoApiError,
  PlanWalletForWalletDrawerFragment,
  TaxForTaxesSelectorSectionFragmentDoc,
  useCreateContractWalletMutation,
  useCreatePlanWalletMutation,
  useGetContractWalletDrawerScopeOptionsQuery,
  useGetPlanWalletDrawerScopeOptionsQuery,
  useUpdateContractWalletMutation,
  useUpdatePlanWalletMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  mapFromApiToForm,
  mapFromFormToCreateContractInput,
  mapFromFormToCreateInput,
  mapFromFormToUpdateContractInput,
  mapFromFormToUpdateInput,
} from './mappers'
import {
  CODE_FORMAT_ERROR,
  PRIORITY_RANGE_ERROR,
  ScopeRowErrors,
  TOP_UP_MIN_ABOVE_MAX_ERROR,
  WALLET_FORM_DEFAULTS,
  walletFormSchema,
  WalletFormValues,
} from './validationSchema'
import { WalletDrawerContent } from './WalletDrawerContent'

gql`
  fragment PlanWalletForWalletDrawer on PlanWallet {
    id
    name
    code
    priority
    taxApplication
    topUpMinAmountCents
    topUpMaxAmountCents
    scope {
      type
      feeTypes
      productCode
      productFilterCodes
      withProductFilters
    }
    taxes {
      id
      ...TaxForTaxesSelectorSection
    }
  }

  query getPlanWalletDrawerScopeOptions($planId: ID!, $limit: Int) {
    planAppliedRateCards(planId: $planId, limit: $limit) {
      collection {
        id
        product {
          id
          name
          code
          invoiceDisplayName
          productType
          productCategory {
            id
            name
            code
            invoiceDisplayName
          }
        }
        rateCard {
          id
          productFilter {
            id
            name
            code
            invoiceDisplayName
          }
        }
      }
    }
  }

  fragment ContractWalletForWalletDrawer on ContractWallet {
    id
    name
    code
    priority
    taxApplication
    topUpMinAmountCents
    topUpMaxAmountCents
    scope {
      type
      feeTypes
      productCode
      productFilterCodes
      withProductFilters
    }
    taxes {
      id
      ...TaxForTaxesSelectorSection
    }
  }

  query getContractWalletDrawerScopeOptions($contractId: ID!, $limit: Int) {
    contractAppliedRateCards(contractId: $contractId, limit: $limit) {
      collection {
        id
        product {
          id
          name
          code
          invoiceDisplayName
          productType
          productCategory {
            id
            name
            code
            invoiceDisplayName
          }
        }
        rateCard {
          id
          productFilter {
            id
            name
            code
            invoiceDisplayName
          }
        }
      }
    }
  }

  mutation createPlanWallet($input: CreatePlanWalletInput!) {
    createPlanWallet(input: $input) {
      id
    }
  }

  mutation updatePlanWallet($input: UpdatePlanWalletInput!) {
    updatePlanWallet(input: $input) {
      id
      ...PlanWalletForWalletDrawer
    }
  }

  mutation createContractWallet($input: CreateContractWalletInput!) {
    createContractWallet(input: $input) {
      id
    }
  }

  mutation updateContractWallet($input: UpdateContractWalletInput!) {
    updateContractWallet(input: $input) {
      id
      ...ContractWalletForWalletDrawer
    }
  }

  ${TaxForTaxesSelectorSectionFragmentDoc}
`

const WALLET_FORM_ID = 'wallet-drawer-form'

export const WALLET_DRAWER_SUBMIT_TEST_ID = 'wallet-drawer-submit'

const SCOPE_OPTIONS_LIMIT = 99999
const PLAN_WALLETS_REFETCH_QUERIES = [
  'getPlanWalletsForWalletsSection',
  'getPlanWalletsCountForOverviewNav',
]
const CONTRACT_WALLETS_REFETCH_QUERIES = [
  'getContractWalletsForWalletsSection',
  'getContractWalletsCountForOverviewNav',
]
const SILENT_ERROR_CODES = [
  LagoApiError.ValueAlreadyExist,
  LagoApiError.PlanLocked,
  LagoApiError.ValueIsOutOfRange,
  LagoApiError.ValueIsInvalid,
  LagoApiError.ValueIsMandatory,
  LagoApiError.ProductNotFound,
  LagoApiError.ProductFilterNotFound,
]
const MUTATION_CONTEXT = { silentErrorDetails: SILENT_ERROR_CODES }
const UPDATE_MUTATION_CONTEXT = { ...MUTATION_CONTEXT, silentErrorCodes: [LagoApiError.NotFound] }

const WALLET_NOT_FOUND_TOAST = 'text_1798024002955qtfbuqc0824'

const PLAN_LOCKED_ERROR = 'text_1797929926974bcdchojr3a4'
const GENERIC_ERROR = 'text_622f7a3dc32ce100c46a5154'
const SCOPE_ERROR_PATH = /^scope\[(\d+)\]/

const FIELD_ERRORS: Array<{
  key: string
  code: keyof typeof LagoApiError
  field: string
  message: string
}> = [
  { key: 'code', code: 'PlanLocked', field: 'code', message: PLAN_LOCKED_ERROR },
  { key: 'code', code: 'ValueIsInvalid', field: 'code', message: CODE_FORMAT_ERROR },
  { key: 'priority', code: 'ValueIsOutOfRange', field: 'priority', message: PRIORITY_RANGE_ERROR },
  {
    key: 'topUpMinAmountCents',
    code: 'ValueIsOutOfRange',
    field: 'topUpMinAmount',
    message: TOP_UP_MIN_ABOVE_MAX_ERROR,
  },
  {
    key: 'topUpMaxAmountCents',
    code: 'ValueIsOutOfRange',
    field: 'topUpMinAmount',
    message: TOP_UP_MIN_ABOVE_MAX_ERROR,
  },
]

export type WalletDrawerProps =
  | {
      owner: 'plan'
      planId: string
      currency: CurrencyEnum
      isCodeLocked: boolean
      wallet?: PlanWalletForWalletDrawerFragment
    }
  | {
      owner: 'contract'
      contractId: string
      currency: CurrencyEnum
      wallet?: ContractWalletForWalletDrawerFragment
    }

type MutationOutcome = {
  errors: readonly GraphQLFormattedError[] | undefined
  isNotFound: boolean
  walletId?: string
}

const getParentId = (context: WalletDrawerProps): string =>
  context.owner === 'plan' ? context.planId : context.contractId

const isCodeLockedInDrawer = (context: WalletDrawerProps): boolean => {
  if (!context.wallet) return false
  if (context.owner === 'plan') return context.isCodeLocked

  return true
}

const getErrorDetails = (
  errors: readonly GraphQLFormattedError[] | undefined,
): Array<[string, unknown]> => {
  const details = errors?.[0]?.extensions?.details

  if (!details || typeof details !== 'object') return []

  return Object.entries(details)
}

const isSilencedError = (errors: readonly GraphQLFormattedError[] | undefined): boolean =>
  getErrorDetails(errors).some(
    ([, codes]) => Array.isArray(codes) && SILENT_ERROR_CODES.some((code) => codes.includes(code)),
  )

const applyFieldErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
): boolean => {
  const fields: Record<string, StandardSchemaV1Issue[]> = {}

  FIELD_ERRORS.forEach(({ key, code, field, message }) => {
    if (!fields[field] && hasDefinedGQLError(code, errors, key)) {
      fields[field] = [{ message, path: [field] }]
    }
  })

  if (!Object.keys(fields).length) return false

  formApi.setErrorMap({ onDynamic: { form: fields, fields } })
  scrollToFirstInputError(WALLET_FORM_ID, fields)

  return true
}

const getScopeRowErrors = (errors: readonly GraphQLFormattedError[] | undefined): number[] =>
  getErrorDetails(errors).flatMap(([key]) => {
    const match = SCOPE_ERROR_PATH.exec(key)

    return match ? [Number(match[1])] : []
  })

export const useWalletDrawer = (): {
  openDrawer: (props: WalletDrawerProps) => void
} => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const drawer = useFormDrawer()
  const { update: updateDrawer } = drawer
  const { createMoreControl, isCreateMoreEnabled, resetCreateMore, resetSignal, notifyReset } =
    useCreateMore()
  const [openContext, setOpenContext] = useState<WalletDrawerProps | null>(null)
  const [scopeRowErrors, setScopeRowErrors] = useState<ScopeRowErrors | null>(null)

  const planId = openContext?.owner === 'plan' ? openContext.planId : ''
  const contractId = openContext?.owner === 'contract' ? openContext.contractId : ''

  const { data: planScopeOptionsData, loading: planScopeOptionsLoading } =
    useGetPlanWalletDrawerScopeOptionsQuery({
      variables: { planId, limit: SCOPE_OPTIONS_LIMIT },
      skip: !planId,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })
  const { data: contractScopeOptionsData, loading: contractScopeOptionsLoading } =
    useGetContractWalletDrawerScopeOptionsQuery({
      variables: { contractId, limit: SCOPE_OPTIONS_LIMIT },
      skip: !contractId,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const [createPlanWallet] = useCreatePlanWalletMutation({
    refetchQueries: PLAN_WALLETS_REFETCH_QUERIES,
    context: MUTATION_CONTEXT,
  })
  const [updatePlanWallet] = useUpdatePlanWalletMutation({
    context: UPDATE_MUTATION_CONTEXT,
  })
  const [createContractWallet] = useCreateContractWalletMutation({
    refetchQueries: CONTRACT_WALLETS_REFETCH_QUERIES,
    context: MUTATION_CONTEXT,
  })
  const [updateContractWallet] = useUpdateContractWalletMutation({
    context: UPDATE_MUTATION_CONTEXT,
  })

  const isScopeOptionsLoading =
    (planScopeOptionsLoading && !planScopeOptionsData) ||
    (contractScopeOptionsLoading && !contractScopeOptionsData)
  const isDataReady = !!openContext && !isScopeOptionsLoading

  const scopeOptions = useMemo(
    () =>
      deriveWalletScopeOptions(
        (contractId
          ? contractScopeOptionsData?.contractAppliedRateCards.collection
          : planScopeOptionsData?.planAppliedRateCards.collection) ?? [],
      ),
    [contractId, contractScopeOptionsData, planScopeOptionsData],
  )

  const updateWallet = async (
    context: WalletDrawerProps,
    values: WalletFormValues,
  ): Promise<MutationOutcome> => {
    if (context.owner === 'contract' && context.wallet) {
      const { data, errors } = await updateContractWallet({
        variables: {
          input: mapFromFormToUpdateContractInput(values, {
            id: context.wallet.id,
            currency: context.currency,
          }),
        },
      })

      return {
        errors,
        isNotFound: !!hasDefinedGQLError('NotFound', errors, 'contractWallet'),
        walletId: data?.updateContractWallet?.id,
      }
    }

    if (context.owner === 'plan' && context.wallet) {
      const { data, errors } = await updatePlanWallet({
        variables: {
          input: mapFromFormToUpdateInput(values, {
            id: context.wallet.id,
            currency: context.currency,
            isCodeLocked: context.isCodeLocked,
          }),
        },
      })

      return {
        errors,
        isNotFound: !!hasDefinedGQLError('NotFound', errors, 'planWallet'),
        walletId: data?.updatePlanWallet?.id,
      }
    }

    return { errors: undefined, isNotFound: false }
  }

  const createWallet = async (
    context: WalletDrawerProps,
    values: WalletFormValues,
  ): Promise<MutationOutcome> => {
    if (context.owner === 'contract') {
      const { data, errors } = await createContractWallet({
        variables: {
          input: mapFromFormToCreateContractInput(values, {
            contractId: context.contractId,
            currency: context.currency,
          }),
        },
      })

      return { errors, isNotFound: false, walletId: data?.createContractWallet?.id }
    }

    const { data, errors } = await createPlanWallet({
      variables: {
        input: mapFromFormToCreateInput(values, {
          planId: context.planId,
          currency: context.currency,
        }),
      },
    })

    return { errors, isNotFound: false, walletId: data?.createPlanWallet?.id }
  }

  const applyMutationErrors = (
    formApi: AnyFormApi,
    errors: readonly GraphQLFormattedError[] | undefined,
  ): boolean => {
    if (hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
      applyExistingCodeError(formApi)
      scrollToFirstInputError(WALLET_FORM_ID, EXISTING_CODE_FIELD_ERRORS)
      return true
    }

    const rowErrors = getScopeRowErrors(errors)

    if (rowErrors.length) {
      setScopeRowErrors({ scope: formApi.state.values.scope, rows: rowErrors })
      requestAnimationFrame(() =>
        document
          .querySelector(`#${WALLET_FORM_ID} [data-test="${WALLET_SCOPE_LIST_TEST_ID}"]`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      )
      return true
    }

    if (applyFieldErrors(formApi, errors)) return true

    if (!isSilencedError(errors)) return false

    addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
    return true
  }

  const form = useAppForm({
    defaultValues: WALLET_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: walletFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(WALLET_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi }) => {
      if (!openContext || !isDataReady) return

      setScopeRowErrors(null)

      if (openContext.wallet) {
        const { errors, isNotFound, walletId } = await updateWallet(openContext, value)

        if (isNotFound) {
          addToast({ severity: 'danger', translateKey: WALLET_NOT_FOUND_TOAST })
          closeDrawer()
          return
        }

        if (applyMutationErrors(formApi, errors)) return

        if (hasDefinedGQLError('NotFound', errors)) {
          addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
          return
        }

        if (!walletId) return

        addToast({ severity: 'success', translateKey: 'text_6560809d38fb9de88d8a549c' })
        closeDrawer()
        return
      }

      const { errors, walletId } = await createWallet(openContext, value)

      if (applyMutationErrors(formApi, errors)) return

      if (!walletId) return

      addToast({ severity: 'success', translateKey: 'text_17979299269745dshzsyzjsc' })

      if (isCreateMoreEnabled()) {
        form.reset(WALLET_FORM_DEFAULTS)
        notifyReset()
        return
      }

      closeDrawer()
      navigate(
        WALLET_DETAILS_CONFIG[openContext.owner].buildWalletPath({
          parentId: getParentId(openContext),
          walletId,
        }),
      )
    },
  })

  const renderChildren = useCallback(
    (context: WalletDrawerProps, isReady: boolean): ReactNode => (
      <CreateMoreResetBoundary resetSignal={context.wallet ? undefined : resetSignal}>
        <WalletDrawerContent
          form={form}
          isEdition={!!context.wallet}
          currency={context.currency}
          isCodeLocked={isCodeLockedInDrawer(context)}
          isTaxApplicationLocked={context.owner === 'contract' && !!context.wallet}
          isDataReady={isReady}
          scopeOptions={scopeOptions}
          scopeRowErrors={scopeRowErrors}
        />
      </CreateMoreResetBoundary>
    ),
    [form, resetSignal, scopeOptions, scopeRowErrors],
  )

  const renderMainAction = useCallback(
    (context: WalletDrawerProps, isReady: boolean): ReactNode => (
      <form.AppForm>
        <form.SubmitButton disabled={!isReady} dataTest={WALLET_DRAWER_SUBMIT_TEST_ID}>
          {translate(
            context.wallet ? 'text_17295436903260tlyb1gp1i7' : 'text_6560809c38fb9de88d8a505e',
          )}
        </form.SubmitButton>
      </form.AppForm>
    ),
    [form, translate],
  )

  useEffect(() => {
    if (!openContext) return

    updateDrawer({
      children: renderChildren(openContext, isDataReady),
      mainAction: renderMainAction(openContext, isDataReady),
    })
  }, [openContext, isDataReady, renderChildren, renderMainAction, updateDrawer])

  const resetDrawerState = (): void => {
    form.reset(WALLET_FORM_DEFAULTS)
    setScopeRowErrors(null)
    setOpenContext(null)
  }

  const closeDrawer = (): void => {
    drawer.close()
    resetDrawerState()
  }

  const openDrawer = (props: WalletDrawerProps): void => {
    setOpenContext(props)
    setScopeRowErrors(null)
    resetCreateMore()
    form.reset(
      props.wallet ? mapFromApiToForm(props.wallet, props.currency) : WALLET_FORM_DEFAULTS,
      { keepDefaultValues: true },
    )

    void drawer.open({
      title: translate(
        props.wallet ? 'text_62e161ceb87c201025388aa2' : 'text_62d175066d2dbf1d50bc9382',
      ),
      form: { id: WALLET_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: resetDrawerState,
      secondaryAction: props.wallet ? undefined : createMoreControl,
      children: renderChildren(props, false),
      mainAction: renderMainAction(props, false),
    })
  }

  return { openDrawer }
}
