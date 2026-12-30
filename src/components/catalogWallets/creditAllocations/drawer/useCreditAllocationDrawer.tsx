import { gql } from '@apollo/client'
import { AnyFormApi, revalidateLogic, StandardSchemaV1Issue } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'
import { ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import {
  CODE_FORMAT_ERROR,
  PRIORITY_RANGE_ERROR,
} from '~/components/catalogWallets/drawer/validationSchema'
import { CreateMoreResetBoundary } from '~/components/drawers/createMore/CreateMoreResetBoundary'
import { useCreateMore } from '~/components/drawers/createMore/useCreateMore'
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
  CreditAllocationForDrawerFragment,
  LagoApiError,
  useCreateContractWalletCreditAllocationMutation,
  useCreatePlanWalletCreditAllocationMutation,
  useGetContractWalletCreditAllocationDrawerDataQuery,
  useGetPlanWalletCreditAllocationDrawerDataQuery,
  useUpdateContractWalletCreditAllocationMutation,
  useUpdatePlanWalletCreditAllocationMutation,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { CreditAllocationDrawerContent } from './CreditAllocationDrawerContent'
import { mapFromApiToForm, mapFromFormToCreateFields, mapFromFormToUpdateFields } from './mappers'
import {
  BILLING_CYCLES_POSITIVE_ERROR,
  CREDIT_ALLOCATION_FORM_DEFAULTS,
  creditAllocationFormSchema,
  CreditAllocationFormValues,
} from './validationSchema'

import { CreditAllocationWallet } from '../types'

gql`
  fragment CreditAllocationForDrawer on WalletCreditAllocation {
    id
    code
    priority
    trigger
    creditAmount
    billingCycles
    productCode
    productFilterCode
    thresholdCredits
    purchaseAmountCents
    invoiceRequiresSuccessfulPayment
  }

  fragment RateCardForCreditAllocationDrawer on RateCard {
    id
    productFilter {
      id
      name
      code
      invoiceDisplayName
    }
    activeRate {
      id
      billingIntervalCount
      billingIntervalUnit
    }
  }

  fragment ProductForCreditAllocationDrawer on Product {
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

  fragment RatePhaseForCreditAllocationDrawer on RatePhase {
    id
    rateOverride {
      billingIntervalCount
      billingIntervalUnit
    }
  }

  fragment PlanRateCardForCreditAllocationDrawer on PlanAppliedRateCard {
    id
    createdAt
    product {
      id
      ...ProductForCreditAllocationDrawer
    }
    rateCard {
      id
      ...RateCardForCreditAllocationDrawer
    }
    ratePhases {
      id
      ...RatePhaseForCreditAllocationDrawer
    }
  }

  query getPlanWalletCreditAllocationDrawerData($planId: ID!, $planWalletId: ID!, $limit: Int) {
    planAppliedRateCards(planId: $planId, limit: $limit) {
      collection {
        ...PlanRateCardForCreditAllocationDrawer
      }
    }
    planWalletCreditAllocations(planWalletId: $planWalletId, limit: $limit) {
      collection {
        id
        trigger
      }
    }
  }

  query getContractWalletCreditAllocationDrawerData(
    $contractId: ID!
    $contractWalletId: ID!
    $limit: Int
  ) {
    contractAppliedRateCards(contractId: $contractId, limit: $limit) {
      collection {
        id
        createdAt
        product {
          id
          ...ProductForCreditAllocationDrawer
        }
        rateCard {
          id
          ...RateCardForCreditAllocationDrawer
        }
        ratePhases {
          id
          ...RatePhaseForCreditAllocationDrawer
        }
      }
    }
    contractWalletCreditAllocations(contractWalletId: $contractWalletId, limit: $limit) {
      collection {
        id
        trigger
      }
    }
  }

  mutation createPlanWalletCreditAllocation($input: CreatePlanWalletCreditAllocationInput!) {
    createPlanWalletCreditAllocation(input: $input) {
      id
    }
  }

  mutation updatePlanWalletCreditAllocation($input: UpdatePlanWalletCreditAllocationInput!) {
    updatePlanWalletCreditAllocation(input: $input) {
      id
      ...CreditAllocationForDrawer
    }
  }

  mutation createContractWalletCreditAllocation(
    $input: CreateContractWalletCreditAllocationInput!
  ) {
    createContractWalletCreditAllocation(input: $input) {
      id
    }
  }

  mutation updateContractWalletCreditAllocation(
    $input: UpdateContractWalletCreditAllocationInput!
  ) {
    updateContractWalletCreditAllocation(input: $input) {
      id
      ...CreditAllocationForDrawer
    }
  }
`

const CREDIT_ALLOCATION_FORM_ID = 'credit-allocation-drawer-form'

export const CREDIT_ALLOCATION_DRAWER_SUBMIT_TEST_ID = 'credit-allocation-drawer-submit'

const DRAWER_DATA_LIMIT = 99999
const SILENT_ERROR_CODES = [
  LagoApiError.ValueAlreadyExist,
  LagoApiError.PlanLocked,
  LagoApiError.ValueIsInvalid,
  LagoApiError.ProductNotFound,
  LagoApiError.ProductNotPriced,
  LagoApiError.ProductFilterNotFound,
  LagoApiError.ProductFilterNotPriced,
]
const MUTATION_CONTEXT = { silentErrorDetails: SILENT_ERROR_CODES }
const UPDATE_MUTATION_CONTEXT = { ...MUTATION_CONTEXT, silentErrorCodes: [LagoApiError.NotFound] }

const GENERIC_ERROR = 'text_622f7a3dc32ce100c46a5154'
const INVALID_AMOUNT_ERROR = 'text_1798547015983p8w4xdg3wyz'

const FIELD_ERRORS: Array<{
  key: string
  code: keyof typeof LagoApiError
  field: keyof CreditAllocationFormValues
  message: string
}> = [
  {
    key: 'code',
    code: 'PlanLocked',
    field: 'code',
    message: 'text_1797929926974bcdchojr3a4',
  },
  { key: 'code', code: 'ValueIsInvalid', field: 'code', message: CODE_FORMAT_ERROR },
  { key: 'priority', code: 'ValueIsInvalid', field: 'priority', message: PRIORITY_RANGE_ERROR },
  {
    key: 'billingCycles',
    code: 'ValueIsInvalid',
    field: 'billingCycles',
    message: BILLING_CYCLES_POSITIVE_ERROR,
  },
  {
    key: 'creditAmount',
    code: 'ValueIsInvalid',
    field: 'creditAmount',
    message: INVALID_AMOUNT_ERROR,
  },
  {
    key: 'thresholdCredits',
    code: 'ValueIsInvalid',
    field: 'thresholdCredits',
    message: INVALID_AMOUNT_ERROR,
  },
  {
    key: 'purchaseAmountCents',
    code: 'ValueIsInvalid',
    field: 'purchaseAmount',
    message: INVALID_AMOUNT_ERROR,
  },
  {
    key: 'productCode',
    code: 'ProductNotFound',
    field: 'productCode',
    message: 'text_1798547015983dnh68pnpx1t',
  },
  {
    key: 'productCode',
    code: 'ProductNotPriced',
    field: 'productCode',
    message: 'text_1798547015983e7curfnta8c',
  },
  {
    key: 'productFilterCode',
    code: 'ProductFilterNotFound',
    field: 'productFilterCode',
    message: 'text_1798547015983cl0gsflj5bd',
  },
  {
    key: 'productFilterCode',
    code: 'ProductFilterNotPriced',
    field: 'productFilterCode',
    message: 'text_1798547015983nhlcm5ntth3',
  },
]

type CreditAllocationDrawerProps = {
  wallet: CreditAllocationWallet
  allocation?: CreditAllocationForDrawerFragment
}

type MutationOutcome = {
  errors: readonly GraphQLFormattedError[] | undefined
  allocationId?: string
}

type SubmitContext = {
  values: CreditAllocationFormValues
  formApi: AnyFormApi
  isSameSession: () => boolean
}

const isCodeLockedInDrawer = ({ wallet, allocation }: CreditAllocationDrawerProps): boolean =>
  !!allocation && (wallet.owner === 'contract' || wallet.isCodeLocked)

const applyFieldErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
): boolean => {
  const fields: Record<string, StandardSchemaV1Issue[]> = {}

  FIELD_ERRORS.forEach(({ key, code, field, message }) => {
    if (hasDefinedGQLError(code, errors, key)) fields[field] = [{ message, path: [field] }]
  })

  if (!Object.keys(fields).length) return false

  formApi.setErrorMap({ onDynamic: { form: fields, fields } })
  scrollToFirstInputError(CREDIT_ALLOCATION_FORM_ID, fields)

  return true
}

