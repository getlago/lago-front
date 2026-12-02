import { AggregationTypeEnum, RoundingFunctionEnum } from '~/generated/graphql'
import {
  AggregateOnTab,
  BillableMetricFormValues,
  billableMetricValidationSchema,
} from '~/pages/createBillableMetric/validationSchema'

const VALID_VALUES: BillableMetricFormValues = {
  name: 'My metric',
  code: 'my_metric',
  description: '',
  expression: '',
  aggregationType: AggregationTypeEnum.SumAgg,
  fieldName: 'amount',
  recurring: false,
  aggregateOnTab: AggregateOnTab.UniqueField,
  roundingFunction: undefined,
  roundingPrecision: undefined,
  filters: [],
}

const invalidFields = (overrides: Partial<BillableMetricFormValues> = {}): string[] => {
  const result = billableMetricValidationSchema.safeParse({ ...VALID_VALUES, ...overrides })

  if (result.success) return []

  return [...new Set(result.error.issues.map((issue) => issue.path.join('.')))].sort()
}

const messagesFor = (
  field: string,
  overrides: Partial<BillableMetricFormValues> = {},
): string[] => {
  const result = billableMetricValidationSchema.safeParse({ ...VALID_VALUES, ...overrides })

  if (result.success) return []

  return result.error.issues
    .filter((issue) => issue.path.join('.') === field)
    .map((issue) => issue.message)
}

