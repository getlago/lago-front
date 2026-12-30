import { buildThreshold } from './fixtures'

import { splitThresholdsHighestFirst } from '../walletAlertHelpers'

describe('splitThresholdsHighestFirst', () => {
  describe('GIVEN thresholds sorted ascending with the recurring one last', () => {
    it('WHEN they are split THEN should order one-time amounts numerically, highest first', () => {
      const { oneTime, recurring } = splitThresholdsHighestFirst([
        buildThreshold({ value: '-1000' }),
        buildThreshold({ value: '900' }),
        buildThreshold({ value: '10000' }),
        buildThreshold({ value: '20000', recurring: true }),
      ])

      expect(oneTime.map(({ value }) => value)).toEqual(['10000', '900', '-1000'])
      expect(recurring.map(({ value }) => value)).toEqual(['20000'])
    })
  })
})
