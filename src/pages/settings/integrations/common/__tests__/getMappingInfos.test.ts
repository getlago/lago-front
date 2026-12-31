import { IntegrationTypeEnum, MappableTypeEnum } from '~/generated/graphql'

import { STRIPE_MAPPING_PROVIDER } from '../const'
import { getMappingInfos } from '../getMappingInfos'

describe('getMappingInfos', () => {
  it('should return undefined for invalid item mappings', () => {
    const invalidItemMapping = {
      externalId: 'ext-123',
      externalName: 'External Name',
    }
    const result = getMappingInfos(invalidItemMapping, IntegrationTypeEnum.Xero)

    expect(result).toBeUndefined()
  })

  it('should return correct mapping info for Xero provider', () => {
    const validItemMapping = {
      id: '123',
      externalAccountCode: 'AC-456',
      externalName: 'External Name',
    }
    const result = getMappingInfos(validItemMapping, IntegrationTypeEnum.Xero)

    expect(result).toEqual({
      id: 'AC-456',
      name: 'External Name',
    })
  })

  it('should return the tax type of a Xero tax mapping, which has no name', () => {
    const taxMapping = {
      id: '123',
      externalId: 'OUTPUT2',
      externalName: null,
      mappableType: MappableTypeEnum.Tax,
    }
    const result = getMappingInfos(taxMapping, IntegrationTypeEnum.Xero)

    expect(result).toEqual({ id: undefined, name: 'OUTPUT2' })
  })

  it('should return correct mapping info for non-Xero providers', () => {
    const validItemMapping = {
      id: '123',
      externalId: 'ext-123',
      externalName: 'External Name',
    }
    const result = getMappingInfos(validItemMapping, IntegrationTypeEnum.Netsuite)

    expect(result).toEqual({
      id: 'ext-123',
      name: 'External Name',
    })
  })

  it('should show the QuickBooks external id, since QuickBooks items have no account code', () => {
    const result = getMappingInfos(
      { id: '123', externalId: 'qb-1', externalName: 'Consulting', externalAccountCode: '' },
      IntegrationTypeEnum.Quickbooks,
    )

    expect(result).toEqual({ id: 'qb-1', name: 'Consulting' })
  })

  it('should show the Fonoa tax code and its label', () => {
    const result = getMappingInfos(
      { id: '123', externalId: 'TC-1', externalName: 'Standard rate' },
      IntegrationTypeEnum.Fonoa,
    )

    expect(result).toEqual({ id: 'TC-1', name: 'Standard rate' })
  })

  it('should show the Stripe product id and name, not the tax code kept in its account code', () => {
    const result = getMappingInfos(
      {
        id: '123',
        externalId: 'prod_credits',
        externalName: 'Lago credits',
        externalAccountCode: 'txcd_10000000',
      },
      STRIPE_MAPPING_PROVIDER,
    )

    expect(result).toEqual({ id: 'prod_credits', name: 'Lago credits' })
  })

  it('should return undefined for unauthorized providers', () => {
    const validItemMapping = {
      id: '123',
      externalId: 'ext-123',
      externalName: 'External Name',
    }
    // @ts-expect-error Testing unauthorized provider
    const result = getMappingInfos(validItemMapping, IntegrationTypeEnum.Hubspot)

    expect(result).toBeUndefined()
  })
})
