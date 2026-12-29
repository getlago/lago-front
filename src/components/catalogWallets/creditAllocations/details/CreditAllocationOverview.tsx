import { gql } from '@apollo/client'
import { generatePath } from 'react-router'

import { getAllocationTypeTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { getDisplayName } from '~/components/invoices/productCatalog/formatInvoiceProductFees'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import {
  ProductDetailsTabsOptionsEnum,
  ProductFilterDetailsTabsOptionsEnum,
} from '~/core/constants/tabsOptions'
import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { Link, PRODUCT_DETAILS_ROUTE, PRODUCT_FILTER_DETAILS_ROUTE } from '~/core/router'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import {
  CreditAllocationForOverviewFragment,
  ProductFilterForCreditAllocationOverviewFragment,
  ProductForCreditAllocationOverviewFragment,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { findSourceRateCard } from '../sourceRateCard'
import { CreditAllocationWallet } from '../types'

gql`
  fragment CreditAllocationForOverview on WalletCreditAllocation {
    id
    code
    priority
    trigger
    currency
    creditAmount
    billingCycles
    grantedBillingCycles
    productCode
    productFilterCode
    thresholdCredits
    purchaseAmountCents
  }

  fragment ProductForCreditAllocationOverview on Product {
    id
    name
    code
    invoiceDisplayName
  }

  fragment ProductFilterForCreditAllocationOverview on ProductFilter {
    id
    name
    code
    invoiceDisplayName
  }
`

export const CREDIT_ALLOCATION_OVERVIEW_TEST_ID = 'credit-allocation-overview'
export const CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID = 'credit-allocation-overview-edit'

export type CreditAllocationOverviewRateCard = {
  id: string
  createdAt: string
  product: ProductForCreditAllocationOverviewFragment
  rateCard: { productFilter?: ProductFilterForCreditAllocationOverviewFragment | null }
}

type CreditAllocationOverviewProps = {
  owner: CreditAllocationWallet['owner']
  allocation: CreditAllocationForOverviewFragment
  appliedRateCards: CreditAllocationOverviewRateCard[]
  onEdit?: () => void
}

export const CreditAllocationOverview = ({
  owner,
  allocation,
  appliedRateCards,
  onEdit,
}: CreditAllocationOverviewProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { billingCycles, code, currency, grantedBillingCycles, trigger } = allocation

  const formatCredits = (credits: string | null | undefined): string =>
    intlFormatNumber(Number(credits), { currency })

  const getBillingCyclesText = (): string => {
    if (!billingCycles) return translate('text_1798547015982meay5edeq8y')
    if (owner === 'plan')
      return translate('text_1798547015982m0qo8x6swuk', { count: billingCycles }, billingCycles)

    return translate(
      'text_1798547015982qj7p545dsda',
      { granted: grantedBillingCycles ?? 0, count: billingCycles },
      billingCycles,
    )
  }

  const renderSource = (): JSX.Element | string => {
    const source = findSourceRateCard(appliedRateCards, allocation)

    if (!source) return allocation.productFilterCode ?? allocation.productCode ?? '-'

    const {
      product,
      rateCard: { productFilter },
    } = source

    if (productFilter) {
      return (
        <Link
          to={generatePath(PRODUCT_FILTER_DETAILS_ROUTE, {
            productFilterId: productFilter.id,
            tab: ProductFilterDetailsTabsOptionsEnum.overview,
          })}
        >
          {getDisplayName(productFilter)}
        </Link>
      )
    }

    return (
      <Link
        to={generatePath(PRODUCT_DETAILS_ROUTE, {
          productId: product.id,
          tab: ProductDetailsTabsOptionsEnum.overview,
        })}
      >
        {getDisplayName(product)}
      </Link>
    )
  }

  const triggerItem = {
    label: translate('text_6657c29c84ad4500ad764ee1'),
    value: translate(getAllocationTypeTranslationKey(trigger)),
  }
  const creditGrantedItem = {
    label: translate('text_17931371785653ej4cmqhvso'),
    value: formatCredits(allocation.creditAmount),
  }

  const renderTriggerFields = (): JSX.Element => {
    if (trigger === WalletCreditAllocationTriggerEnum.BillingCycle) {
      return (
        <>
          <DetailsPage.InfoGrid
            grid={[
              triggerItem,
              { label: translate('text_1798547015982nqwvkfpsedj'), value: getBillingCyclesText() },
            ]}
          />
          <DetailsPage.InfoGrid
            grid={[
              {
                label: translate(
                  allocation.productFilterCode
                    ? 'text_1798547015983k9udg93frpd'
                    : 'text_1798547015982pe64obejqm1',
                ),
                value: renderSource(),
              },
            ]}
          />
          <DetailsPage.InfoGrid grid={[creditGrantedItem]} />
        </>
      )
    }

    return (
      <>
        <DetailsPage.InfoGrid grid={[triggerItem]} />
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_6560809c38fb9de88d8a5315'),
              value: formatCredits(allocation.thresholdCredits),
            },
          ]}
        />
        <DetailsPage.InfoGrid
          grid={[
            {
              label: translate('text_1798451693523wm888mv1819'),
              value: intlFormatNumber(
                deserializeAmount(allocation.purchaseAmountCents ?? 0, currency),
                { currency },
              ),
            },
            creditGrantedItem,
          ]}
        />
      </>
    )
  }

  return (
    <section className="flex flex-col gap-6" data-test={CREDIT_ALLOCATION_OVERVIEW_TEST_ID}>
      <SectionHeader
        title={translate('text_628cf761cbe6820138b8f2e4')}
        description={translate('text_1798547015980epypk1l3ylh')}
        contentClassName="gap-2"
        action={
          onEdit && {
            label: translate('text_1798547015980ofxbh8jxwdm'),
            dataTest: CREDIT_ALLOCATION_OVERVIEW_EDIT_TEST_ID,
            onClick: onEdit,
          }
        }
      />

      <div className="flex flex-col gap-4">
        <DetailsPage.InfoGrid
          grid={[
            { label: translate('text_1798547015981m7amh9iouvf'), value: code },
            {
              label: translate('text_1798463553729k2b5ynyz091'),
              value: (
                <TypographyWithCopy compact variant="body" color="grey700">
                  {code}
                </TypographyWithCopy>
              ),
            },
          ]}
        />
        <DetailsPage.InfoGrid
          grid={[{ label: translate('text_1755695821678c8hkgkxkh73'), value: allocation.priority }]}
        />
        {renderTriggerFields()}
      </div>
    </section>
  )
}
