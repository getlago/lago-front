import { gql } from '@apollo/client'
import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'
import { generatePath, useParams } from 'react-router'

import { PUBLISH_CONTRACT_ACTION_LABEL_KEY } from '~/components/contracts/usePublishContract'
import {
  DropdownActionButton,
  DropdownActionButtonRef,
} from '~/components/designSystem/DropdownActionButton'
import { useCreateMore } from '~/components/drawers/createMore/useCreateMore'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import { hasDefinedGQLError } from '~/core/apolloClient/errorUtils'
import { scrollToFirstInputError } from '~/core/form/scrollToFirstInputError'
import { CONTRACT_DETAILS_ROUTE, useNavigate } from '~/core/router'
import { prependOrgSlug } from '~/core/router/utils/prependOrgSlug'
import { escapeDoubleQuotes } from '~/core/utils/escapeDoubleQuotes'
import { LagoApiError, useCreateContractMutation } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { buildCreateContractInput } from './buildContractInput'
import {
  buildContractFormDefaults,
  CONTRACT_DRAWER_DRAFT_CREATE_MORE_SUCCESS_KEY,
  CONTRACT_DRAWER_DRAFT_SUCCESS_KEY,
  CONTRACT_DRAWER_PUBLISH_ITEM_TEST_ID,
  CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID,
  CONTRACT_DRAWER_SAVE_AS_DRAFT_LABEL_KEY,
  CONTRACT_DRAWER_SUBMIT_TEST_ID,
  CONTRACT_DRAWER_TITLE_CREATE_KEY,
  CONTRACT_EXISTING_CODE_FIELD_ERRORS,
  CONTRACT_FORM_ID,
  ContractDrawerCustomer,
} from './constants'
import { ContractDrawerContent } from './ContractDrawerContent'
import { contractSchema } from './schema'

gql`
  fragment ContractForContractDrawer on Contract {
    id
    externalId
    code
    name
    status
    startedAt
    endedAt
    billingAnchorDate
    billingEntityId
    consolidateInvoice
    selectedInvoiceCustomSections {
      id
      name
    }
    skipInvoiceCustomSections
    purchaseOrderNumber
    paymentMethodType
    paymentMethod {
      id
    }
    customer {
      id
      externalId
      displayName
      applicableTimezone
      billingEntity {
        id
      }
    }
    plan {
      id
      name
      code
    }
  }

  mutation createContract($input: CreateContractInput!) {
    createContract(input: $input) {
      id
      ...ContractForContractDrawer
    }
  }
`

export type OpenContractDrawerArgs = { customer?: ContractDrawerCustomer }

