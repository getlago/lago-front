import { InvoiceTypeEnum } from '~/generated/graphql'

import { regeneratePath } from '../regenerateUtils'

const buildInvoice = (invoiceType: InvoiceTypeEnum): Parameters<typeof regeneratePath>[0] => ({
  id: 'invoice-1',
  invoiceType,
  customer: { id: 'customer-1' } as Parameters<typeof regeneratePath>[0]['customer'],
})

describe('regeneratePath', () => {
  describe('GIVEN an advance charges invoice', () => {
    describe('WHEN building the regenerate path', () => {
      it('THEN it targets the invoice regenerate page, not the one-off create form', () => {
        expect(regeneratePath(buildInvoice(InvoiceTypeEnum.AdvanceCharges))).toBe(
          '/customer/customer-1/invoice/regenerate/invoice-1',
        )
      })
    })
  })

  describe.each([InvoiceTypeEnum.AddOn, InvoiceTypeEnum.OneOff])(
    'GIVEN a %s invoice',
    (invoiceType) => {
      describe('WHEN building the regenerate path', () => {
        it('THEN it targets the one-off create form', () => {
          expect(regeneratePath(buildInvoice(invoiceType))).toBe(
            '/customer/customer-1/create-invoice/invoice-1',
          )
        })
      })
    },
  )

  describe('GIVEN a subscription invoice', () => {
    describe('WHEN building the regenerate path', () => {
      it('THEN it targets the invoice regenerate page', () => {
        expect(regeneratePath(buildInvoice(InvoiceTypeEnum.Subscription))).toBe(
          '/customer/customer-1/invoice/regenerate/invoice-1',
        )
      })
    })
  })
})
