import { AnyFormApi } from '@tanstack/react-form'

import {
  getThresholdCodeErrors,
  getThresholdFieldErrorsFromForm,
  patchThreshold,
  setResolved,
  setThresholdErrors,
  SortableThreshold,
  sortAndFormatThresholds,
  withTriggered,
} from '~/components/alerts/utils'
import { CurrencyEnum, NotifyOnEnum, ThresholdInput } from '~/generated/graphql'

type TestThreshold = SortableThreshold & { code?: string | null }

const threshold = (overrides: Partial<TestThreshold> = {}) => ({
  code: 'threshold-code',
  recurring: false,
  value: '1000',
  ...overrides,
})

describe('sortAndFormatThresholds', () => {
  describe('GIVEN an alert holding amounts', () => {
    describe('WHEN formatting its thresholds', () => {
      it('THEN should deserialize the value from cents', () => {
        const result = sortAndFormatThresholds([threshold()], CurrencyEnum.Usd, false)

        expect(result).toEqual([expect.objectContaining({ value: '10' })])
      })

      it('THEN should keep the other threshold fields untouched', () => {
        const result = sortAndFormatThresholds(
          [threshold({ code: 'my-code' })],
          CurrencyEnum.Usd,
          false,
        )

        expect(result).toEqual([{ code: 'my-code', recurring: false, value: '10' }])
      })
    })
  })

  describe('GIVEN an alert holding units', () => {
    describe('WHEN formatting its thresholds', () => {
      it.each([
        ['12.99', '12'],
        ['12', '12'],
        ['0.5', '0'],
      ])('THEN should truncate %s to %s', (value, expected) => {
        const result = sortAndFormatThresholds([threshold({ value })], CurrencyEnum.Usd, true)

        expect(result).toEqual([expect.objectContaining({ value: expected })])
      })
    })
  })

  describe('GIVEN a recurring threshold placed first', () => {
    describe('WHEN formatting the thresholds', () => {
      it('THEN should move it last, since the table maps row indexes on that order', () => {
        const result = sortAndFormatThresholds(
          [
            threshold({ code: 'recurring', recurring: true, value: '5' }),
            threshold({ code: 'first', value: '10' }),
            threshold({ code: 'second', value: '20' }),
          ],
          CurrencyEnum.Usd,
          true,
        )

        expect(result.map(({ code }) => code)).toEqual(['first', 'second', 'recurring'])
      })
    })
  })

  describe('GIVEN non-recurring thresholds with an empty value', () => {
    describe('WHEN formatting the thresholds', () => {
      it('THEN should push the empty ones after the filled ones', () => {
        const result = sortAndFormatThresholds(
          [threshold({ code: 'empty', value: '' }), threshold({ code: 'filled', value: '10' })],
          CurrencyEnum.Usd,
          true,
        )

        expect(result.map(({ code }) => code)).toEqual(['filled', 'empty'])
      })
    })
  })

  describe('GIVEN no threshold at all', () => {
    describe('WHEN formatting the thresholds', () => {
      it('THEN should return an empty list', () => {
        expect(sortAndFormatThresholds([], CurrencyEnum.Usd, false)).toEqual([])
      })
    })
  })
})

describe('patchThreshold', () => {
  const baseThreshold: ThresholdInput = { code: 'initial-code', recurring: false, value: '100' }

  describe('GIVEN a code cell', () => {
    describe('WHEN it receives a value', () => {
      it('THEN should store it and leave the other fields untouched', () => {
        expect(patchThreshold(baseThreshold, 'code', 'new-code')).toEqual({
          code: 'new-code',
          recurring: false,
          value: '100',
        })
      })
    })

    describe('WHEN it is emptied', () => {
      it('THEN should store no code rather than the "undefined" string', () => {
        expect(patchThreshold(baseThreshold, 'code', undefined).code).toBeUndefined()
      })
    })
  })

  describe('GIVEN a value cell', () => {
    describe('WHEN it receives a value', () => {
      it('THEN should store it as a string', () => {
        expect(patchThreshold(baseThreshold, 'value', 250).value).toBe('250')
      })
    })

    describe('WHEN it is emptied', () => {
      it('THEN should store an empty string, as the API type requires one', () => {
        expect(patchThreshold(baseThreshold, 'value', undefined).value).toBe('')
      })
    })
  })

  describe('GIVEN the recurring flag', () => {
    describe('WHEN it is toggled', () => {
      it('THEN should store a real boolean', () => {
        expect(patchThreshold(baseThreshold, 'recurring', true).recurring).toBe(true)
      })
    })
  })

  describe('GIVEN any patch', () => {
    describe('WHEN it is applied', () => {
      it('THEN should not mutate the original threshold', () => {
        patchThreshold(baseThreshold, 'value', '999')

        expect(baseThreshold.value).toBe('100')
      })
    })
  })
})

