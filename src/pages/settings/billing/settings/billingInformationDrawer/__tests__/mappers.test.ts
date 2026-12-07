import { CountryCode } from '~/generated/graphql'

import { BillingInformation } from '../../../common/types'
import { mapFromApiToForm, mapFromFormToApi } from '../mappers'
import {
  BILLING_INFORMATION_FORM_DEFAULTS,
  BillingInformationFormValues,
} from '../validationSchema'

const INFORMATION: BillingInformation = {
  name: 'Acme Analytics',
  legal_name: 'Acme Analytics, Inc.',
  tax_identification_number: '12-3456789',
  email: 'billing@acme.example',
  address_line1: '500 Market Street',
  address_line2: 'Suite 400',
  zipcode: '94105',
  city: 'San Francisco',
  state: 'CA',
  country: CountryCode.Us,
}

const EMPTY_INFORMATION: BillingInformation = {
  name: null,
  legal_name: null,
  tax_identification_number: null,
  email: null,
  address_line1: null,
  address_line2: null,
  zipcode: null,
  city: null,
  state: null,
  country: null,
}

describe('mapFromApiToForm', () => {
  describe('GIVEN filled billing information', () => {
    it('THEN should fill the form with every value', () => {
      expect(mapFromApiToForm(INFORMATION)).toEqual({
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
      })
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