const applyMutationErrors = (
  formApi: AnyFormApi,
  errors: readonly GraphQLFormattedError[] | undefined,
  isSameSession: boolean,
): boolean => {
  if (isSameSession && hasDefinedGQLError('ValueAlreadyExist', errors, 'code')) {
    applyExistingCodeError(formApi)
    scrollToFirstInputError(CREDIT_ALLOCATION_FORM_ID, EXISTING_CODE_FIELD_ERRORS)
    return true
  }

  if (isSameSession && applyFieldErrors(formApi, errors)) return true

  const isSilenced = isSilencedGQLError({
    extensions: errors?.[0]?.extensions,
    silentErrorCodes: [],
    silentErrorDetails: SILENT_ERROR_CODES,
  })

  if (!isSilenced) return false

  addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
  return true
}

export const useCreditAllocationDrawer = (): {
  openDrawer: (props: CreditAllocationDrawerProps) => void
} => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const drawer = useFormDrawer()
  const { update: updateDrawer } = drawer
  const { createMoreControl, isCreateMoreEnabled, resetCreateMore, resetSignal, notifyReset } =
    useCreateMore()
  const [openContext, setOpenContext] = useState<CreditAllocationDrawerProps | null>(null)

  const sessionRef = useRef(0)

  const owner = openContext?.wallet.owner
  const parentId = openContext?.wallet.parentId ?? ''
  const walletId = openContext?.wallet.walletId ?? ''

  const { data: planData, loading: planLoading } = useGetPlanWalletCreditAllocationDrawerDataQuery({
    variables: { planId: parentId, planWalletId: walletId, limit: DRAWER_DATA_LIMIT },
    skip: owner !== 'plan',
    fetchPolicy: 'no-cache',
    nextFetchPolicy: 'no-cache',
  })
  const { data: contractData, loading: contractLoading } =
    useGetContractWalletCreditAllocationDrawerDataQuery({
      variables: { contractId: parentId, contractWalletId: walletId, limit: DRAWER_DATA_LIMIT },
      skip: owner !== 'contract',
      fetchPolicy: 'no-cache',
      nextFetchPolicy: 'no-cache',
    })

  const [createPlanAllocation] = useCreatePlanWalletCreditAllocationMutation({
    refetchQueries: [
      'getPlanWalletCreditAllocationsForSection',
      'getPlanWalletCreditAllocationsCountForNav',
      'getPlanWalletCreditAllocationDrawerData',
    ],
    context: MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [updatePlanAllocation] = useUpdatePlanWalletCreditAllocationMutation({
    context: UPDATE_MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [createContractAllocation] = useCreateContractWalletCreditAllocationMutation({
    refetchQueries: [
      'getContractWalletCreditAllocationsForSection',
      'getContractWalletCreditAllocationsCountForNav',
      'getContractWalletCreditAllocationDrawerData',
    ],
    context: MUTATION_CONTEXT,
    onError: onNetworkError,
  })
  const [updateContractAllocation] = useUpdateContractWalletCreditAllocationMutation({
    context: UPDATE_MUTATION_CONTEXT,
    onError: onNetworkError,
  })

  const isDataReady =
    !!openContext && !(planLoading && !planData) && !(contractLoading && !contractData)

  const contentData = useMemo(() => {
    const allocations =
      (owner === 'contract'
        ? contractData?.contractWalletCreditAllocations.collection
        : planData?.planWalletCreditAllocations.collection) ?? []

    return {
      appliedRateCards:
        (owner === 'contract'
          ? contractData?.contractAppliedRateCards.collection
          : planData?.planAppliedRateCards.collection) ?? [],
      hasOngoingBalanceAllocation: allocations.some(
        ({ trigger }) => trigger === WalletCreditAllocationTriggerEnum.OngoingBalance,
      ),
    }
  }, [owner, contractData, planData])

  const createAllocation = async (
    wallet: CreditAllocationWallet,
    values: CreditAllocationFormValues,
  ): Promise<MutationOutcome> => {
    const fields = mapFromFormToCreateFields(values, wallet.currency)

    if (wallet.owner === 'contract') {
      const { data, errors } = await createContractAllocation({
        variables: { input: { contractWalletId: wallet.walletId, ...fields } },
      })

      return { errors, allocationId: data?.createContractWalletCreditAllocation?.id }
    }

    const { data, errors } = await createPlanAllocation({
      variables: { input: { planWalletId: wallet.walletId, ...fields } },
    })

    return { errors, allocationId: data?.createPlanWalletCreditAllocation?.id }
  }

  const updateAllocation = async (
    context: CreditAllocationDrawerProps,
    id: string,
    values: CreditAllocationFormValues,
  ): Promise<MutationOutcome> => {
    const input = {
      id,
      ...mapFromFormToUpdateFields(values, {
        currency: context.wallet.currency,
        isCodeLocked: isCodeLockedInDrawer(context),
      }),
    }

    if (context.wallet.owner === 'contract') {
      const { data, errors } = await updateContractAllocation({ variables: { input } })

      return { errors, allocationId: data?.updateContractWalletCreditAllocation?.id }
    }

    const { data, errors } = await updatePlanAllocation({ variables: { input } })

    return { errors, allocationId: data?.updatePlanWalletCreditAllocation?.id }
  }

  const submitUpdate = async (
    context: CreditAllocationDrawerProps,
    id: string,
    { values, formApi, isSameSession }: SubmitContext,
  ): Promise<void> => {
    const { errors, allocationId } = await updateAllocation(context, id, values)

    if (hasDefinedGQLError('NotFound', errors, 'creditAllocation')) {
      addToast({ severity: 'danger', translateKey: 'text_1798547015983civmn24by4u' })
      if (isSameSession()) closeDrawer()
      return
    }

    if (applyMutationErrors(formApi, errors, isSameSession())) return

    if (hasDefinedGQLError('NotFound', errors)) {
      addToast({ severity: 'danger', translateKey: GENERIC_ERROR })
      return
    }

    if (!allocationId) return

    addToast({ severity: 'success', translateKey: 'text_1798547015981qskkjtp5p4q' })
    if (isSameSession()) closeDrawer()
  }

  const submitCreate = async (
    wallet: CreditAllocationWallet,
    { values, formApi, isSameSession }: SubmitContext,
  ): Promise<void> => {
    const { errors, allocationId } = await createAllocation(wallet, values)

    if (applyMutationErrors(formApi, errors, isSameSession())) return

    if (!allocationId) return

    addToast({ severity: 'success', translateKey: 'text_1798547015981yxymqf0f7lb' })

    if (!isSameSession()) return

    if (isCreateMoreEnabled()) {
      formApi.reset(CREDIT_ALLOCATION_FORM_DEFAULTS)
      notifyReset()
      return
    }

    closeDrawer()
    navigate(
      WALLET_DETAILS_CONFIG[wallet.owner].buildCreditAllocationPath({
        parentId: wallet.parentId,
        walletId: wallet.walletId,
        creditAllocationId: allocationId,
      }),
    )
  }

  const form = useAppForm({
    defaultValues: CREDIT_ALLOCATION_FORM_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: creditAllocationFormSchema },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(CREDIT_ALLOCATION_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi }) => {
      if (!openContext || !isDataReady) return

      const { wallet, allocation } = openContext
      const submittedSession = sessionRef.current
      const submitContext: SubmitContext = {
        values: value,
        formApi,
        isSameSession: () => sessionRef.current === submittedSession,
      }

      if (allocation) {
        await submitUpdate(openContext, allocation.id, submitContext)
        return
      }

      await submitCreate(wallet, submitContext)
    },
  })

  const renderChildren = useCallback(
    (
      context: CreditAllocationDrawerProps,
      isReady: boolean,
      data: typeof contentData,
    ): ReactNode => (
      <CreateMoreResetBoundary resetSignal={context.allocation ? undefined : resetSignal}>
        <CreditAllocationDrawerContent
          form={form}
          isEdition={!!context.allocation}
          currency={context.wallet.currency}
          isCodeLocked={isCodeLockedInDrawer(context)}
          isDataReady={isReady}
          hasOngoingBalanceAllocation={data.hasOngoingBalanceAllocation}
          appliedRateCards={data.appliedRateCards}
        />
      </CreateMoreResetBoundary>
    ),
    [form, resetSignal],
  )

  const renderMainAction = useCallback(
    (context: CreditAllocationDrawerProps, isReady: boolean): ReactNode => (
      <form.AppForm>
        <form.SubmitButton disabled={!isReady} dataTest={CREDIT_ALLOCATION_DRAWER_SUBMIT_TEST_ID}>
          {translate(
            context.allocation ? 'text_17295436903260tlyb1gp1i7' : 'text_1798547015980xifgw176ln2',
          )}
        </form.SubmitButton>
      </form.AppForm>
    ),
    [form, translate],
  )

  useEffect(() => {
    if (!openContext) return

    updateDrawer({
      children: renderChildren(openContext, isDataReady, contentData),
      mainAction: renderMainAction(openContext, isDataReady),
    })
  }, [openContext, isDataReady, contentData, renderChildren, renderMainAction, updateDrawer])

  const resetDrawerState = (): void => {
    sessionRef.current += 1
    form.reset(CREDIT_ALLOCATION_FORM_DEFAULTS)
    setOpenContext(null)
  }

  const closeDrawer = (): void => {
    drawer.close()
    resetDrawerState()
  }

  const openDrawer = (props: CreditAllocationDrawerProps): void => {
    setOpenContext(props)
    resetCreateMore()
    form.reset(
      props.allocation
        ? mapFromApiToForm(props.allocation, props.wallet.currency)
        : CREDIT_ALLOCATION_FORM_DEFAULTS,
      { keepDefaultValues: true },
    )

    void drawer.open({
      title: translate(
        props.allocation ? 'text_1798547015980uhlp0xio2rr' : 'text_17985470159803rlrl8zg87f',
      ),
      form: { id: CREDIT_ALLOCATION_FORM_ID, submit: form.handleSubmit },
      closeOnSubmitSuccess: false,
      cancelOrCloseText: 'cancel',
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      onClose: resetDrawerState,
      secondaryAction: props.allocation ? undefined : createMoreControl,
      children: renderChildren(props, false, contentData),
      mainAction: renderMainAction(props, false),
    })
  }

  return { openDrawer }
}
