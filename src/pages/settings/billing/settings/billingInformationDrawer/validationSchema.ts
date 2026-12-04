import { z } from 'zod'

import { CountryCode } from '~/generated/graphql'

// No field is required: billing-accounts accepts a blank name and email, and checks the rest itself.
export const billingInformationValidationSchema = z.object({
  name: z.string(),
  legalName: z.string(),
  taxIdentificationNumber: z.string(),
  email: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string(),
  zipcode: z.string(),
  city: z.string(),
  state: z.string(),
  country: z.enum(CountryCode).nullable().optional(),
})

export type BillingInformationFormValues = z.infer<typeof billingInformationValidationSchema>

export const BILLING_INFORMATION_FORM_DEFAULTS: BillingInformationFormValues = {
  name: '',
  legalName: '',
  taxIdentificationNumber: '',
  email: '',
  addressLine1: '',
  addressLine2: '',
  zipcode: '',
  city: '',
  state: '',
  country: null,
}
