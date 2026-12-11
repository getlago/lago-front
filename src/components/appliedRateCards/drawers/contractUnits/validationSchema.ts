import { z } from 'zod'

import { ContractAppliedRateCardApplyUnitsEnum } from '~/generated/graphql'

export interface ContractUnitsFormValues {
  units: string
  applyUnits: ContractAppliedRateCardApplyUnitsEnum
  currentUnits: number | null
  hasScheduledChange: boolean
}

export const CONTRACT_UNITS_DEFAULTS: ContractUnitsFormValues = {
  units: '',
  applyUnits: ContractAppliedRateCardApplyUnitsEnum.Now,
  currentUnits: null,
  hasScheduledChange: false,
}

export const showsApplyUnits = (values: ContractUnitsFormValues): boolean =>
  values.units.trim() !== '' &&
  (Number(values.units) !== values.currentUnits || values.hasScheduledChange)

// `next_billing_cycle` replaces a scheduled change, so the current units cancel it.
const changesUnits = (values: ContractUnitsFormValues): boolean =>
  Number(values.units) !== values.currentUnits ||
  (values.hasScheduledChange &&
    values.applyUnits === ContractAppliedRateCardApplyUnitsEnum.NextBillingCycle)

export const contractUnitsSchema = z
  .custom<ContractUnitsFormValues>()
  .superRefine((values, ctx) => {
    if (!values.units.trim()) {
      ctx.addIssue({ code: 'custom', path: ['units'], message: 'text_1771342994699klxu2paz7g8' })

      return
    }

    if (!changesUnits(values)) {
      ctx.addIssue({ code: 'custom', path: ['units'], message: 'text_179700487584226w0uih0fnq' })
    }
  })