export const useContractDrawer = (): {
  openDrawer: (args?: OpenContractDrawerArgs) => void
} => {
  const { translate } = useInternationalization()
  const navigate = useNavigate()
  const { organizationSlug } = useParams()
  const drawer = useFormDrawer()
  const { createMoreControl, isCreateMoreEnabled, resetCreateMore, resetSignal, notifyReset } =
    useCreateMore()

  const [createContract] = useCreateContractMutation({
    context: { silentErrorCodes: [LagoApiError.UnprocessableEntity] },
    refetchQueries: ['getContractsList', 'getCustomerContractsList'],
  })

  const title = translate(CONTRACT_DRAWER_TITLE_CREATE_KEY)

  // A ref, not a local: `onSubmit` is created with the form and would otherwise close
  // over the seed from whichever render built it.
  const seededCustomerRef = useRef<ContractDrawerCustomer | undefined>(undefined)
  const popperRef = useRef<DropdownActionButtonRef>(null)

  const form = useAppForm({
    defaultValues: buildContractFormDefaults(),
    validationLogic: revalidateLogic(),
    validators: { onDynamic: contractSchema },
    onSubmitMeta: { saveAsDraft: false } as { saveAsDraft: boolean },
    onSubmitInvalid: ({ formApi }) => {
      scrollToFirstInputError(CONTRACT_FORM_ID, formApi.state.errorMap.onDynamic || {})
    },
    onSubmit: async ({ value, formApi, meta }) => {
      const result = await createContract({
        variables: { input: buildCreateContractInput(value, meta.saveAsDraft) },
      })
      const contract = result.data?.createContract

      if (hasDefinedGQLError('ValueAlreadyExist', result.errors, 'code')) {
        // Not `applyExistingCodeError`: contract codes are unique per external ID, not org-wide.
        formApi.setErrorMap({ onDynamic: { fields: CONTRACT_EXISTING_CODE_FIELD_ERRORS } })
        scrollToFirstInputError(CONTRACT_FORM_ID, CONTRACT_EXISTING_CODE_FIELD_ERRORS)
        return
      }

      if (!contract || result.errors?.length) {
        addToast({ severity: 'danger', translateKey: 'text_1789552637141bjmvomefkkg' })
        return
      }

      const contractDetailsPath = generatePath(CONTRACT_DETAILS_ROUTE, { id: contract.id })

      if (isCreateMoreEnabled()) {
        form.reset(buildContractFormDefaults(seededCustomerRef.current), {
          keepDefaultValues: true,
        })
        notifyReset()
        // The drawer renders outside the matched-route context, so the router Link
        // in the toast cannot auto-prepend the org slug; bake it in here.
        addToast({
          severity: 'success',
          message: translate(
            meta.saveAsDraft
              ? CONTRACT_DRAWER_DRAFT_CREATE_MORE_SUCCESS_KEY
              : 'text_1789552637141ul3xbbl8uu5',
            {
              contractName: escapeDoubleQuotes(contract.name || contract.externalId),
              contractUrl: prependOrgSlug(contractDetailsPath, organizationSlug),
            },
          ),
        })
        return
      }

      drawer.close()
      navigate(contractDetailsPath)
      addToast({
        severity: 'success',
        translateKey: meta.saveAsDraft
          ? CONTRACT_DRAWER_DRAFT_SUCCESS_KEY
          : 'text_1789552637141hilxjurcb4j',
      })
    },
  })

  const submitWithStatus = (saveAsDraft: boolean, closePopper: () => void): void => {
    closePopper()
    void form.handleSubmit({ saveAsDraft })
  }

  const openDrawer = (args: OpenContractDrawerArgs = {}): void => {
    seededCustomerRef.current = args.customer
    resetCreateMore()
    form.reset(buildContractFormDefaults(args.customer), { keepDefaultValues: true })

    drawer.open({
      title,
      form: { id: CONTRACT_FORM_ID, submit: () => popperRef.current?.openPopper() },
      closeOnSubmitSuccess: false,
      onEntered: focusFirstInput,
      shouldPromptOnClose: () => form.state.isDirty,
      secondaryAction: createMoreControl,
      mainAction: (
        <>
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
          <form.Subscribe
            selector={(state) => ({ isSubmitting: state.isSubmitting, canSubmit: state.canSubmit })}
          >
            {({ isSubmitting, canSubmit }) => (
              <DropdownActionButton
                ref={popperRef}
                label={translate(PUBLISH_CONTRACT_ACTION_LABEL_KEY)}
                dataTest={CONTRACT_DRAWER_SUBMIT_TEST_ID}
                placement="top-end"
                endIcon="chevron-top"
                disabled={isSubmitting || !canSubmit}
                loading={isSubmitting}
                items={[
                  {
                    label: translate(CONTRACT_DRAWER_SAVE_AS_DRAFT_LABEL_KEY),
                    dataTest: CONTRACT_DRAWER_SAVE_AS_DRAFT_ITEM_TEST_ID,
                    onClick: (closePopper) => submitWithStatus(true, closePopper),
                  },
                  {
                    label: translate(PUBLISH_CONTRACT_ACTION_LABEL_KEY),
                    dataTest: CONTRACT_DRAWER_PUBLISH_ITEM_TEST_ID,
                    onClick: (closePopper) => submitWithStatus(false, closePopper),
                  },
                ]}
              />
            )}
          </form.Subscribe>
        </>
      ),
      children: (
        <ContractDrawerContent
          form={form}
          seededCustomer={args.customer}
          resetSignal={resetSignal}
        />
      ),
    })
  }

  return { openDrawer }
}
