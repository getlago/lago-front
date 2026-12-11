import { render, screen } from '@testing-library/react'

import { Checkbox } from '../Checkbox'

const mockTranslate = jest.fn((key: string) => `translated_${key}`)

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: mockTranslate,
  }),
}))

describe('Checkbox', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an error', () => {
    describe('WHEN the error is a translation key', () => {
      it('THEN should display its translation', () => {
        render(<Checkbox label="Accept" error="text_fieldrequired" />)

        expect(screen.getByText('translated_text_fieldrequired')).toBeInTheDocument()
        expect(mockTranslate).toHaveBeenCalledWith('text_fieldrequired')
      })
    })

    describe('WHEN the error is an already-translated sentence', () => {
      it('THEN should display it as-is without translating it again', () => {
        render(<Checkbox label="Accept" error="Le champ est requis" />)

        expect(screen.getByText('Le champ est requis')).toBeInTheDocument()
        expect(mockTranslate).not.toHaveBeenCalledWith('Le champ est requis')
      })
    })
  })
})
