import { useRef } from 'react'

import { useFormDrawer } from '~/components/drawers/useDrawer'
import { focusFirstInput } from '~/components/drawers/useFocusTrap'
import { addToast } from '~/core/apolloClient'
import {
  ContractAppliedRateCardForDetailsFragment,
  useUpdateContractAppliedRateCardMutation,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useAppForm } from '~/hooks/forms/useAppform'

import {
  CONTRACT_UNITS_DEFAULTS,
  ContractUnitsDrawerContent,
  hasNewUnits,
} from './ContractUnitsDrawerContent'

export const useContractUnitsDrawer = () => {
  const drawer = useFormDrawer()
  const { translate } = useInternationalization()
  const [updateUnits] = useUpdateContractAppliedRateCardMutation()
  const openCard = useRef<ContractAppliedRateCardForDetailsFragment>()
  const form = useAppForm({
    defaultValues: CONTRACT_UNITS_DEFAULTS,
    onSubmit: async ({ value }) => {
      const card = openCard.current

      if (!card || !hasNewUnits(value.units, card.units)) return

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
      addToast({ severity: 'success', translateKey: 'text_1795069172484bkbt387tkf4' })
      drawer.close()
    },
  })

  const openDrawer = (card: ContractAppliedRateCardForDetailsFragment) => {
    openCard.current = card
    form.reset({ ...CONTRACT_UNITS_DEFAULTS, units: card.units?.toString() ?? '' })
    void drawer.open({
      title: translate('text_17849252278173fdc5gny30g'),
      form: { id: 'contract-units-form', submit: form.handleSubmit },
      onEntered: focusFirstInput,
      cancelOrCloseText: 'cancel',
      closeOnSubmitSuccess: false,
      shouldPromptOnClose: () => form.state.isDirty,
      children: <ContractUnitsDrawerContent form={form} card={card} />,
      mainAction: (
        <form.AppForm>
          <form.Subscribe selector={(state) => hasNewUnits(state.values.units, card.units)}>
            {(changed) => (
              <form.SubmitButton disabled={!changed} dataTest="contract-units-save">
                {translate('text_17295436903260tlyb1gp1i7')}
              </form.SubmitButton>
            )}
          </form.Subscribe>
        </form.AppForm>
      ),
    })
  }

  return { openDrawer }
}
