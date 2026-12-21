import { ComponentProps } from 'react'

import { InvoiceDetailsTable } from '~/components/invoices/details/InvoiceDetailsTable'
import { InvoiceDetailsTableBodyLine } from '~/components/invoices/details/InvoiceDetailsTableBodyLine'
import {
  CurrencyEnum,
  FeeDetailsForInvoiceOverviewFragment,
  FeeForCreateFeeDrawerFragment,
  FeeTypesEnum,
  InvoiceForDetailsTableFragment,
  InvoiceStatusTypeEnum,
  InvoiceTypeEnum,
  TimezoneEnum,
} from '~/generated/graphql'
import { render } from '~/test-utils'

type BodyLineProps = ComponentProps<typeof InvoiceDetailsTableBodyLine>

const mockBodyLine = jest.fn()

jest.mock('~/components/invoices/details/InvoiceDetailsTableBodyLine', () => ({
  ...jest.requireActual('~/components/invoices/details/InvoiceDetailsTableBodyLine'),
  InvoiceDetailsTableBodyLine: (props: BodyLineProps) => {
    mockBodyLine(props)

    return null
  },
}))

jest.mock('~/components/invoices/details/ViewFeeDetailsDrawer', () => ({
  useViewFeeDetailsDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

jest.mock('~/components/invoices/details/DeleteAdjustedFeeDialog', () => ({
  useDeleteAdjustedFeeDialog: () => ({ openDeleteAdjustedFeeDialog: jest.fn() }),
}))

jest.mock('~/components/invoices/details/InvoiceDetailsTableFooter', () => ({
  InvoiceDetailsTableFooter: () => null,
}))

const advanceChargesFee = {
  id: 'fee-advance-1',
  amountCents: '3000',
  currency: CurrencyEnum.Eur,
  feeType: FeeTypesEnum.Charge,
  invoiceDisplayName: null,
  invoiceName: 'Advance charge',
  itemName: 'Advance charge',
  units: 3,
  preciseUnitAmount: '10',
  succeededAt: '2026-11-30T10:00:00Z',
  subscription: { id: 'sub-1' },
  properties: {
    fromDatetime: '2026-11-01T00:00:00Z',
    toDatetime: '2026-11-30T23:59:59Z',
  },
} as unknown as FeeDetailsForInvoiceOverviewFragment

const advanceChargesInvoice = {
  id: 'invoice-1',
  invoiceType: InvoiceTypeEnum.AdvanceCharges,
  status: InvoiceStatusTypeEnum.Finalized,
  currency: CurrencyEnum.Eur,
  versionNumber: 4,
  fees: [advanceChargesFee],
  subscriptions: [],
  invoiceSubscriptions: [],
} as unknown as InvoiceForDetailsTableFragment

const onAdd = jest.fn()
const onDelete = jest.fn()
const localFees = [advanceChargesFee] as unknown as FeeForCreateFeeDrawerFragment[]

const getRenderedRowProps = (): BodyLineProps => mockBodyLine.mock.calls.at(-1)?.[0]

describe('InvoiceDetailsTable - regenerate mode on an advance charges invoice', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN the regenerate page renders an advance charges invoice', () => {
    describe('WHEN a fee row is rendered', () => {
      it('THEN the row receives the regenerate callbacks and the fee subscription', () => {
        render(
          <InvoiceDetailsTable
            customer={{ id: 'customer-1', applicableTimezone: TimezoneEnum.TzUtc }}
            invoice={advanceChargesInvoice}
            openEditFeeDrawer={jest.fn()}
            isDraftOverride
            fees={[advanceChargesFee]}
            onAdd={onAdd}
            onDelete={onDelete}
            localFees={localFees}
          />,
        )

        expect(getRenderedRowProps()).toEqual(
          expect.objectContaining({
            onAdd,
            onDelete,
            localFees,
            invoiceSubscriptionId: 'sub-1',
          }),
        )
      })
    })
  })

  describe('GIVEN the invoice details page renders an advance charges invoice', () => {
    describe('WHEN a fee row is rendered', () => {
      it('THEN the row receives no regenerate callbacks', () => {
        render(
          <InvoiceDetailsTable
            customer={{ id: 'customer-1', applicableTimezone: TimezoneEnum.TzUtc }}
            invoice={advanceChargesInvoice}
            openEditFeeDrawer={jest.fn()}
            fees={[advanceChargesFee]}
          />,
        )

        const rowProps = getRenderedRowProps()

        expect(rowProps.onAdd).toBeUndefined()
        expect(rowProps.onDelete).toBeUndefined()
        expect(rowProps.invoiceSubscriptionId).toBeUndefined()
      })
    })
  })
})
