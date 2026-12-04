import { BillingInformationFormValues } from './validationSchema'

import { BillingInformation } from '../../common/types'

export const mapFromApiToForm = (
  information: BillingInformation,
): BillingInformationFormValues => ({
  name: information.name ?? '',
  legalName: information.legalName ?? '',
  taxIdentificationNumber: information.taxIdentificationNumber ?? '',
  email: information.email ?? '',
  addressLine1: information.addressLine1 ?? '',
  addressLine2: information.addressLine2 ?? '',
  zipcode: information.zipcode ?? '',
  city: information.city ?? '',
  state: information.state ?? '',
  country: information.country,
})

// Blank fields stay blank here: `updateBillingInformation` sends them as null.
export const mapFromFormToApi = (values: BillingInformationFormValues): BillingInformation => ({
  name: values.name,
  legalName: values.legalName,
  taxIdentificationNumber: values.taxIdentificationNumber,
  email: values.email,
  addressLine1: values.addressLine1,
  addressLine2: values.addressLine2,
  zipcode: values.zipcode,
  city: values.city,
  state: values.state,
  country: values.country ?? null,
})
