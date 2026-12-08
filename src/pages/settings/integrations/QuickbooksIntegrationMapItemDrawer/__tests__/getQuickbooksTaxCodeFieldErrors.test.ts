import { getQuickbooksTaxCodeFieldErrors } from '../getQuickbooksTaxCodeFieldErrors'

const buildError = (details: Record<string, string[]>) => ({
  message: 'Unprocessable Entity',
  extensions: { code: 'unprocessable_entity', details },
})

describe('getQuickbooksTaxCodeFieldErrors', () => {
  describe('GIVEN a refused tax code', () => {
    describe('WHEN the errors are mapped', () => {
      it.each([
        ['tax_rate_must_be_zero', 'text_1796058854764quneh5btjjg'],
        ['tax_code_not_found', 'text_1796058854764rhopz4dn1fo'],
      ])('THEN %s should go on the field of its billing entity', (code, message) => {
        expect(
          getQuickbooksTaxCodeFieldErrors({ 'be-1': [buildError({ externalId: [code] })] }),
        ).toEqual({
          'be-1.selectedElementValue': { message, path: ['be-1', 'selectedElementValue'] },
        })
      })
    })
  })

  describe('GIVEN another error', () => {
    describe('WHEN the errors are mapped', () => {
      it('THEN should return no field error', () => {
        expect(
          getQuickbooksTaxCodeFieldErrors({
            default: [buildError({ externalId: ['value_is_invalid'] })],
            'be-1': [{ message: 'Internal error', extensions: { code: 'internal_error' } }],
          }),
        ).toEqual({})
      })
    })
  })
})
