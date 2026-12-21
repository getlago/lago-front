import { ConnectionBehaviorEnum, GetWalletForTopUpQuery } from '~/generated/graphql'
import { TWalletTopUpDataForm } from '~/pages/wallet/topUp/types'

import { emptyTopUpFormDefaultValues, mapFromApiToForm } from '../mapFromApiToForm'
import { mapFormToCreateInput } from '../mapFromFormToApi'

const wallet = {
  id: 'wallet_1',
  name: 'Main wallet',
  currency: 'EUR',
  rateAmount: '2',
  invoiceRequiresSuccessfulPayment: true,
  paidTopUpMinAmountCents: '1000',
  paidTopUpMaxAmountCents: '10000',
  priority: 10,
} as unknown as GetWalletForTopUpQuery['wallet']

const baseForm = (overrides: Partial<TWalletTopUpDataForm> = {}): TWalletTopUpDataForm => ({
  grantedCredits: '',
  invoiceRequiresSuccessfulPayment: false,
  paidCredits: '10',
  name: undefined,
  metadata: undefined,
  ignorePaidTopUpLimits: undefined,
  priority: '50',
  ...overrides,
})

describe('mapFromApiToForm', () => {
  describe('GIVEN the wallet has not resolved yet', () => {
    describe('WHEN building the default values', () => {
      it('THEN should build empty defaults', () => {
        expect(mapFromApiToForm({ wallet: undefined })).toEqual({
          grantedCredits: '',
          invoiceRequiresSuccessfulPayment: undefined,
          paidCredits: '',
          name: undefined,
          metadata: undefined,
          ignorePaidTopUpLimits: undefined,
          priority: '50',
        })
      })

      it('THEN should expose the same defaults through emptyTopUpFormDefaultValues', () => {
        expect(emptyTopUpFormDefaultValues()).toEqual(mapFromApiToForm({ wallet: undefined }))
      })
    })
  })

  describe('GIVEN a resolved wallet', () => {
    describe('WHEN building the default values', () => {
      it('THEN should seed invoiceRequiresSuccessfulPayment from the wallet', () => {
        expect(mapFromApiToForm({ wallet }).invoiceRequiresSuccessfulPayment).toBe(true)
      })
    })
  })

  describe('GIVEN a regenerate-flow PO number prefill', () => {
    describe('WHEN building the default values', () => {
      it('THEN should seed the PO number from the voided invoice', () => {
        expect(mapFromApiToForm({ wallet, purchaseOrderNumber: 'PO-1' }).purchaseOrderNumber).toBe(
          'PO-1',
        )
      })

      it('THEN should leave the PO number undefined when the invoice has none', () => {
        expect(
          mapFromApiToForm({ wallet, purchaseOrderNumber: null }).purchaseOrderNumber,
        ).toBeUndefined()
      })
    })
  })
})

