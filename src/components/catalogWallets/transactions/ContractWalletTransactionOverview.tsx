import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { WALLET_DETAILS_CONFIG } from '~/components/catalogWallets/details/walletDetailsConfig'
import { Alert } from '~/components/designSystem/Alert'
import { ButtonLink } from '~/components/designSystem/ButtonLink'
import { Typography } from '~/components/designSystem/Typography'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailRow, GRID } from '~/components/wallets/WalletDetailsDrawer'
import { CustomerInvoiceDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { CUSTOMER_INVOICE_DETAILS_ROUTE } from '~/core/router'
import { prependOrgSlug } from '~/core/router/utils/prependOrgSlug'
import {
  ContractWalletTransactionDirectionEnum,
  ContractWalletTransactionForOverviewFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useOrganizationInfos } from '~/hooks/useOrganizationInfos'
import { tw } from '~/styles/utils'

import {
  getAllocationTypeTranslationKey,
  getTransactionDirectionTranslationKey,
  getTransactionReasonTranslationKey,
  getTransactionStatusTranslationKey,
} from './translations'
import { formatCreditAmount, formatTransactionDateTime } from './utils'

gql`
  fragment ContractWalletTransactionForOverview on ContractWalletTransaction {
    id
    externalId
    priority
    direction
    status
    reason
    creditAmountCents
    purchaseAmountCents
    remainingCreditAmountCents
    currency
    createdAt
    failedAt
    settledAt
    allocationType
    creditAllocationCode
    creditAllocationDeletedAt
    creditAllocationId
    invoiceRequiresSuccessfulPayment
    wallet {
      id
      name
      code
      contract {
        id
        purchaseOrderNumber
      }
    }
    invoice {
      id
      number
      customer {
        id
      }
    }
    metadata {
      key
      value
    }
  }
`

export const TRANSACTION_AWAITING_PAYMENT_ALERT_TEST_ID =
  'contract-wallet-transaction-awaiting-payment-alert'

type ContractWalletTransactionOverviewProps = {
  transaction: ContractWalletTransactionForOverviewFragment
  organizationSlug: string | undefined
}

export const ContractWalletTransactionOverview = ({
  transaction,
  organizationSlug,
}: ContractWalletTransactionOverviewProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { timezone } = useOrganizationInfos()
  const {
    allocationType,
    creditAllocationCode,
    creditAllocationDeletedAt,
    creditAllocationId,
    currency,
    invoice,
    invoiceRequiresSuccessfulPayment,
    metadata,
    purchaseAmountCents,
    settledAt,
    wallet,
  } = transaction
  const isInbound = transaction.direction === ContractWalletTransactionDirectionEnum.Inbound
  const isInvoiceAwaitingPayment = !!invoiceRequiresSuccessfulPayment && !settledAt && !invoice

  const formatDate = (date: string | null | undefined): string | undefined =>
    formatTransactionDateTime({ date, timezone, translate })

  const renderCopyable = (value: string | null | undefined): JSX.Element | undefined => {
    if (!value) return undefined

    return (
      <TypographyWithCopy variant="body" color="grey700">
        {value}
      </TypographyWithCopy>
    )
  }

  const renderInvoiceLink = (): JSX.Element | undefined => {
    if (!invoice) return undefined

    const invoicePath = generatePath(CUSTOMER_INVOICE_DETAILS_ROUTE, {
      customerId: invoice.customer.id,
      invoiceId: invoice.id,
      tab: CustomerInvoiceDetailsTabsOptionsEnum.overview,
    })

    return (
      <ButtonLink
        external
        type="button"
        to={prependOrgSlug(invoicePath, organizationSlug)}
        buttonProps={{ variant: 'inline', endIcon: 'outside' }}
      >
        {invoice.number}
      </ButtonLink>
    )
  }

  const renderCreditAllocation = (): JSX.Element | string | undefined => {
    if (!creditAllocationId) return undefined
    if (creditAllocationDeletedAt) {
      return `${creditAllocationCode} ${translate('text_1764874328964clrgkmh7i9h')}`
    }

    const creditAllocationPath = WALLET_DETAILS_CONFIG.contract.buildCreditAllocationPath({
      parentId: wallet.contract.id,
      walletId: wallet.id,
      creditAllocationId,
    })

    return (
      <ButtonLink
        external
        type="button"
        to={prependOrgSlug(creditAllocationPath, organizationSlug)}
        buttonProps={{ variant: 'inline', endIcon: 'outside' }}
      >
        {creditAllocationCode}
      </ButtonLink>
    )
  }

  return (
    <div className="flex flex-col gap-12 not-last-child:pb-12 not-last-child:shadow-b">
      <section className="flex flex-col gap-4">
        <Typography variant="subhead1">{translate('text_1741943835752ac5uwdgkvfj')}</Typography>
        <div className={tw(GRID)}>
          <DetailRow
            label={translate('text_6250304370f0f700a8fdc283')}
            value={renderCopyable(transaction.externalId)}
          />
          <DetailRow
            label={translate('text_6298bd525e359200d5ea01f2')}
            value={renderCopyable(transaction.id)}
          />
          <DetailRow
            label={translate('text_1755695821678c8hkgkxkh73')}
            value={transaction.priority?.toString()}
          />
          <DetailRow
            label={translate('text_17822197712867qhfbaf9fpk')}
            value={wallet.contract.purchaseOrderNumber}
          />
          <DetailRow
            label={translate('text_17984635537301bjm6892i87')}
            value={translate(getTransactionDirectionTranslationKey(transaction.direction))}
          />
          <DetailRow
            label={translate('text_63ac86d797f728a87b2f9fa7')}
            value={translate(getTransactionStatusTranslationKey(transaction.status))}
          />
          <DetailRow
            label={translate('text_1734703891144ptrs5sty2bg')}
            value={translate(getTransactionReasonTranslationKey(transaction.reason))}
          />
          <DetailRow
            label={translate('text_636bedf292786b19d3398ee0')}
            value={formatCreditAmount(transaction.creditAmountCents, currency)}
          />
          <DetailRow
            label={translate('text_1798451693523wm888mv1819')}
            value={purchaseAmountCents && formatCreditAmount(purchaseAmountCents, currency)}
          />
          <DetailRow
            label={translate('text_1798463553730w0b1a7ro0ea')}
            value={
              isInbound && formatCreditAmount(transaction.remainingCreditAmountCents, currency)
            }
          />
          <DetailRow
            label={translate('text_1741943835752e00705sjtf8')}
            value={formatDate(transaction.createdAt)}
          />
          <DetailRow
            label={translate('text_17419438357527l2yykxqmau')}
            value={formatDate(transaction.failedAt)}
          />
          <DetailRow
            label={translate('text_17419438357526t0aku37wn0')}
            value={formatDate(settledAt)}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Typography variant="subhead1">{translate('text_1747352070254xmjaw609ifs')}</Typography>
        {isInvoiceAwaitingPayment && (
          <Alert type="info" data-test={TRANSACTION_AWAITING_PAYMENT_ALERT_TEST_ID}>
            {translate('text_1741943835752na70uvegm9k')}
          </Alert>
        )}
        <div className={tw(GRID)}>
          <DetailRow label={translate('text_1772536695408sddzumtfq2t')} value={wallet.name} />
          <DetailRow
            label={translate('text_1772536695408yflknt6y6q4')}
            value={renderCopyable(wallet.code)}
          />
          {!isInvoiceAwaitingPayment && (
            <>
              <DetailRow
                label={translate('text_64188b3d9735d5007d71226c')}
                value={renderInvoiceLink()}
              />
              <DetailRow
                label={translate('text_1741944051511g2xahsgoyn7')}
                value={renderCopyable(invoice?.id)}
              />
            </>
          )}
          <DetailRow
            label={translate('text_1798463553730n9u6mtfyjd7')}
            value={allocationType && translate(getAllocationTypeTranslationKey(allocationType))}
          />
          <DetailRow
            label={translate('text_1798463553729k2b5ynyz091')}
            value={renderCreditAllocation()}
          />
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <Typography variant="subhead1">{translate('text_63fcc3218d35b9377840f59b')}</Typography>
        {metadata?.length ? (
          <div className={tw(GRID)}>
            {metadata.map(({ key, value }) => (
              <DetailRow key={key} label={key} value={value} />
            ))}
          </div>
        ) : (
          <Typography variant="body" color="grey600">
            {translate('text_17419455271376kghg3guq5i')}
          </Typography>
        )}
      </section>
    </div>
  )
}
