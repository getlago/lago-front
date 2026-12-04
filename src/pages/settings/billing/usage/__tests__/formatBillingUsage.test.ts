import { Settings } from 'luxon'

import { getTranslations, LocaleEnum, translateKey } from '~/core/translations'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import { BillingUsageLine } from '../../common/types'
import { formatBillingUsagePeriod, formatBillingUsageQuantity } from '../formatBillingUsage'

// The real English copy, so each expectation reads as the page shows it.
let translate: TranslateFunc

const initialDefaultZone = Settings.defaultZone

beforeAll(async () => {
  const translations = await getTranslations(LocaleEnum.en)

  translate = (key, data, plural) =>
    translateKey({ translations, locale: LocaleEnum.en, appEnv: undefined }, key, data, plural)
})

afterEach(() => {
  Settings.defaultZone = initialDefaultZone
})

describe('formatBillingUsage', () => {
  describe('formatBillingUsageQuantity', () => {
    it.each<[BillingUsageLine['unit'], string, string]>([
      ['unit', '1.0', '1.00 unit'],
      ['unit', '3', '3.00 units'],
      ['unit', '1.5', '1.50 units'],
      ['unit', '0.125', '0.125 units'],
      ['usd', '18432.55', '18,432.55 USD'],
      ['usd', '18432.5', '18,432.50 USD'],
      ['usd', '1000000.0', '1,000,000 USD'],
      ['usd', '0.005', '0.005 USD'],
      ['event', '1284311.0', '1,284,311 events'],
      ['event', '1', '1 event'],
      ['event', '0.0', '0 events'],
      [null, '5000000.0', '5,000,000'],
      [null, '12.75', '12.75'],
    ])('GIVEN %s units of %s THEN should read %s, without rounding', (unit, units, expected) => {
      expect(formatBillingUsageQuantity({ unit, units }, translate)).toBe(expected)
    })
  })

  describe('formatBillingUsagePeriod', () => {
    it.each(['UTC', 'America/Los_Angeles', 'Pacific/Kiritimati'])(
      'GIVEN a browser in %s THEN should show the same start and end days',
      (zone) => {
        Settings.defaultZone = zone

        expect(
          formatBillingUsagePeriod('2026-11-11T00:00:00Z', '2026-12-10T23:59:59Z', translate),
        ).toBe('From Nov 11, 2026 to Dec 10, 2026')
      },
    )
  })
})
