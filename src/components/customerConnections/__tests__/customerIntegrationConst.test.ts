import { IntegrationTypeEnum, ProviderTypeEnum } from '~/generated/graphql'

import { getIntegrationCustomerCapabilities } from '../customerIntegrationConst'

const DEFAULT_CAPABILITIES = {
  providerCustomer: true,
  syncsOnFirstInvoice: false,
  editable: true,
}

describe('getIntegrationCustomerCapabilities', () => {
  describe('GIVEN an integration with no override', () => {
    describe('WHEN reading its capabilities', () => {
      it.each([IntegrationTypeEnum.Avalara, IntegrationTypeEnum.Netsuite])(
        'THEN should return the defaults for %s',
        (integrationType) => {
          expect(getIntegrationCustomerCapabilities(integrationType)).toEqual(DEFAULT_CAPABILITIES)
        },
      )
    })
  })

  describe('GIVEN Anrok', () => {
    describe('WHEN reading its capabilities', () => {
      it('THEN should create the customer at the first invoice', () => {
        expect(getIntegrationCustomerCapabilities(IntegrationTypeEnum.Anrok)).toEqual({
          ...DEFAULT_CAPABILITIES,
          syncsOnFirstInvoice: true,
        })
      })
    })
  })

  describe('GIVEN Fonoa', () => {
    describe('WHEN reading its capabilities', () => {
      it('THEN should have no provider customer and not be editable', () => {
        expect(getIntegrationCustomerCapabilities(IntegrationTypeEnum.Fonoa)).toEqual({
          ...DEFAULT_CAPABILITIES,
          providerCustomer: false,
          editable: false,
        })
      })
    })
  })

  describe('GIVEN a payment provider type or no type', () => {
    describe('WHEN reading its capabilities', () => {
      it.each([ProviderTypeEnum.Stripe, null, undefined])(
        'THEN should return the defaults for %s',
        (type) => {
          expect(getIntegrationCustomerCapabilities(type)).toEqual(DEFAULT_CAPABILITIES)
        },
      )
    })
  })
})
