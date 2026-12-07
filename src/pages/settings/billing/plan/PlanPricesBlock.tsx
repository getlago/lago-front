import { Icon } from '~/components/designSystem/Icon'
import { Table } from '~/components/designSystem/Table/Table'
import { Typography } from '~/components/designSystem/Typography'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { formatBillingInterval, formatBillingPrice } from './formatBillingPrice'

import { BillingBlock } from '../common/BillingBlock'
import { useBillingPlan } from '../common/billingQueries'
import { BillingPlan, BillingPlanProduct } from '../common/types'

export const BILLING_PRICES_BLOCK_TEST_ID = 'billing-prices-block'
export const BILLING_PRICES_CATEGORY_TEST_ID = 'billing-prices-category'
export const BILLING_PRICES_PRODUCT_ROW_TEST_ID = 'billing-prices-product-row'

const LOADING_ROW_COUNT = 3

type PriceRow = BillingPlanProduct & { id: string; categoryIndex: number; categoryName: string }

const toPriceRows = (plan: BillingPlan): PriceRow[] =>
  plan.categories.flatMap((category, categoryIndex) =>
    category.products.map((product, productIndex) => ({
      ...product,
      id: `${categoryIndex}-${productIndex}`,
      categoryIndex,
      categoryName: category.name,
    })),
  )

const PricesTable = ({
  rows,
  isLoading,
}: {
  rows: PriceRow[]
  isLoading: boolean
}): JSX.Element => {
  const { translate } = useInternationalization()

  return (
    <Table
      name="billing-prices"
      containerClassName="h-auto shrink-0"
      containerSize={{ default: 0 }}
      isLoading={isLoading}
      loadingRowCount={LOADING_ROW_COUNT}
      data={rows}
      rowDataTestId={() => BILLING_PRICES_PRODUCT_ROW_TEST_ID}
      getRowGroupHeader={(row, index, data) => {
        if (index > 0 && data[index - 1].categoryIndex === row.categoryIndex) return undefined

        return (
          <div className="flex items-center gap-2" data-test={BILLING_PRICES_CATEGORY_TEST_ID}>
            <Icon name="box" />
            <Typography variant="body" color="grey700" noWrap>
              {row.categoryName}
            </Typography>
          </div>
        )
      }}
      columns={[
        {
          key: 'name',
          title: translate('text_1783020794400si0ioidu0m5'),
          minWidth: 200,
          content: ({ name }) => (
            <div className="flex items-center gap-2 pl-2">
              <Icon name="file" />
              <Typography variant="body" color="grey700" noWrap>
                {name}
              </Typography>
            </div>
          ),
        },
        {
          key: 'price',
          title: translate('text_1780498504241di3s12o655k'),
          maxSpace: true,
          content: (product) => (
            <Typography variant="body" color="grey700" noWrap>
              {formatBillingPrice(product, translate)}
            </Typography>
          ),
        },
        {
          key: 'billing_interval_unit',
          title: translate('text_65201b8216455901fe273dc1'),
          textAlign: 'right',
          minWidth: 120,
          content: (product) => (
            <Typography variant="body" color="grey600" noWrap>
              {formatBillingInterval(product, translate)}
            </Typography>
          ),
        },
      ]}
    />
  )
}

export const PlanPricesBlock = (): JSX.Element => {
  const { translate } = useInternationalization()
  const plan = useBillingPlan()

  return (
    <BillingBlock
      title={translate('text_179640391238885lvcceywb8')}
      description={translate('text_1796403912388922iux4wfm3')}
      query={plan}
      loadingState={<PricesTable rows={[]} isLoading />}
      data-test={BILLING_PRICES_BLOCK_TEST_ID}
    >
      {(data) => <PricesTable rows={toPriceRows(data)} isLoading={false} />}
    </BillingBlock>
  )
}