describe('mapFormToCreateInput', () => {
  describe('GIVEN a filled form', () => {
    describe('WHEN mapping to the create input', () => {
      it('THEN should inject the walletId and stringify the credits', () => {
        const input = mapFormToCreateInput(baseForm({ grantedCredits: '5' }), {
          walletId: 'wallet_1',
          isMultiConnectionEnabled: false,
        })

        expect(input.walletId).toBe('wallet_1')
        expect(input.paidCredits).toBe('10')
        expect(input.grantedCredits).toBe('5')
        expect(input.priority).toBe(50)
      })

      it('THEN should pass name, metadata and payment settings through', () => {
        const metadata = [{ key: 'a', value: 'b' }]
        const input = mapFormToCreateInput(
          baseForm({
            name: 'My top-up',
            metadata,
            paymentMethod: { paymentMethodId: 'pm_1' },
            ignorePaidTopUpLimits: true,
          }),
          { walletId: 'wallet_1', isMultiConnectionEnabled: false },
        )

        expect(input.name).toBe('My top-up')
        expect(input.metadata).toBe(metadata)
        expect(input.paymentMethod).toEqual({ paymentMethodId: 'pm_1' })
        expect(input.ignorePaidTopUpLimits).toBe(true)
      })
    })
  })

  describe('GIVEN emptied credit amounts', () => {
    describe('WHEN mapping to the create input', () => {
      it('THEN should send "0" for both', () => {
        const input = mapFormToCreateInput(baseForm({ paidCredits: '', grantedCredits: '' }), {
          walletId: 'wallet_1',
          isMultiConnectionEnabled: false,
        })

        expect(input.paidCredits).toBe('0')
        expect(input.grantedCredits).toBe('0')
      })
    })
  })

  describe('GIVEN a missing priority', () => {
    describe('WHEN mapping to the create input', () => {
      it.each([
        ['emptied to ""', ''],
        ['zero', '0'],
        ['undefined', undefined],
      ])('THEN should fall back to the default 50 (%s)', (_, priority) => {
        expect(
          mapFormToCreateInput(baseForm({ priority }), {
            walletId: 'w',
            isMultiConnectionEnabled: false,
          }).priority,
        ).toBe(50)
      })

      it('THEN should keep an explicit priority', () => {
        expect(
          mapFormToCreateInput(baseForm({ priority: '7' }), {
            walletId: 'w',
            isMultiConnectionEnabled: false,
          }).priority,
        ).toBe(7)
      })
    })
  })

  describe('GIVEN a purchase order number', () => {
    describe('WHEN mapping to the create input', () => {
      it('THEN should trim the value on the way out', () => {
        const input = mapFormToCreateInput(baseForm({ purchaseOrderNumber: '  PO-9  ' }), {
          walletId: 'wallet_1',
          isMultiConnectionEnabled: false,
        })

        expect(input.purchaseOrderNumber).toBe('PO-9')
      })

      // `null` (not `undefined`) on clear → BE erases the stored value.
      it.each([
        ['undefined', undefined],
        ['emptied to ""', ''],
        ['whitespace-only', '   '],
      ])('THEN should send an explicit null when cleared (%s)', (_, purchaseOrderNumber) => {
        const input = mapFormToCreateInput(baseForm({ purchaseOrderNumber }), {
          walletId: 'wallet_1',
          isMultiConnectionEnabled: false,
        })

        expect(input.purchaseOrderNumber).toBeNull()
      })
    })
  })

  describe('GIVEN the invoice custom section', () => {
    describe('WHEN mapping to the create input', () => {
      it('THEN should convert it to the id-only reference input', () => {
        const input = mapFormToCreateInput(
          baseForm({
            invoiceCustomSection: {
              invoiceCustomSections: [{ id: 'ics_1', name: 'Footer A' }],
              skipInvoiceCustomSections: false,
            } as unknown as TWalletTopUpDataForm['invoiceCustomSection'],
          }),
          { walletId: 'w', isMultiConnectionEnabled: false },
        )

        expect(input.invoiceCustomSection).toEqual({
          invoiceCustomSectionIds: ['ics_1'],
          skipInvoiceCustomSections: false,
        })
      })

      it('THEN should keep an unset section undefined', () => {
        expect(
          mapFormToCreateInput(baseForm(), { walletId: 'w', isMultiConnectionEnabled: false })
            .invoiceCustomSection,
        ).toBeUndefined()
      })
    })
  })

  describe('GIVEN connection choices on the form', () => {
    const withConnections = baseForm({
      paymentConnection: { code: 'stripe_eu' },
      taxConnection: { behavior: ConnectionBehaviorEnum.Skip },
    })

    describe('WHEN the multi_connection flag is ON', () => {
      it('THEN should send only the touched categories under connections', () => {
        const input = mapFormToCreateInput(withConnections, {
          walletId: 'w',
          isMultiConnectionEnabled: true,
        })

        expect(input.connections).toEqual({
          payment: { code: 'stripe_eu' },
          tax: { behavior: ConnectionBehaviorEnum.Skip },
        })
        expect(input).not.toHaveProperty('paymentConnection')
        expect(input).not.toHaveProperty('taxConnection')
      })

      it('THEN should omit connections when no category was touched', () => {
        const input = mapFormToCreateInput(baseForm(), {
          walletId: 'w',
          isMultiConnectionEnabled: true,
        })

        expect(input).not.toHaveProperty('connections')
      })
    })

    describe('WHEN the multi_connection flag is OFF', () => {
      it('THEN should never send connections', () => {
        const input = mapFormToCreateInput(withConnections, {
          walletId: 'w',
          isMultiConnectionEnabled: false,
        })

        expect(input).not.toHaveProperty('connections')
        expect(input).not.toHaveProperty('paymentConnection')
      })
    })
  })
})
