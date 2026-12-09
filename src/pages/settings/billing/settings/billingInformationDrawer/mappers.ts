import { BillingInformationFormValues } from './validationSchema'

import { BillingInformation } from '../../common/types'

export const mapFromApiToForm = (
  information: BillingInformation,
): BillingInformationFormValues => ({
  name: information.name ?? '',
  legalName: information.legal_name ?? '',
  taxIdentificationNumber: information.tax_identification_number ?? '',
  email: information.email ?? '',
  addressLine1: information.address_line1 ?? '',
  addressLine2: information.address_line2 ?? '',
  zipcode: information.zipcode ?? '',
  city: information.city ?? '',
  state: information.state ?? '',
  country: information.country,
})

// A blank field is sent as null: lago-api refuses an empty `country`.
export const mapFromFormToApi = (values: BillingInformationFormValues): BillingInformation => ({
  name: values.name || null,
  legal_name: values.legalName || null,
  tax_identification_number: values.taxIdentificationNumber || null,
  email: values.email || null,
  address_line1: values.addressLine1 || null,
  address_line2: values.addressLine2 || null,
  zipcode: values.zipcode || null,
  city: values.city || null,
  state: values.state || null,
  country: values.country ?? null,
})
