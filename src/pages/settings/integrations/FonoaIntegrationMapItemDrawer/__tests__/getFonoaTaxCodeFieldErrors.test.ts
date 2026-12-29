import { getFonoaTaxCodeFieldErrors } from '../getFonoaTaxCodeFieldErrors'

const buildError = (details: Record<string, string[]>) => ({
  message: 'Unprocessable Entity',
  extensions: { code: 'unprocessable_entity', details },
})

describe('getFonoaTaxCodeFieldErrors', () => {
  describe('GIVEN a tax code that is not in the imported list', () => {
    describe('WHEN the errors are mapped', () => {
      it('THEN should go on the field of its billing entity', () => {
        expect(
          getFonoaTaxCodeFieldErrors({
            'be-1': [buildError({ externalId: ['value_is_invalid'] })],
          }),
        ).toEqual({
          'be-1.selectedElementValue': {
            message: 'text_1797889460615bna8do81yqa',
            path: ['be-1', 'selectedElementValue'],
          },
        })
      })
    })
  })

  describe('GIVEN another error', () => {
    describe('WHEN the errors are mapped', () => {
      it('THEN should return no field error', () => {
        expect(
          getFonoaTaxCodeFieldErrors({
            default: [buildError({ externalId: ['tax_code_not_found'] })],
            'be-1': [{ message: 'Internal error', extensions: { code: 'internal_error' } }],
          }),
        ).toEqual({})
      })
    })
  })
})
