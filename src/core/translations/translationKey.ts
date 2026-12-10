import type { TranslateFunc } from '~/hooks/core/useInternationalization'

// Imported by scripts/translations/ensure-translations-consistency.js under Node type
// stripping: keep this file free of runtime imports and non-erasable TypeScript syntax.
export const TRANSLATION_KEY_PATTERN = /^(text|TZ)_\w+$/

export const isTranslationKey = (value: string): boolean => TRANSLATION_KEY_PATTERN.test(value)

// A string without the `text_` (or `TZ_`) prefix is never looked up: it is shown as-is.
export const translateFieldError = (translate: TranslateFunc, message: string): string => {
  if (isTranslationKey(message)) return translate(message)

  if (process.env.NODE_ENV === 'development' && /^\w+$/.test(message)) {
    // eslint-disable-next-line no-console
    console.warn(`Field error "${message}" is not a translation key: it is shown as-is.`)
  }

  return message
}
