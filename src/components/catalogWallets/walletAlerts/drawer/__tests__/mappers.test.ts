import { CurrencyEnum, NotifyOnEnum, WalletAlertTypeEnum } from '~/generated/graphql'

import { buildThreshold, buildWalletAlert } from '../../__tests__/fixtures'
import { mapFromApiToForm, mapFromFormToApi } from '../mappers'
import { EMPTY_WALLET_ALERT_THRESHOLD, WALLET_ALERT_FORM_DEFAULTS } from '../validationSchema'

describe('mapFromApiToForm', () => {
  describe('GIVEN an alert from the API', () => {
    it('THEN should deserialize the amounts, highest first and recurring last', () => {
      expect(mapFromApiToForm(buildWalletAlert(), CurrencyEnum.Usd)).toEqual({
        name: 'Low balance',
        code: 'low_balance',
        alertType: WalletAlertTypeEnum.Balance,
        thresholds: [
          {
            code: 'soft',
            recurring: false,
            value: '50',
            notifyOn: [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved],
          },
          { code: 'hard', recurring: false, value: '10', notifyOn: [NotifyOnEnum.Triggered] },
          { code: null, recurring: true, value: '5', notifyOn: [NotifyOnEnum.Triggered] },
        ],
      })
    })

    it('WHEN it has no name and a negative amount in yen THEN should keep both readable', () => {
      const values = mapFromApiToForm(
        buildWalletAlert({ name: null, thresholds: [buildThreshold({ value: '-300' })] }),
        CurrencyEnum.Jpy,
      )

      expect(values.name).toBe('')
      expect(values.thresholds[0].value).toBe('-300')
    })
  })
})

describe('mapFromFormToApi', () => {
  describe('GIVEN form values', () => {
    it('THEN should send cents and never notify on resolved for the recurring one', () => {
      expect(
        mapFromFormToApi(
          {
            ...WALLET_ALERT_FORM_DEFAULTS,
            name: ' Low balance ',
            thresholds: [
              { ...EMPTY_WALLET_ALERT_THRESHOLD, value: '10.55' },
              {
                code: 'rec',
                recurring: true,
                value: '5',
                notifyOn: [NotifyOnEnum.Triggered, NotifyOnEnum.Resolved],
              },
            ],
          },
          CurrencyEnum.Usd,
        ),
      ).toEqual({
        name: 'Low balance',
        thresholds: [
          { code: '', recurring: false, value: '1055', notifyOn: [NotifyOnEnum.Triggered] },
          { code: 'rec', recurring: true, value: '500', notifyOn: [NotifyOnEnum.Triggered] },
        ],
      })
    })

    it.each(['', '   '])('WHEN the name is "%s" THEN should send null', (name) => {
      expect(
        mapFromFormToApi({ ...WALLET_ALERT_FORM_DEFAULTS, name }, CurrencyEnum.Usd).name,
      ).toBeNull()
    })
  })
})
