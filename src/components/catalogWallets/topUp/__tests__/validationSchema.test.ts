import { PRIORITY_RANGE_ERROR } from '~/components/catalogWallets/drawer/validationSchema'

import {
  CREDIT_AMOUNT_POSITIVE_ERROR,
  EXTERNAL_ID_TOO_LONG_ERROR,
  TOP_UP_FORM_DEFAULTS,
  topUpFormSchema,
  TopUpFormValues,
} from '../validationSchema'

const buildValues = (overrides: Partial<TopUpFormValues> = {}): TopUpFormValues => ({
  ...TOP_UP_FORM_DEFAULTS,
  creditAmount: '10',
  ...overrides,
})

const getIssues = (values: TopUpFormValues): Array<{ path: PropertyKey[]; message: string }> => {
  const result = topUpFormSchema.safeParse(values)

  return result.success ? [] : result.error.issues.map(({ path, message }) => ({ path, message }))
}

describe('topUpFormSchema', () => {
  describe('GIVEN the defaults', () => {
    it('THEN should reject them because the credit amount is required', () => {
      const issues = getIssues(TOP_UP_FORM_DEFAULTS)

      expect(issues).toEqual([{ path: ['creditAmount'], message: expect.any(String) }])
      expect(issues[0].message).not.toBe(CREDIT_AMOUNT_POSITIVE_ERROR)
    })
  })

  describe('GIVEN the credit amount', () => {
    it.each([{ creditAmount: '10' }, { creditAmount: 5 }, { creditAmount: '0.01' }])(
      'THEN should accept $creditAmount',
      ({ creditAmount }) => {
        expect(getIssues(buildValues({ creditAmount }))).toEqual([])
      },
    )

    it('THEN should report a required error when undefined', () => {
      expect(getIssues(buildValues({ creditAmount: undefined }))).toEqual([
        { path: ['creditAmount'], message: expect.any(String) },
      ])
    })

    it.each([{ creditAmount: '0' }, { creditAmount: 0 }, { creditAmount: '-1' }])(
      'THEN should reject $creditAmount with the positive amount error',
      ({ creditAmount }) => {
        expect(getIssues(buildValues({ creditAmount }))).toEqual([
          { path: ['creditAmount'], message: CREDIT_AMOUNT_POSITIVE_ERROR },
        ])
      },
    )
  })

  describe('GIVEN the external id', () => {
    it.each([
      ['empty', ''],
      ['255 characters', 'a'.repeat(255)],
      ['255 characters with surrounding spaces', ` ${'a'.repeat(255)} `],
    ])('THEN should accept an id that is %s', (_, externalId) => {
      expect(getIssues(buildValues({ externalId }))).toEqual([])
    })

    it('THEN should reject an id over 255 characters with the length error', () => {
      expect(getIssues(buildValues({ externalId: 'a'.repeat(256) }))).toEqual([
        { path: ['externalId'], message: EXTERNAL_ID_TOO_LONG_ERROR },
      ])
    })
  })

  describe('GIVEN the priority', () => {
    it.each(['', '1', '50'])('THEN should accept "%s"', (priority) => {
      expect(getIssues(buildValues({ priority }))).toEqual([])
    })

    it.each(['0', '51', '1.5'])('THEN should reject "%s" with the range error', (priority) => {
      expect(getIssues(buildValues({ priority }))).toEqual([
        { path: ['priority'], message: PRIORITY_RANGE_ERROR },
      ])
    })
  })

  describe('GIVEN metadata', () => {
    it('THEN should accept unique keys', () => {
      const metadata = [
        { key: 'a', value: '1' },
        { key: 'b', value: '2' },
      ]

      expect(getIssues(buildValues({ metadata }))).toEqual([])
    })

    it('THEN should reject duplicate keys', () => {
      const metadata = [
        { key: 'a', value: '1' },
        { key: 'a', value: '2' },
      ]
      const issues = getIssues(buildValues({ metadata }))

      expect(issues.length).toBeGreaterThan(0)
      expect(issues.every(({ path }) => path[0] === 'metadata')).toBe(true)
    })
  })
})
