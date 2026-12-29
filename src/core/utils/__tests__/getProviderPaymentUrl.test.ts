import {
  buildGoCardlessPaymentUrl,
  buildStripePaymentUrl,
  buildWhopPaymentUrl,
} from '~/core/constants/externalUrls'
import { ProviderTypeEnum } from '~/generated/graphql'

import { getProviderPaymentUrl } from '../getProviderPaymentUrl'

const whopProvider = {
  __typename: 'WhopProvider' as const,
  id: 'provider-1',
  accountId: 'biz_1',
  sandbox: true,
}

describe('getProviderPaymentUrl', () => {
  it.each([
    [ProviderTypeEnum.Stripe, buildStripePaymentUrl('payment-1')],
    [ProviderTypeEnum.Gocardless, buildGoCardlessPaymentUrl('payment-1')],
    [ProviderTypeEnum.Adyen, undefined],
    [ProviderTypeEnum.Whop, undefined],
  ])('GIVEN a %s payment without its provider THEN should return %s', (type, expected) => {
    expect(
      getProviderPaymentUrl({ providerPaymentId: 'payment-1', paymentProviderType: type }),
    ).toBe(expected)
  })

  it('GIVEN a Whop payment with its account THEN should link the account payment', () => {
    expect(
      getProviderPaymentUrl({
        providerPaymentId: 'payment-1',
        paymentProviderType: ProviderTypeEnum.Whop,
        paymentProvider: whopProvider,
      }),
    ).toBe(
      buildWhopPaymentUrl({ accountId: 'biz_1', providerPaymentId: 'payment-1', sandbox: true }),
    )
  })

  it('GIVEN no provider payment id THEN should return undefined', () => {
    expect(
      getProviderPaymentUrl({
        providerPaymentId: null,
        paymentProviderType: ProviderTypeEnum.Stripe,
      }),
    ).toBeUndefined()
  })
})
