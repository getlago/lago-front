import { gql } from '@apollo/client'
import { useState } from 'react'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { Button } from '~/components/designSystem/Button'
import { ButtonLink } from '~/components/designSystem/ButtonLink'
import { GenericPlaceholder } from '~/components/designSystem/GenericPlaceholder'
import { PaginatedContent } from '~/components/designSystem/Pagination/PaginatedContent'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { DetailRow, GRID } from '~/components/wallets/WalletDetailsDrawer'
import { DEFAULT_PAGE_SIZE } from '~/core/constants/pagination'
import { WalletOverviewSectionsEnum } from '~/core/constants/tabsOptions'
import { prependOrgSlug } from '~/core/router/utils/prependOrgSlug'
import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionForLinkedTransactionsFragment,
  ContractWalletTransactionStatusEnum,
  useGetContractWalletConsumptionsForLinkedTransactionsQuery,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import ErrorImage from '~/public/images/maneki/error.svg'
import { tw } from '~/styles/utils'

import { getTransactionReasonTranslationKey } from './translations'
import {
  COLLAPSED_ITEMS_COUNT,
  formatCreditAmount,
  formatTransactionDateTime,
  TRANSACTION_ID_SEARCH_PARAM,
} from './utils'

gql`
  fragment ContractWalletTransactionForLinkedTransactions on ContractWalletTransaction {
    id
    direction
    status
    creditAmountCents
    remainingCreditAmountCents
    currency
    wallet {
      id
      contract {
        id
      }
    }
  }

  query getContractWalletConsumptionsForLinkedTransactions(
    $contractWalletId: ID!
    $walletTransactionId: ID!
    $page: Int
    $limit: Int
  ) {
    contractWalletConsumptions(
      contractWalletId: $contractWalletId
      walletTransactionId: $walletTransactionId
      page: $page
      limit: $limit
    ) {
      collection {
        id
        creditAmountCents
        currency
        createdAt
        inboundTransaction {
          id
          reason
        }
        outboundTransaction {
          id
          reason
        }
      }
      metadata {
        currentPage
        totalPages
        totalCount
      }
    }
  }
`

export const LINKED_TRANSACTION_ITEM_TEST_ID = 'contract-wallet-linked-transaction-item'
export const LINKED_TRANSACTIONS_BALANCE_TEST_ID = 'contract-wallet-linked-transactions-balance'
export const LINKED_TRANSACTIONS_EMPTY_TEST_ID = 'contract-wallet-linked-transactions-empty'
export const LINKED_TRANSACTIONS_LOADING_TEST_ID = 'contract-wallet-linked-transactions-loading'
export const LINKED_TRANSACTIONS_SEE_ALL_TEST_ID = 'contract-wallet-linked-transactions-see-all'

type ContractWalletTransactionLinkedTransactionsProps = {
  transaction: ContractWalletTransactionForLinkedTransactionsFragment
  organizationSlug: string | undefined
}