const TRIGGERED = [NotifyOnEnum.Triggered]
const TRIGGERED_AND_RESOLVED = [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved]

describe('setResolved', () => {
  it('round-trips an opt-in without changing other values', () => {
    const notifyOn = [NotifyOnEnum.Triggered, NotifyOnEnum.Triggered]

    expect(setResolved(setResolved(notifyOn, true), false)).toEqual(notifyOn)
    expect(setResolved(setResolved(TRIGGERED, true), false)).toEqual(TRIGGERED)
  })

  it('removes only resolved', () => {
    expect(setResolved(TRIGGERED_AND_RESOLVED, false)).toEqual(TRIGGERED)
  })

  it('leaves an already opted-in array untouched', () => {
    const notifyOn = [NotifyOnEnum.Resolved, NotifyOnEnum.Triggered]

    expect(setResolved(notifyOn, true)).toBe(notifyOn)
  })

  it('defaults a missing array to triggered', () => {
    expect(setResolved(undefined, false)).toEqual(TRIGGERED)
  })
})

describe('withTriggered', () => {
  it('preserves an array that already includes triggered', () => {
    expect(withTriggered(TRIGGERED_AND_RESOLVED)).toBe(TRIGGERED_AND_RESOLVED)
  })

  it('adds triggered without dropping existing values', () => {
    expect(withTriggered([NotifyOnEnum.Resolved])).toEqual(TRIGGERED_AND_RESOLVED)
    expect(withTriggered(null)).toEqual(TRIGGERED)
  })
})

describe('sortAndFormatThresholds with notifyOn', () => {
  describe('GIVEN one-time and recurring thresholds holding notifyOn', () => {
    it('THEN should carry notifyOn on every row', () => {
      const result = sortAndFormatThresholds(
        [
          threshold({ code: 'every', recurring: true, value: '500', notifyOn: TRIGGERED }),
          threshold({ code: 'hard', value: '1000', notifyOn: TRIGGERED_AND_RESOLVED }),
        ],
        CurrencyEnum.Usd,
        false,
      )

      expect(result).toEqual([
        { code: 'hard', recurring: false, value: '10', notifyOn: TRIGGERED_AND_RESOLVED },
        { code: 'every', recurring: true, value: '5', notifyOn: TRIGGERED },
      ])
    })
  })
})

describe('patchThreshold with notifyOn', () => {
  const baseThreshold: ThresholdInput = {
    code: 'hard',
    recurring: false,
    value: '10',
    notifyOn: TRIGGERED,
  }

  it('WHEN set to true THEN should store [triggered, resolved]', () => {
    expect(patchThreshold(baseThreshold, 'notifyOn', true).notifyOn).toEqual(TRIGGERED_AND_RESOLVED)
  })

  it('WHEN set back to false THEN should store [triggered]', () => {
    expect(
      patchThreshold({ ...baseThreshold, notifyOn: TRIGGERED_AND_RESOLVED }, 'notifyOn', false)
        .notifyOn,
    ).toEqual(TRIGGERED)
  })

  it('WHEN another cell changes THEN should keep notifyOn untouched', () => {
    const optedIn = { ...baseThreshold, notifyOn: TRIGGERED_AND_RESOLVED }

    expect(patchThreshold(optedIn, 'value', '20').notifyOn).toEqual(TRIGGERED_AND_RESOLVED)
    expect(patchThreshold(optedIn, 'code', 'renamed').notifyOn).toEqual(TRIGGERED_AND_RESOLVED)
  })
})

describe('getThresholdCodeErrors', () => {
  const REQUIRED = 'text_1792439710542tbnwvrxl0g7'
  const NOT_UNIQUE = 'text_17924397105421fihqq5j6ns'

  const row = (overrides: Partial<ThresholdInput> = {}): ThresholdInput => ({
    code: 'code',
    recurring: false,
    value: '10',
    notifyOn: TRIGGERED,
    ...overrides,
  })

  it('GIVEN no threshold notifying when resolved THEN should report nothing, even without codes', () => {
    expect(getThresholdCodeErrors([row({ code: '' }), row({ code: undefined })])).toEqual({})
  })

  it.each([[''], ['  '], [undefined], [null]])(
    'GIVEN an opted-in threshold with code %p THEN should require a code on that row',
    (code) => {
      expect(
        getThresholdCodeErrors([
          row({ code: 'warn' }),
          row({ code, notifyOn: TRIGGERED_AND_RESOLVED }),
        ]),
      ).toEqual({ 1: REQUIRED })
    },
  )

  it('GIVEN an opted-in threshold sharing its code THEN should flag both rows', () => {
    expect(
      getThresholdCodeErrors([
        row({ code: 'hard' }),
        row({ code: 'other' }),
        row({ code: 'hard', notifyOn: TRIGGERED_AND_RESOLVED }),
      ]),
    ).toEqual({ 0: NOT_UNIQUE, 2: NOT_UNIQUE })
  })

  it('GIVEN an opted-in threshold sharing its code with the recurring one THEN should flag both rows', () => {
    expect(
      getThresholdCodeErrors([
        row({ code: 'hard', notifyOn: TRIGGERED_AND_RESOLVED }),
        row({ code: 'hard', recurring: true }),
      ]),
    ).toEqual({ 0: NOT_UNIQUE, 1: NOT_UNIQUE })
  })

  it.each([[null], [undefined], ['not a list' as unknown as ThresholdInput[]]])(
    'GIVEN thresholds %p THEN should report nothing instead of throwing',
    (thresholds) => {
      expect(getThresholdCodeErrors(thresholds)).toEqual({})
    },
  )

  it('GIVEN opted-in thresholds with unique codes THEN should report nothing', () => {
    expect(
      getThresholdCodeErrors([
        row({ code: 'warn', notifyOn: TRIGGERED_AND_RESOLVED }),
        row({ code: 'hard', notifyOn: TRIGGERED_AND_RESOLVED }),
      ]),
    ).toEqual({})
  })
})

