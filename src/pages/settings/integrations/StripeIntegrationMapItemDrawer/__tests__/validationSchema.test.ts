import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

import { toStripeOption } from '../toStripeOption'
import { stripeMappingDefaultValues, stripeMappingValidationSchema } from '../validationSchema'

describe('stripeMappingValidationSchema', () => {
  it('starts with no product selected', () => {
    expect(stripeMappingDefaultValues).toEqual({ default: { selectedElementValue: '' } })
  })

  // An empty field is valid: saving it removes the mapping.
  it.each([
    ['an empty value', '', true],
    ['an undefined value', undefined, true],
    [
      'a Stripe product',
      toStripeOption({ externalId: 'prod_api', externalName: 'API calls' }).value,
      true,
    ],
    [
      'an option missing its name',
      stringifyOptionValue({ externalId: 'prod_api', externalName: '', externalAccountCode: '' }),
      false,
    ],
    [
      'an option missing its id',
      stringifyOptionValue({ externalId: '', externalName: 'API calls', externalAccountCode: '' }),
      false,
    ],
    ['a value that is not an option', 'prod_api', false],
  ])('answers the all-or-nothing rule with %s', (_, selectedElementValue, expected) => {
    const result = stripeMappingValidationSchema.safeParse({ default: { selectedElementValue } })

    expect(result.success).toBe(expected)
  })

  it('names the field of the entry that is incomplete', () => {
    const result = stripeMappingValidationSchema.safeParse({
      default: { selectedElementValue: 'prod_api' },
    })

    expect(result.error?.issues.map(({ path }) => path)).toEqual([
      ['default', 'selectedElementValue'],
    ])
  })
})
