import { RateCardRateBillingIntervalUnitEnum } from '~/generated/graphql'

import { buildRateCard, STORAGE_FILTER } from './fixtures'

import { findSourceRateCard, getGrantInterval } from '../sourceRateCard'

const { Month, Year } = RateCardRateBillingIntervalUnitEnum

const buildPhase = (
  billingIntervalCount: number | null,
  billingIntervalUnit: RateCardRateBillingIntervalUnitEnum | null,
) => ({
  id: 'phase-2',
  rateOverride: { billingIntervalCount, billingIntervalUnit },
})

describe('findSourceRateCard', () => {
  const unfiltered = buildRateCard({ id: 'unfiltered' })
  const filtered = buildRateCard({ id: 'filtered', productFilter: STORAGE_FILTER })

  describe('GIVEN cards with and without a product filter', () => {
    it.each([
      ['no filter', null, 'unfiltered'],
      ['an emptied filter', '', 'unfiltered'],
      ['the filter', 'europe', 'filtered'],
    ])('WHEN the slice has %s THEN should match that exact slice', (_, productFilterCode, id) => {
      expect(
        findSourceRateCard([filtered, unfiltered], { productCode: 'storage', productFilterCode })
          ?.id,
      ).toBe(id)
    })
  })

  describe('GIVEN no card on the slice', () => {
    it('THEN should not fall back to the unfiltered card', () => {
      expect(
        findSourceRateCard([unfiltered], { productCode: 'storage', productFilterCode: 'europe' }),
      ).toBeUndefined()
    })
  })

  describe('GIVEN several cards on the slice', () => {
    it('THEN should pick the oldest, then the lowest id', () => {
      const cards = [
        buildRateCard({ id: 'c', createdAt: '2026-02-01T00:00:00Z' }),
        buildRateCard({ id: 'b' }),
        buildRateCard({ id: 'a' }),
      ]

      expect(findSourceRateCard(cards, { productCode: 'storage' })?.id).toBe('a')
    })
  })
})

describe('getGrantInterval', () => {
  describe('GIVEN a card without active rate', () => {
    it('THEN should return no interval', () => {
      expect(getGrantInterval(buildRateCard({ activeRate: null }))).toBeUndefined()
    })
  })

  describe('GIVEN a card with an active rate', () => {
    it.each([
      ['no override', [{ id: 'phase-1', rateOverride: null }]],
      ['an override leaving the interval alone', [buildPhase(null, null)]],
      ['an override repeating the interval', [buildPhase(1, Month)]],
    ])('WHEN phases have %s THEN should return the rate interval', (_, ratePhases) => {
      expect(getGrantInterval(buildRateCard({ ratePhases }))).toEqual({ count: 1, unit: Month })
    })

    it.each([
      ['count', buildPhase(3, null)],
      ['unit', buildPhase(null, Year)],
    ])('WHEN a phase changes the %s THEN should return no interval', (_, phase) => {
      expect(getGrantInterval(buildRateCard({ ratePhases: [phase] }))).toBeUndefined()
    })
  })
})