describe('getThresholdFieldErrorsFromForm', () => {
  it('maps nested code issues without recomputing their rule', () => {
    expect(
      getThresholdFieldErrorsFromForm({
        'thresholds[1].code': [{ message: 'fake-refine-rule', path: ['thresholds', 1, 'code'] }],
        'thresholds[0].value': [{ message: 'invalid-value' }],
        code: [{ message: 'invalid-alert-code' }],
      }),
    ).toEqual({ 1: 'fake-refine-rule' })
  })

  it('clears cells when the form no longer has issues', () => {
    expect(getThresholdFieldErrorsFromForm(undefined)).toEqual({})
  })
})

describe('getThresholdFieldErrorsFromForm with a field', () => {
  const FORM_ERRORS = {
    'thresholds[0].value': [{ message: 'value-issue', path: ['thresholds', 0, 'value'] }],
    'thresholds[2].notifyOn': [{ message: 'notify-issue', path: ['thresholds', 2, 'notifyOn'] }],
    'thresholds[1].code': [{ message: 'code-issue', path: ['thresholds', 1, 'code'] }],
    'thresholds[3].valueExtra': [{ message: 'lookalike-issue' }],
    value: [{ message: 'top-level-issue' }],
  }

  it.each([
    ['value', { 0: 'value-issue' }],
    ['code', { 1: 'code-issue' }],
  ] as const)(
    'GIVEN the %s field THEN should only map that field issues by row',
    (field, expected) => {
      expect(getThresholdFieldErrorsFromForm(FORM_ERRORS, field)).toEqual(expected)
    },
  )

  it('GIVEN no form errors THEN should report nothing', () => {
    expect(getThresholdFieldErrorsFromForm(undefined, 'value')).toEqual({})
  })
})

describe('setThresholdErrors', () => {
  const applyErrors = (
    details: Record<string, string[]> | undefined,
    messages?: Record<string, string>,
  ): { isApplied: boolean; fields: string[]; setErrorMap: jest.Mock } => {
    const setErrorMap = jest.fn()
    const formApi = { setErrorMap } as unknown as AnyFormApi
    const isApplied = setThresholdErrors(
      formApi,
      [{ message: 'Error', extensions: { details } }],
      messages,
    )

    return {
      isApplied,
      fields: Object.keys(setErrorMap.mock.calls[0]?.[0].onDynamic.fields ?? {}),
      setErrorMap,
    }
  }

  describe('GIVEN threshold errors with a known code', () => {
    it('WHEN several cells are refused THEN should flag each, notifyOn on the amount', () => {
      const { isApplied, fields } = applyErrors({
        'thresholds[0].value': ['duplicate_threshold_values'],
        'thresholds[1].code': ['duplicate_threshold_codes'],
        'thresholds[2].notifyOn': ['recurring_not_supported'],
      })

      expect(isApplied).toBe(true)
      expect(fields).toEqual(['thresholds[0].value', 'thresholds[1].code', 'thresholds[2].value'])
    })
  })

  describe('GIVEN errors it cannot place', () => {
    it.each([
      ['no details', undefined],
      ['another field', { code: ['duplicate_threshold_values'] }],
      ['an unknown code', { 'thresholds[0].value': ['value_is_invalid'] }],
    ])('WHEN there is %s THEN should report it and leave the form alone', (_, details) => {
      const { isApplied, setErrorMap } = applyErrors(details)

      expect(isApplied).toBe(false)
      expect(setErrorMap).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN messages extended by the caller', () => {
    it('WHEN the added code is returned THEN should flag the cell', () => {
      const { fields } = applyErrors(
        { 'thresholds[0].value': ['value_is_invalid'] },
        { value_is_invalid: 'message' },
      )

      expect(fields).toEqual(['thresholds[0].value'])
    })
  })
})
