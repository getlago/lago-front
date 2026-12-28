import { gql } from '@apollo/client'
import { useEffect } from 'react'

import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { NavigationTab, TabManagedBy } from '~/components/designSystem/NavigationTab'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { addToast, hasDefinedGQLError } from '~/core/apolloClient'
import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionForLinkedTransactionsFragmentDoc,
  ContractWalletTransactionForOverviewFragmentDoc,
  ContractWalletTransactionForPaymentsFragmentDoc,
  ContractWalletTransactionStatusEnum,
  LagoApiError,
  useGetContractWalletTransactionForDetailsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import ErrorImage from '~/public/images/maneki/error.svg'
import { tw } from '~/styles/utils'

import { ContractWalletTransactionAvatar } from './ContractWalletTransactionAvatar'
import { ContractWalletTransactionLinkedTransactions } from './ContractWalletTransactionLinkedTransactions'
import { ContractWalletTransactionOverview } from './ContractWalletTransactionOverview'
import { ContractWalletTransactionPayments } from './ContractWalletTransactionPayments'
import {
  getTransactionReasonTranslationKey,
  getTransactionStatusTranslationKey,
} from './translations'
import { formatCreditAmount, formatSignedCreditAmount, getCreditAmountColor } from './utils'

gql`
  query getContractWalletTransactionForDetails($transactionId: ID!) {
    contractWalletTransaction(id: $transactionId) {
      id
      direction
      reason
      status
      creditAmountCents
      remainingCreditAmountCents
      currency
      createdAt
      ...ContractWalletTransactionForOverview
      ...ContractWalletTransactionForPayments
      ...ContractWalletTransactionForLinkedTransactions
    }
  }

  ${ContractWalletTransactionForOverviewFragmentDoc}
  ${ContractWalletTransactionForPaymentsFragmentDoc}
  ${ContractWalletTransactionForLinkedTransactionsFragmentDoc}
`

export const TRANSACTION_DETAILS_TEST_ID = 'contract-wallet-transaction-details'
export const TRANSACTION_DETAILS_LOADING_TEST_ID = 'contract-wallet-transaction-details-loading'
export const TRANSACTION_DETAILS_AMOUNT_TEST_ID = 'contract-wallet-transaction-details-amount'
export const TRANSACTION_DETAILS_AVAILABLE_TEST_ID = 'contract-wallet-transaction-details-available'
export const TRANSACTION_DETAILS_DATE_TEST_ID = 'contract-wallet-transaction-details-date'

type ContractWalletTransactionDetailsProps = {
  transactionId: string
  organizationSlug: string | undefined
  onNotFound: () => void
}

export const ContractWalletTransactionDetails = ({
  transactionId,
  organizationSlug,
  onNotFound,
}: ContractWalletTransactionDetailsProps): JSX.Element | null => {
  const { translate } = useInternationalization()
  const { intlFormatDateTimeOrgaTZ } = useOrganizationInfos()

  const { data, error } = useGetContractWalletTransactionForDetailsQuery({
    variables: { transactionId },
    context: { silentErrorCodes: [LagoApiError.NotFound] },
  })
  const isNotFound = !!hasDefinedGQLError('NotFound', error)
  const transaction = data?.contractWalletTransaction

  useEffect(() => {
    if (!isNotFound) return

    addToast({ severity: 'danger', translateKey: 'text_17984635537300wit4zisyt7' })
    onNotFound()
  }, [isNotFound, onNotFound])

  if (isNotFound) return null

  if (error) {
    return (
      <GenericPlaceholder
        title={translate('text_636d023ce11a9d038819b579')}
        subtitle={translate('text_636d023ce11a9d038819b57b')}
        image={<ErrorImage width="136" height="104" />}
      />
    )
  }

  if (!transaction) {
    return (
      <div className="flex flex-col gap-4" data-test={TRANSACTION_DETAILS_LOADING_TEST_ID}>
        <Skeleton variant="connectorAvatar" size="big" />
        <div className="flex justify-between gap-4">
          <Skeleton variant="text" textVariant="headline" className="w-60" />
          <Skeleton variant="text" textVariant="headline" className="w-30" />
        </div>
        <Skeleton variant="text" className="w-30" />
      </div>
    )
  }

  const { createdAt, currency, direction, reason, remainingCreditAmountCents, status } = transaction
  const isInbound = direction === ContractWalletTransactionDirectionEnum.Inbound
  const isSettled = status === ContractWalletTransactionStatusEnum.Settled
  const date = intlFormatDateTimeOrgaTZ(createdAt).date

  return (
    <div className="flex flex-col gap-4" data-test={TRANSACTION_DETAILS_TEST_ID}>
      <ContractWalletTransactionAvatar direction={direction} status={status} />

      <div className="flex justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Typography variant="headline" color={isSettled ? 'grey700' : 'grey500'}>
            {translate(getTransactionReasonTranslationKey(reason))}
          </Typography>
          <Typography variant="body" color="grey600" data-test={TRANSACTION_DETAILS_DATE_TEST_ID}>
            {isSettled
              ? date
              : `${translate(getTransactionStatusTranslationKey(status))} • ${date}`}
          </Typography>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Typography
            variant="headline"
            color={getCreditAmountColor(transaction)}
            className={tw(status === ContractWalletTransactionStatusEnum.Failed && 'line-through')}
            data-test={TRANSACTION_DETAILS_AMOUNT_TEST_ID}
          >
            {formatSignedCreditAmount(transaction)}
          </Typography>
          {isInbound && (
            <Typography
              variant="body"
              color="grey600"
              data-test={TRANSACTION_DETAILS_AVAILABLE_TEST_ID}
            >
              {translate('text_1798463553728wl873hwxit9', {
                amount: formatCreditAmount(remainingCreditAmountCents, currency),
              })}
            </Typography>
          )}
        </div>
      </div>

      <NavigationTab
        className="mb-12"
        managedBy={TabManagedBy.INDEX}
        tabs={[
          {
            title: translate('text_17703766701147jewqsvrwfk'),
            component: (
              <ContractWalletTransactionOverview
                transaction={transaction}
                organizationSlug={organizationSlug}
              />
            ),
          },
          {
            title: translate('text_1770376670114jug6xb8rb4f'),
            hidden: !isInbound,
            component: <ContractWalletTransactionPayments transaction={transaction} />,
          },
          {
            title: translate('text_1770376670114z4njo02220z'),
            hidden: !isInbound,
            component: (
              <ContractWalletTransactionLinkedTransactions
                transaction={transaction}
                organizationSlug={organizationSlug}
              />
            ),
          },
          {
            title: translate('text_1798463553731sj1wpowoq5n'),
            hidden: isInbound,
            component: (
              <ContractWalletTransactionLinkedTransactions
                transaction={transaction}
                organizationSlug={organizationSlug}
              />
            ),
          },
        ]}
      />
    </div>
  )
}