describe('billableMetricValidationSchema', () => {
  describe('GIVEN a fully filled form', () => {
    describe('WHEN every required field is set', () => {
      it('THEN should report no error', () => {
        expect(invalidFields()).toEqual([])
      })
    })
  })

  describe('GIVEN the always-required fields', () => {
    describe('WHEN name, code or aggregationType is missing', () => {
      it.each([
        ['name', { name: '' }, 'name'],
        ['code', { code: '' }, 'code'],
        ['aggregationType', { aggregationType: undefined }, 'aggregationType'],
      ])('THEN should flag a missing %s', (_label, overrides, expectedField) => {
        expect(invalidFields(overrides as Partial<BillableMetricFormValues>)).toContain(
          expectedField,
        )
      })
    })
  })

  describe('GIVEN the aggregate-on tab drives the expression', () => {
    describe('WHEN the custom expression tab is selected without an expression', () => {
      it('THEN should flag the expression', () => {
        expect(
          invalidFields({ aggregateOnTab: AggregateOnTab.CustomExpression, expression: '' }),
        ).toContain('expression')
      })
    })

    describe('WHEN the unique field tab is selected without an expression', () => {
      it('THEN should not flag the expression', () => {
        expect(
          invalidFields({ aggregateOnTab: AggregateOnTab.UniqueField, expression: '' }),
        ).not.toContain('expression')
      })
    })
  })

  describe('GIVEN the aggregation type drives the field name', () => {
    describe('WHEN an aggregation needing a field name has none', () => {
      it.each([
        AggregationTypeEnum.SumAgg,
        AggregationTypeEnum.UniqueCountAgg,
        AggregationTypeEnum.MaxAgg,
        AggregationTypeEnum.LatestAgg,
        AggregationTypeEnum.WeightedSumAgg,
      ])('THEN should flag the field name for %s', (aggregationType) => {
        expect(invalidFields({ aggregationType, fieldName: '' })).toContain('fieldName')
      })
    })

    describe('WHEN the aggregation needs no field name', () => {
      it.each([AggregationTypeEnum.CountAgg, AggregationTypeEnum.CustomAgg])(
        'THEN should not flag the field name for %s',
        (aggregationType) => {
          expect(invalidFields({ aggregationType, fieldName: '' })).not.toContain('fieldName')
        },
      )
    })
  })

  describe('GIVEN a rounding precision', () => {
    describe('WHEN it holds a number or a numeric string', () => {
      it.each([[2], ['2'], [''], [undefined]])(
        'THEN should accept %p',
        (roundingPrecision: number | string | undefined) => {
          expect(
            invalidFields({
              roundingFunction: RoundingFunctionEnum.Round,
              roundingPrecision,
            }),
          ).toEqual([])
        },
      )
    })

    describe('WHEN it holds a non-numeric string', () => {
      it('THEN should flag the rounding precision', () => {
        expect(
          invalidFields({
            roundingFunction: RoundingFunctionEnum.Round,
            roundingPrecision: 'abc',
          }),
        ).toContain('roundingPrecision')
      })
    })

    describe('WHEN it holds nothing but whitespace', () => {
      // `Number('  ')` is 0, which would otherwise save a blank field as a zero.
      it.each([
        ['spaces', '   '],
        ['a tab', '\t'],
        ['a newline', '\n'],
        ['mixed', ' \t \n '],
      ])('THEN should flag %s', (_label, roundingPrecision) => {
        expect(
          invalidFields({ roundingFunction: RoundingFunctionEnum.Round, roundingPrecision }),
        ).toContain('roundingPrecision')
      })
    })

    describe('WHEN it is not a whole, non-negative count of digits', () => {
      it.each([
        ['a decimal', 1.5],
        ['a decimal string', '2.5'],
        ['a negative number', -3],
        ['a negative string', '-3'],
      ])('THEN should flag %s', (_label, roundingPrecision) => {
        expect(
          invalidFields({ roundingFunction: RoundingFunctionEnum.Round, roundingPrecision }),
        ).toContain('roundingPrecision')
      })
    })

    describe('WHEN the rounding function was cleared and a value lingers', () => {
      // The precision input is hidden without a function and the mapper drops the
      // value, so a leftover must not block the save with an invisible error.
      it.each([
        ['a negative number', -3],
        ['a decimal', 1.5],
        ['a non-numeric string', 'abc'],
        ['whitespace', '   '],
      ])('THEN should not flag %s', (_label, roundingPrecision) => {
        expect(invalidFields({ roundingFunction: undefined, roundingPrecision })).toEqual([])
      })
    })

    describe('WHEN it holds a number padded with whitespace', () => {
      it('THEN should accept it', () => {
        expect(
          invalidFields({ roundingFunction: RoundingFunctionEnum.Round, roundingPrecision: ' 5 ' }),
        ).toEqual([])
      })
    })
  })

  describe('GIVEN filters', () => {
    describe('WHEN a filter row is complete', () => {
      it('THEN should report no error', () => {
        expect(invalidFields({ filters: [{ key: 'region', values: [{ value: 'eu' }] }] })).toEqual(
          [],
        )
      })
    })

    describe('WHEN a filter row has no key', () => {
      it('THEN should flag that row key', () => {
        expect(invalidFields({ filters: [{ key: '', values: [{ value: 'eu' }] }] })).toEqual([
          'filters.0.key',
        ])
      })
    })

    describe('WHEN a filter row key is only whitespace', () => {
      // `mapFromFormToApi` trims the key before saving, so a whitespace-only key
      // would otherwise save as an empty string with no client-side error shown.
      it('THEN should flag that row key', () => {
        expect(invalidFields({ filters: [{ key: '   ', values: [{ value: 'eu' }] }] })).toEqual([
          'filters.0.key',
        ])
      })
    })

    describe('WHEN a filter row has no value', () => {
      it('THEN should flag that row values', () => {
        expect(invalidFields({ filters: [{ key: 'region', values: [] }] })).toEqual([
          'filters.0.values',
        ])
      })
    })

    describe('WHEN two filter rows share the same key', () => {
      it('THEN should flag both row keys with the duplicate-key message', () => {
        const filters = [
          { key: 'region', values: [{ value: 'eu' }] },
          { key: 'region', values: [{ value: 'us' }] },
        ]

        expect(invalidFields({ filters })).toEqual(['filters.0.key', 'filters.1.key'])
        expect(messagesFor('filters.0.key', { filters })).toEqual(['text_65eadc457f316200770db19c'])
      })
    })

    describe('WHEN two filter row keys differ only by surrounding whitespace', () => {
      // `mapFromFormToApi` trims both before saving, so they would otherwise collide
      // on save as the same key while passing this check as distinct.
      it('THEN should flag both row keys with the duplicate-key message', () => {
        const filters = [
          { key: 'region', values: [{ value: 'eu' }] },
          { key: ' region ', values: [{ value: 'us' }] },
        ]

        expect(invalidFields({ filters })).toEqual(['filters.0.key', 'filters.1.key'])
        expect(messagesFor('filters.0.key', { filters })).toEqual(['text_65eadc457f316200770db19c'])
      })
    })

    describe('WHEN only one of several filter rows is invalid', () => {
      it('THEN should flag that row only', () => {
        expect(
          invalidFields({
            filters: [
              { key: 'region', values: [{ value: 'eu' }] },
              { key: 'plan', values: [] },
            ],
          }),
        ).toEqual(['filters.1.values'])
      })
    })
  })
})
