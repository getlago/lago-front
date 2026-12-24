import { IntegrationTypeEnum, ProviderTypeEnum } from '~/generated/graphql'

import {
  getIntegrationCustomerCapabilities,
  isIntegrationType,
  PROVIDERS_WITHOUT_CUSTOMER_MAPPING,
} from '../customerIntegrationConst'

const DEFAULT_CAPABILITIES = {
  providerCustomer: true,
  syncsOnFirstInvoice: false,
  connectionCode: true,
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
      it('THEN should have no provider customer and no connection code of its own', () => {
        expect(getIntegrationCustomerCapabilities(IntegrationTypeEnum.Fonoa)).toEqual({
          ...DEFAULT_CAPABILITIES,
          providerCustomer: false,
          connectionCode: false,
        })
      })
    })
  })

  describe('GIVEN no type', () => {
    describe('WHEN reading its capabilities', () => {
      it.each([null, undefined])('THEN should return the defaults for %s', (type) => {
        expect(getIntegrationCustomerCapabilities(type)).toEqual(DEFAULT_CAPABILITIES)
      })
    })
  })

  describe('GIVEN the providers without customer mapping', () => {
    describe('WHEN reading the set', () => {
      it('THEN should hold the payment providers and the integrations without a provider customer', () => {
        expect([...PROVIDERS_WITHOUT_CUSTOMER_MAPPING]).toEqual([
          ProviderTypeEnum.Cashfree,
          ProviderTypeEnum.Flutterwave,
          IntegrationTypeEnum.Fonoa,
        ])
      })
    })
  })
})

describe('isIntegrationType', () => {
  describe('GIVEN an integration type', () => {
    describe('WHEN checking it', () => {
      it('THEN should return true', () => {
        expect(isIntegrationType(IntegrationTypeEnum.Fonoa)).toBe(true)
      })
    })
  })

  describe('GIVEN a payment provider type or no type', () => {
    describe('WHEN checking it', () => {
      it.each([ProviderTypeEnum.Stripe, '', null, undefined])(
        'THEN should return false for %s',
        (type) => {
          expect(isIntegrationType(type)).toBe(false)
        },
      )
    })
  })
})
