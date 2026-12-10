import baseTranslations from '../../../../translations/base.json'
import { isTranslationKey, translateFieldError, TRANSLATION_KEY_PATTERN } from '../translationKey'

describe('translationKey', () => {
  describe('GIVEN isTranslationKey', () => {
    it.each([
      ['a generated key', 'text_62b31e1f6a5b8b1b745ece48'],
      ['a hand-named key', 'text_17740184000000_total_results'],
      ['a timezone key', 'TZ_EUROPE_PARIS'],
    ])('THEN should accept %s', (_, value) => {
      expect(isTranslationKey(value)).toBe(true)
    })

    it.each([
      ['a translated sentence', 'This code already exists'],
      ['a sentence starting with the prefix', 'text_ with spaces'],
      ['a bare prefix', 'text_'],
      ['an unprefixed identifier', 'required_field'],
      ['an empty string', ''],
    ])('THEN should reject %s', (_, value) => {
      expect(isTranslationKey(value)).toBe(false)
    })
  })

  describe('GIVEN translateFieldError', () => {
    const translate = jest.fn((key: string) => `translated(${key})`)

    beforeEach(() => {
      translate.mockClear()
    })

    describe('WHEN the message is a translation key', () => {
      it('THEN should translate it exactly once', () => {
        expect(translateFieldError(translate, 'text_fieldrequired')).toBe(
          'translated(text_fieldrequired)',
        )
        expect(translate).toHaveBeenCalledTimes(1)
        expect(translate).toHaveBeenCalledWith('text_fieldrequired')
      })
    })

    describe('WHEN the message is an already-translated sentence', () => {
      it('THEN should return it unchanged without calling translate', () => {
        expect(translateFieldError(translate, 'Le code existe déjà')).toBe('Le code existe déjà')
        expect(translate).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the message is an error code that is not a translation key', () => {
      const originalNodeEnv = process.env.NODE_ENV
      let warnSpy: jest.SpyInstance

      beforeEach(() => {
        warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => undefined)
      })

      afterEach(() => {
        process.env.NODE_ENV = originalNodeEnv
        warnSpy.mockRestore()
      })

      it('THEN should return it unchanged and warn in development', () => {
        process.env.NODE_ENV = 'development'

        expect(translateFieldError(translate, 'wrongFormat')).toBe('wrongFormat')
        expect(translate).not.toHaveBeenCalled()
        expect(warnSpy).toHaveBeenCalledTimes(1)
      })

      it('THEN should not warn for a sentence in development', () => {
        process.env.NODE_ENV = 'development'

        translateFieldError(translate, 'Le code existe déjà')

        expect(warnSpy).not.toHaveBeenCalled()
      })

      it('THEN should not warn outside development', () => {
        process.env.NODE_ENV = 'production'

        translateFieldError(translate, 'wrongFormat')

        expect(warnSpy).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN the base translation file', () => {
    it('THEN every key should match the translation key pattern', () => {
      const malformedKeys = Object.keys(baseTranslations).filter(
        (key) => !TRANSLATION_KEY_PATTERN.test(key),
      )

      expect(malformedKeys).toEqual([])
    })
  })
})
