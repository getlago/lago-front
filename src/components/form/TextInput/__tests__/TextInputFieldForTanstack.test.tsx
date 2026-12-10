import { render } from '@testing-library/react'

import { useFieldContext } from '~/hooks/forms/formContext'

import TextInputField from '../TextInputFieldForTanstack'

const mockTranslate = jest.fn((key: string) => `translated_${key}`)

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: mockTranslate,
  }),
}))

const mockHandleChange = jest.fn()
const mockHandleBlur = jest.fn()

const createMockField = (errors: Array<{ message: string }> = []) => ({
  name: 'testField',
  state: { value: '' },
  store: {
    subscribe: jest.fn(() => jest.fn()),
    getState: jest.fn(() => ({
      meta: {
        errors,
        errorMap: {},
      },
      values: { testField: '' },
    })),
  },
  handleChange: mockHandleChange,
  handleBlur: mockHandleBlur,
})

jest.mock('~/hooks/forms/formContext', () => ({
  useFieldContext: jest.fn(),
}))

jest.mock('@tanstack/react-form', () => ({
  useStore: jest.fn((store, selector) => selector(store.getState())),
}))

const mockedUseFieldContext = useFieldContext as jest.Mock

describe('TextInputFieldForTanstack', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('showOnlyErrors filtering', () => {
    it('shows all errors when showOnlyErrors is not provided', () => {
      const errors = [
        { message: 'text_error_1' },
        { message: 'text_error_2' },
        { message: 'text_error_3' },
      ]

      mockedUseFieldContext.mockReturnValue(createMockField(errors))

      render(<TextInputField />)

      expect(mockTranslate).toHaveBeenCalledWith('text_error_1')
      expect(mockTranslate).toHaveBeenCalledWith('text_error_2')
      expect(mockTranslate).toHaveBeenCalledWith('text_error_3')
    })

    it('filters errors to only show specified ones when showOnlyErrors is provided', () => {
      const errors = [
        { message: 'text_error_1' },
        { message: 'text_error_2' },
        { message: 'text_error_3' },
      ]

      mockedUseFieldContext.mockReturnValue(createMockField(errors))

      render(<TextInputField showOnlyErrors={['text_error_2']} />)

      expect(mockTranslate).not.toHaveBeenCalledWith('text_error_1')
      expect(mockTranslate).toHaveBeenCalledWith('text_error_2')
      expect(mockTranslate).not.toHaveBeenCalledWith('text_error_3')
    })

    it('shows multiple specified errors when showOnlyErrors contains multiple values', () => {
      const errors = [
        { message: 'text_error_1' },
        { message: 'text_error_2' },
        { message: 'text_error_3' },
      ]

      mockedUseFieldContext.mockReturnValue(createMockField(errors))

      render(<TextInputField showOnlyErrors={['text_error_1', 'text_error_3']} />)

      expect(mockTranslate).toHaveBeenCalledWith('text_error_1')
      expect(mockTranslate).not.toHaveBeenCalledWith('text_error_2')
      expect(mockTranslate).toHaveBeenCalledWith('text_error_3')
    })

    it('shows no errors when showOnlyErrors does not match any errors', () => {
      const errors = [{ message: 'text_error_1' }, { message: 'text_error_2' }]

      mockedUseFieldContext.mockReturnValue(createMockField(errors))

      render(<TextInputField showOnlyErrors={['non_existent_error']} />)

      expect(mockTranslate).not.toHaveBeenCalledWith('text_error_1')
      expect(mockTranslate).not.toHaveBeenCalledWith('text_error_2')
    })

    it('shows no errors when there are no errors and showOnlyErrors is provided', () => {
      mockedUseFieldContext.mockReturnValue(createMockField([]))

      render(<TextInputField showOnlyErrors={['text_error_1']} />)

      expect(mockTranslate).not.toHaveBeenCalled()
    })

    it('shows no errors when there are no errors and showOnlyErrors is not provided', () => {
      mockedUseFieldContext.mockReturnValue(createMockField([]))

      render(<TextInputField />)

      expect(mockTranslate).not.toHaveBeenCalled()
    })
  })

  it('translates errors once using the contextual translator', () => {
    mockedUseFieldContext.mockReturnValue(createMockField([{ message: 'text_error_1' }]))
    const translateError = jest.fn(() => 'Erreur du client')
    const { getByText } = render(<TextInputField translateError={translateError} />)

    expect(getByText('Erreur du client')).toBeInTheDocument()
    expect(translateError).toHaveBeenCalledWith('text_error_1')
    expect(mockTranslate).not.toHaveBeenCalledWith('Erreur du client')
    expect(mockTranslate).not.toHaveBeenCalledWith('text_error_1')
  })

  describe('GIVEN a server error already translated before reaching the field', () => {
    describe('WHEN it is rendered', () => {
      it('THEN should display the sentence without translating it again', () => {
        mockedUseFieldContext.mockReturnValue(createMockField([{ message: 'Le code existe déjà' }]))

        const { getByText } = render(<TextInputField />)

        expect(getByText('Le code existe déjà')).toBeInTheDocument()
        expect(mockTranslate).not.toHaveBeenCalled()
      })
    })
  })

  describe('errorOverride', () => {
    it('replaces the field errors with the override string', () => {
      mockedUseFieldContext.mockReturnValue(createMockField([{ message: 'text_error_1' }]))

      const { getByText, queryByText } = render(
        <TextInputField errorOverride="Custom override error" />,
      )

      expect(getByText('Custom override error')).toBeInTheDocument()
      // the field meta error is not displayed
      expect(queryByText('translated_text_error_1')).not.toBeInTheDocument()
    })

    it('falls back to the field errors when omitted', () => {
      mockedUseFieldContext.mockReturnValue(createMockField([{ message: 'text_error_1' }]))

      render(<TextInputField />)

      expect(mockTranslate).toHaveBeenCalledWith('text_error_1')
    })
  })
})
