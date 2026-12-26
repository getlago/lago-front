import { renderHook } from '@testing-library/react'

import { MappableTypeEnum, MappingTypeEnum } from '~/generated/graphql'

import { FONOA_TAX_CODE_ERROR_DETAILS } from '../getFonoaTaxCodeFieldErrors'
import { useFonoaIntegrationMappingCUD } from '../useFonoaIntegrationMappingCUD'

const mockMutationOptions: Record<string, unknown> = {}

const mockMutation = (name: string) => (options: unknown) => {
  mockMutationOptions[name] = options

  return [jest.fn()]
}

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreateFonoaIntegrationCollectionMappingMutation: (options: unknown) =>
    mockMutation('createCollection')(options),
  useCreateFonoaIntegrationMappingMutation: (options: unknown) => mockMutation('create')(options),
  useUpdateFonoaIntegrationCollectionMappingMutation: (options: unknown) =>
    mockMutation('updateCollection')(options),
  useUpdateFonoaIntegrationMappingMutation: (options: unknown) => mockMutation('update')(options),
  useDeleteFonoaIntegrationCollectionMappingMutation: (options: unknown) =>
    mockMutation('deleteCollection')(options),
  useDeleteFonoaIntegrationMappingMutation: (options: unknown) => mockMutation('delete')(options),
}))

describe('useFonoaIntegrationMappingCUD', () => {
  describe.each([
    [MappableTypeEnum.AddOn, 'getAddOnsForFonoaItemsList'],
    [MappableTypeEnum.BillableMetric, 'getBillableMetricsForFonoaItemsList'],
    [MappableTypeEnum.Product, 'getProductsForFonoaItemsList'],
    [MappingTypeEnum.FallbackItem, 'getFonoaIntegrationCollectionMappings'],
  ])('GIVEN the %s drawer', (formType, refetchedQuery) => {
    it('THEN every mutation should refetch the list it changes', () => {
      renderHook(() => useFonoaIntegrationMappingCUD(formType))

      Object.values(mockMutationOptions).forEach((options) => {
        expect(options).toEqual(expect.objectContaining({ refetchQueries: [refetchedQuery] }))
      })
    })
  })

  describe('GIVEN a create or update', () => {
    it('THEN should silence the tax code refusal', () => {
      renderHook(() => useFonoaIntegrationMappingCUD(MappableTypeEnum.BillableMetric))

      ;['createCollection', 'create', 'updateCollection', 'update'].forEach((name) => {
        expect(mockMutationOptions[name]).toEqual(
          expect.objectContaining({
            context: { silentErrorDetails: FONOA_TAX_CODE_ERROR_DETAILS },
          }),
        )
      })
    })
  })
})
