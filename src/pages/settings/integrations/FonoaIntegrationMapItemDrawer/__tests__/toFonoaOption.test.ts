import { stringifyOptionValue } from '~/pages/settings/integrations/common/stringifyOptionValue'

import { toFonoaOption } from '../toFonoaOption'

describe('toFonoaOption', () => {
  describe('GIVEN a tax code with a label', () => {
    it('THEN should show the label and the code below it', () => {
      expect(toFonoaOption({ externalId: 'TC-1', externalName: 'Standard rate' })).toEqual({
        label: 'Standard rate',
        description: 'TC-1',
        value: stringifyOptionValue({
          externalId: 'TC-1',
          externalName: 'Standard rate',
          externalAccountCode: '',
        }),
      })
    })
  })

  describe.each([null, undefined, ''])('GIVEN a tax code whose label is %p', (externalName) => {
    it('THEN should show the code as the label', () => {
      expect(toFonoaOption({ externalId: 'TC-2', externalName })).toEqual({
        label: 'TC-2',
        description: 'TC-2',
        value: stringifyOptionValue({
          externalId: 'TC-2',
          externalName: '',
          externalAccountCode: '',
        }),
      })
    })
  })
})
