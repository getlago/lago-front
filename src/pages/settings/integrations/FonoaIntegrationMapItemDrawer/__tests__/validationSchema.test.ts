import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

import { fonoaMappingValidationSchema } from '../validationSchema'

const option = (externalId: string, externalName: string) =>
  stringifyOptionValue({ externalId, externalName, externalAccountCode: '' })

describe('fonoaMappingValidationSchema', () => {
  describe('GIVEN a single billing entity', () => {
    it.each([
      ['an empty value', '', true],
      ['an undefined value', undefined, true],
      ['a tax code with a label', option('TC-1', 'Standard rate'), true],
      ['a tax code without a label', option('TC-1', ''), true],
      ['an option missing its code', option('', 'Standard rate'), false],
    ])('THEN should require a tax code with %s', (_, selectedElementValue, expected) => {
      const result = fonoaMappingValidationSchema.safeParse({
        default: { selectedElementValue },
      })

      expect(result.success).toBe(expected)
    })
  })
})
