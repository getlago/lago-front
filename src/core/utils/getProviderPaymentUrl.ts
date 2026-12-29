import {
  buildGoCardlessPaymentUrl,
  buildStripePaymentUrl,
  buildWhopPaymentUrl,
} from '~/core/constants/externalUrls'
import { GetPaymentDetailsQuery, Payment, ProviderTypeEnum } from '~/generated/graphql'

type PaymentForProviderUrl = Pick<Payment, 'providerPaymentId' | 'paymentProviderType'> & {
  paymentProvider?: NonNullable<GetPaymentDetailsQuery['payment']>['paymentProvider']
}

export const getProviderPaymentUrl = ({
  providerPaymentId,
  paymentProviderType,
  paymentProvider,
}: PaymentForProviderUrl): string | undefined => {
  if (!providerPaymentId) return undefined

  if (paymentProviderType === ProviderTypeEnum.Stripe) {
    return buildStripePaymentUrl(providerPaymentId)
  }

  if (paymentProviderType === ProviderTypeEnum.Gocardless) {
    return buildGoCardlessPaymentUrl(providerPaymentId)
  }

  if (
    paymentProviderType === ProviderTypeEnum.Whop &&
    paymentProvider?.__typename === 'WhopProvider' &&
    paymentProvider.accountId
  ) {
    return buildWhopPaymentUrl({
      accountId: paymentProvider.accountId,
      providerPaymentId,
      sandbox: paymentProvider.sandbox,
    })
  }

  return undefined
}
