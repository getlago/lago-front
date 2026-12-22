import { AdminDeactivationReasonEnum } from '~/generated/graphql'

type DeactivationReasonCopy = {
  label: string
  description: string
  locksSandbox: boolean
}

// Admin-only, English-only copy (the whole admin panel is not translated).
// `locksSandbox` mirrors `Organization::SANDBOX_LOCKING_DEACTIVATION_REASONS` in lago-api.
export const DEACTIVATION_REASONS: Record<AdminDeactivationReasonEnum, DeactivationReasonCopy> = {
  [AdminDeactivationReasonEnum.PaymentOverdue]: {
    label: 'Payment overdue',
    description: 'Lago bill unpaid after dunning',
    locksSandbox: false,
  },
  [AdminDeactivationReasonEnum.Fraud]: {
    label: 'Fraud',
    description: 'Stolen cards, fake identity, payment fraud',
    locksSandbox: true,
  },
  [AdminDeactivationReasonEnum.TermsViolation]: {
    label: 'Terms violation',
    description: 'Spam, API misuse, anything against our terms',
    locksSandbox: true,
  },
  [AdminDeactivationReasonEnum.Compliance]: {
    label: 'Compliance',
    description: 'Sanctions, KYC failure, legal request',
    locksSandbox: true,
  },
  [AdminDeactivationReasonEnum.CustomerRequest]: {
    label: 'Customer request',
    description: 'The customer asked to stop or close',
    locksSandbox: false,
  },
  [AdminDeactivationReasonEnum.Other]: {
    label: 'Other',
    description: 'Anything else; a note is required',
    locksSandbox: false,
  },
}

export const isDeactivationReason = (value: string): value is AdminDeactivationReasonEnum =>
  Object.hasOwn(DEACTIVATION_REASONS, value)
