import { FeatureFlags, setFeatureFlags } from '~/core/utils/featureFlags'
import { EventsStoreEnum, FeatureFlagEnum } from '~/generated/graphql'

import { isRouteGated, isRouteUnlocked } from '../isRouteAvailable'

const hasAccountTree = (flag: FeatureFlagEnum): boolean => flag === FeatureFlagEnum.AccountTree

describe('isRouteGated', () => {
  describe('GIVEN a route with no gate', () => {
    it('THEN should report it as ungated', () => {
      expect(isRouteGated({})).toBe(false)
    })
  })

  describe('GIVEN a gated route', () => {
    it.each([
      ['a feature flag', { featureFlag: FeatureFlagEnum.AccountTree }],
      ['a hiding feature flag', { hiddenWithFeatureFlag: FeatureFlagEnum.AccountTree }],
      ['a usage governance requirement', { requiresUsageGovernance: true }],
      ['an organization capability', { organizationCapability: 'realtimeUsageEnabled' as const }],
    ])('THEN should report a route gated by %s as gated', (_, route) => {
      expect(isRouteGated(route)).toBe(true)
    })
  })
})

describe('isRouteUnlocked', () => {
  describe('GIVEN a route gated by a feature flag only', () => {
    it.each([
      ['the flag is active', hasAccountTree, true],
      ['the flag is inactive', () => false, false],
    ])('THEN should return %s when %s', (_, hasFeatureFlag, expected) => {
      expect(
        isRouteUnlocked({
          route: { featureFlag: FeatureFlagEnum.AccountTree },
          hasFeatureFlag,
        }),
      ).toBe(expected)
    })
  })

  describe('GIVEN a route hidden by a feature flag and revealed by a local feature flag', () => {
    const route = {
      hiddenWithFeatureFlag: FeatureFlagEnum.AccountTree,
      revealedByLocalFeatureFlag: FeatureFlags.ENTITLEMENTS_V2,
    }

    afterEach(() => {
      localStorage.clear()
    })

    it.each([
      ['unlocked', 'the hiding flag is inactive', () => false, [], true],
      [
        'unlocked',
        'the hiding flag is inactive and the local flag is on',
        () => false,
        [FeatureFlags.ENTITLEMENTS_V2],
        true,
      ],
      ['locked', 'the hiding flag is active and the local flag is off', hasAccountTree, [], false],
      [
        'unlocked',
        'the hiding flag is active and the local flag is on',
        hasAccountTree,
        [FeatureFlags.ENTITLEMENTS_V2],
        true,
      ],
    ])('THEN should be %s when %s', (_, __, hasFeatureFlag, localFlags, expected) => {
      setFeatureFlags(localFlags)

      expect(isRouteUnlocked({ route, hasFeatureFlag })).toBe(expected)
    })
  })

  describe('GIVEN a route requiring usage governance', () => {
    const route = {
      featureFlag: FeatureFlagEnum.AccountTree,
      requiresUsageGovernance: true,
    }

    it.each([
      ['a clickhouse events store', EventsStoreEnum.Clickhouse, true],
      ['a postgres events store', EventsStoreEnum.Postgres, false],
    ])('THEN should return %s with %s', (_, eventsStore, expected) => {
      expect(
        isRouteUnlocked({ route, hasFeatureFlag: hasAccountTree, organization: { eventsStore } }),
      ).toBe(expected)
    })

    it('THEN should stay locked without an organization', () => {
      expect(isRouteUnlocked({ route, hasFeatureFlag: hasAccountTree })).toBe(false)
    })
  })

  describe('GIVEN a route requiring an organization capability', () => {
    const route = { organizationCapability: 'realtimeUsageEnabled' as const }

    it.each([
      ['unlocked', 'the organization has it', true, true],
      ['locked', 'the organization lacks it', false, false],
    ])('THEN should be %s when %s', (_, __, realtimeUsageEnabled, expected) => {
      expect(
        isRouteUnlocked({
          route,
          hasFeatureFlag: () => false,
          organization: { eventsStore: EventsStoreEnum.Clickhouse, realtimeUsageEnabled },
        }),
      ).toBe(expected)
    })

    it('THEN should stay locked without an organization', () => {
      expect(isRouteUnlocked({ route, hasFeatureFlag: () => false })).toBe(false)
    })
  })
})
