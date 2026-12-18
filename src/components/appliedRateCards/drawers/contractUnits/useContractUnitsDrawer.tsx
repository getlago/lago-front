import { revalidateLogic } from '@tanstack/react-form'
import { useRef } from 'react'

import { getScheduledUnitsChange } from '~/components/appliedRateCards/details/useContractAppliedRateCardForDetails'
import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import {
  ContractAppliedRateCardApplyUnitsEnum,
  ContractAppliedRateCardForDetailsFragment,
  useUpdateContractAppliedRateCardMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import { ContractUnitsDrawerContent } from './ContractUnitsDrawerContent'
import { CONTRACT_UNITS_DEFAULTS, contractUnitsSchema } from './validationSchema'

export const useContractUnitsDrawer = (): {
  openDrawer: (card: ContractAppliedRateCardForDetailsFragment) => void
} => {
  const drawer = useFormDrawer()
  const { translate } = useInternationalization()
  const [updateUnits] = useUpdateContractAppliedRateCardMutation()
  const openCard = useRef<ContractAppliedRateCardForDetailsFragment>()
  const form = useAppForm({
    defaultValues: CONTRACT_UNITS_DEFAULTS,
    validationLogic: revalidateLogic(),
    validators: { onDynamic: contractUnitsSchema },
    onSubmit: async ({ value }) => {
      const card = openCard.current

      if (!card) return

      try {
        const { data } = await updateUnits({
          variables: {
            input: { id: card.id, units: Number(value.units), applyUnits: value.applyUnits },
          },
        })

        if (!data?.updateContractAppliedRateCard?.id) return
      } catch {
        addToast({ severity: 'danger', translateKey: 'text_62b31e1f6a5b8b1b745ece48' })
        return
      }
      addToast({
        severity: 'success',
        translateKey:
          value.applyUnits === ContractAppliedRateCardApplyUnitsEnum.NextBillingCycle
            ? 'text_1797004875842bs4dih6rat6'
            : 'text_1795069172484bkbt387tkf4',
      })
      drawer.close()
    },
  })

  const openDrawer = (card: ContractAppliedRateCardForDetailsFragment): void => {
    openCard.current = card
    form.reset(
      {
        ...CONTRACT_UNITS_DEFAULTS,
        units: card.units?.toString() ?? '',
        currentUnits: card.units ?? null,
        hasScheduledChange: !!getScheduledUnitsChange(card),
      },
      { keepDefaultValues: true },
    )
    void drawer.open({
      title: translate('text_17950691724841bhd45g69u8'),
      form: { id: 'contract-units-form', submit: form.handleSubmit },
      onEntered: focusFirstInput,
      cancelOrCloseText: 'cancel',
      closeOnSubmitSuccess: false,
      shouldPromptOnClose: () => form.state.isDirty,
      children: <ContractUnitsDrawerContent form={form} card={card} />,
      mainAction: (
        <form.AppForm>
          <form.SubmitButton dataTest="contract-units-save">
            {translate('text_17295436903260tlyb1gp1i7')}
          </form.SubmitButton>
        </form.AppForm>
      ),
    })
  }

  return { openDrawer }
}
