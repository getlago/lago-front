import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

import { xeroMappingValidationSchema, xeroTaxMappingValidationSchema } from '../validationSchema'

const COMPLETE_OPTION = stringifyOptionValue({
  externalId: 'id',
  externalName: 'name',
  externalAccountCode: 'code',
})

describe('xeroMappingValidationSchema', () => {
  describe('GIVEN a single billing entity', () => {
    it.each([
      ['an empty value', '', true],
      ['an undefined value', undefined, true],
      ['a complete option', COMPLETE_OPTION, true],
      ['an option missing its name', 'id:::code:::', false],
      ['a value that is not an option', 'garbage', false],
    ])('THEN should match the all-or-nothing rule with %s', (_, selectedElementValue, expected) => {
      const result = xeroMappingValidationSchema.safeParse({ default: { selectedElementValue } })

      expect(result.success).toBe(expected)
    })
  })
})

describe('xeroTaxMappingValidationSchema', () => {
  it.each([
    ['an empty value', '', true],
    ['an undefined value', undefined, true],
    ['a tax type', 'OUTPUT2', true],
    ['a lowercase tax type with spaces around', ' tax001 ', true],
    ['a tax rate name', '20% (VAT on Income)', false],
    ['a value with a space', 'OUTPUT 2', false],
  ])('THEN should only accept tax type codes with %s', (_, selectedElementValue, expected) => {
    const result = xeroTaxMappingValidationSchema.safeParse({ default: { selectedElementValue } })

    expect(result.success).toBe(expected)
  })
})
