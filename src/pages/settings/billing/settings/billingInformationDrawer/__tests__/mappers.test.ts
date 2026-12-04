import { CountryCode } from '~/generated/graphql'

import { BillingInformation } from '../../../common/types'
import { mapFromApiToForm, mapFromFormToApi } from '../mappers'
import {
  BILLING_INFORMATION_FORM_DEFAULTS,
  BillingInformationFormValues,
} from '../validationSchema'

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legalName: 'Acme Analytics, Inc.',
  taxIdentificationNumber: '12-3456789',
  email: 'billing@acme.example',
  addressLine1: '500 Market Street',
  addressLine2: 'Suite 400',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: CountryCode.Us,
}

const EMPTY_INFORMATION: BillingInformation = {
  name: null,
  legalName: null,
  taxIdentificationNumber: null,
  email: null,
  addressLine1: null,
  addressLine2: null,
  zipcode: null,
  city: null,
  state: null,
  country: null,
}

describe('mapFromApiToForm', () => {
  describe('GIVEN filled billing information', () => {
    it('THEN should fill the form with every value', () => {
      expect(mapFromApiToForm(INFORMATION)).toEqual(INFORMATION)
    })
  })

  describe('GIVEN empty billing information', () => {
    it('THEN should start every text field blank and the country unset', () => {
      expect(mapFromApiToForm(EMPTY_INFORMATION)).toEqual(BILLING_INFORMATION_FORM_DEFAULTS)
    })
  })
})

describe('mapFromFormToApi', () => {
  describe('GIVEN a filled form', () => {
    it('THEN should send the ten fields as typed', () => {
      expect(mapFromFormToApi(mapFromApiToForm(INFORMATION))).toEqual(INFORMATION)
    })
  })

  describe('GIVEN a cleared country', () => {
    it('THEN should send it as null', () => {
      const values: BillingInformationFormValues = { ...mapFromApiToForm(INFORMATION) }

      delete values.country

      expect(mapFromFormToApi(values).country).toBeNull()
    })
  })
})