export const ContractWalletTransactionLinkedTransactions = ({
  transaction,
  organizationSlug,
}: ContractWalletTransactionLinkedTransactionsProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { timezone } = useOrganizationInfos()
  const [isExpanded, setIsExpanded] = useState(false)
  const [page, setPage] = useState(1)
  const { creditAmountCents, currency, remainingCreditAmountCents, status, wallet } = transaction
  const isInbound = transaction.direction === ContractWalletTransactionDirectionEnum.Inbound
  const isSettled = status === ContractWalletTransactionStatusEnum.Settled

  const { data, previousData, loading, error } =
    useGetContractWalletConsumptionsForLinkedTransactionsQuery({
      variables: {
        contractWalletId: wallet.id,
        walletTransactionId: transaction.id,
        page,
        limit: isExpanded ? DEFAULT_PAGE_SIZE : COLLAPSED_ITEMS_COUNT,
      },
      context: { silentError: true },
      fetchPolicy: 'network-only',
      notifyOnNetworkStatusChange: true,
    })
  const consumptions = (data ?? previousData)?.contractWalletConsumptions
  const items = consumptions?.collection ?? []

  const buildLinkedTransactionUrl = (transactionId: string): string => {
    const sectionPath = WALLET_DETAILS_CONFIG.contract.buildWalletSectionPath({
      parentId: wallet.contract.id,
      walletId: wallet.id,
      section: WalletOverviewSectionsEnum.walletTransactions,
    })

    return prependOrgSlug(
      `${sectionPath}?${TRANSACTION_ID_SEARCH_PARAM}=${transactionId}`,
      organizationSlug,
    )
  }

  const renderItems = (): JSX.Element => (
    <div className="flex flex-col gap-4 not-last-child:pb-4 not-last-child:shadow-b">
      {items.map((consumption) => {
        const linkedTransaction = isInbound
          ? consumption.outboundTransaction
          : consumption.inboundTransaction

        return (
          <div
            key={consumption.id}
            className={tw(GRID)}
            data-test={LINKED_TRANSACTION_ITEM_TEST_ID}
          >
            <DetailRow
              label={translate('text_1770381610089b6q6j2poh3q')}
              value={
                <ButtonLink
                  external
                  type="button"
                  to={buildLinkedTransactionUrl(linkedTransaction.id)}
                  buttonProps={{ variant: 'inline', endIcon: 'outside' }}
                >
                  {linkedTransaction.id}
                </ButtonLink>
              }
            />
            <DetailRow
              label={translate('text_636bedf292786b19d3398ee0')}
              value={formatCreditAmount(consumption.creditAmountCents, consumption.currency)}
            />
            <DetailRow
              label={translate('text_6560809c38fb9de88d8a52fb')}
              value={translate(getTransactionReasonTranslationKey(linkedTransaction.reason))}
            />
            <DetailRow
              label={translate('text_1770381610089n22r3wjy68p')}
              value={formatTransactionDateTime({
                date: consumption.createdAt,
                timezone,
                translate,
              })}
            />
          </div>
        )
      })}
      {!isExpanded && (consumptions?.metadata.totalCount ?? 0) > COLLAPSED_ITEMS_COUNT && (
        <div>
          <Button
            variant="inline"
            size="small"
            data-test={LINKED_TRANSACTIONS_SEE_ALL_TEST_ID}
            onClick={() => setIsExpanded(true)}
          >
            {translate(
              isInbound ? 'text_1798463553730qad4exoo1de' : 'text_1798463553730h5ew0umk6k6',
            )}
          </Button>
        </div>
      )}
    </div>
  )

  const renderContent = (): JSX.Element => {
    if (error) {
      return (
        <GenericPlaceholder
          title={translate('text_636d023ce11a9d038819b579')}
          subtitle={translate('text_636d023ce11a9d038819b57b')}
          image={<ErrorImage width="136" height="104" />}
        />
      )
    }

    if (!consumptions) {
      return (
        <div className={tw(GRID)} data-test={LINKED_TRANSACTIONS_LOADING_TEST_ID}>
          <Skeleton variant="text" className="w-28" />
          <Skeleton variant="text" className="w-60" />
          <Skeleton variant="text" className="w-28" />
          <Skeleton variant="text" className="w-60" />
        </div>
      )
    }

    if (!items.length) {
      return (
        <Typography variant="body" color="grey600" data-test={LINKED_TRANSACTIONS_EMPTY_TEST_ID}>
          {translate(isInbound ? 'text_1770381610089ayq9wo7d6xk' : 'text_1770383112227bb128kkzkcv')}
        </Typography>
      )
    }

    if (!isExpanded) return renderItems()

    return (
      <PaginatedContent
        metadata={consumptions.metadata}
        loading={loading}
        onPageChange={setPage}
        sticky={false}
      >
        {renderItems()}
      </PaginatedContent>
    )
  }

  return (
    <div className="flex flex-col gap-12 not-last-child:pb-12 not-last-child:shadow-b">
      {isInbound && (
        <section className="flex flex-col gap-4" data-test={LINKED_TRANSACTIONS_BALANCE_TEST_ID}>
          <Typography variant="subhead1">{translate('text_17703766701155zzhjrnqgsz')}</Typography>
          <div className={tw(GRID)}>
            <DetailRow
              label={translate('text_1770381610089co5rhgw8rr8')}
              value={formatCreditAmount(isSettled ? creditAmountCents : 0, currency)}
            />
            <DetailRow
              label={translate('text_1770381610089rix8snaszn3')}
              value={formatCreditAmount(remainingCreditAmountCents, currency)}
            />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Typography variant="subhead1">
            {translate(
              isInbound ? 'text_1770381610089sh8aohddi6n' : 'text_1770383112227t2bvzgxawjj',
            )}
          </Typography>
          <Typography variant="caption">
            {translate(
              isInbound ? 'text_17703831122279c9rz3r08cw' : 'text_1770383112227ic0gppa8zt5',
            )}
          </Typography>
        </div>
        {renderContent()}
      </section>
    </div>
  )
}
