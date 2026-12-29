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
import { applyExistingCodeError } from '~/core/form/existingCodeError'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { useNavigate } from '~/core/router'
import {
  CurrencyEnum,
  LagoApiError,
  PlanWalletForWalletDrawerFragment,
  TaxForTaxesSelectorSectionFragmentDoc,
  useCreatePlanWalletMutation,
  useGetPlanWalletDrawerScopeOptionsQuery,
  useUpdatePlanWalletMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { mapFromApiToForm, mapFromFormToCreateInput, mapFromFormToUpdateInput } from './mappers'
import {
  CODE_FORMAT_ERROR,
  PRIORITY_RANGE_ERROR,
  ScopeRowErrors,
  TOP_UP_MIN_ABOVE_MAX_ERROR,
  WALLET_FORM_DEFAULTS,
  walletFormSchema,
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

  ${TaxForTaxesSelectorSectionFragmentDoc}
`

const WALLET_FORM_ID = 'wallet-drawer-form'

export const WALLET_DRAWER_SUBMIT_TEST_ID = 'wallet-drawer-submit'

const SCOPE_OPTIONS_LIMIT = 99999
const PLAN_WALLETS_REFETCH_QUERIES = [
  'getPlanWalletsForWalletsSection',
  'getPlanWalletsCountForOverviewNav',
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

export type WalletDrawerProps = {
  owner: 'plan'
  planId: string
  currency: CurrencyEnum
  isCodeLocked: boolean
  wallet?: PlanWalletForWalletDrawerFragment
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

  const planId = openContext?.planId ?? ''

  const { data: scopeOptionsData, loading: scopeOptionsLoading } =
    useGetPlanWalletDrawerScopeOptionsQuery({
      variables: { planId, limit: SCOPE_OPTIONS_LIMIT },
      skip: !planId,
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const [createPlanWallet] = useCreatePlanWalletMutation({
    refetchQueries: PLAN_WALLETS_REFETCH_QUERIES,
    context: MUTATION_CONTEXT,
  })
  const [updatePlanWallet] = useUpdatePlanWalletMutation({
    context: MUTATION_CONTEXT,
  })

  const isDataReady = !!openContext && !(scopeOptionsLoading && !scopeOptionsData)

  const scopeOptions = useMemo(
    () => deriveWalletScopeOptions(scopeOptionsData?.planAppliedRateCards.collection ?? []),
    [scopeOptionsData],
  )

  const applyMutationErrors = (
    formApi: AnyFormApi,
    errors: readonly GraphQLFormattedError[] | undefined,
  ): boolean => {
    if (hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
      applyExistingCodeError(formApi)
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

      const { wallet, currency, isCodeLocked } = openContext

      if (wallet) {
        const { data, errors } = await updatePlanWallet({
          variables: {
            input: mapFromFormToUpdateInput(value, { id: wallet.id, currency, isCodeLocked }),
          },
        })

        if (hasDefinedGQLError('NotFound', errors, 'planWallet')) {
          closeDrawer()
          return
        }

        if (applyMutationErrors(formApi, errors)) return

        if (!data?.updatePlanWallet) return

        addToast({ severity: 'success', translateKey: 'text_6560809d38fb9de88d8a549c' })
        closeDrawer()
        return
      }

      const { data, errors } = await createPlanWallet({
        variables: {
          input: mapFromFormToCreateInput(value, { planId: openContext.planId, currency }),
        },
      })

      if (applyMutationErrors(formApi, errors)) return

      if (!data?.createPlanWallet) return

      addToast({ severity: 'success', translateKey: 'text_17979299269745dshzsyzjsc' })

      if (isCreateMoreEnabled()) {
        form.reset(WALLET_FORM_DEFAULTS)
        notifyReset()
        return
      }

      closeDrawer()
      navigate(
        WALLET_DETAILS_CONFIG.plan.buildWalletPath({
          parentId: openContext.planId,
          walletId: data.createPlanWallet.id,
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
          isCodeLocked={!!context.wallet && context.isCodeLocked}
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
