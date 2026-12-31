import { AvailableFiltersEnum } from '~/components/Filters'
import {
  ActivityTypeEnum,
  BillingEntity,
  ContractAppliedRateCard,
  CreditNote,
  Invoice,
  PlanAppliedRateCard,
  ResourceTypeEnum,
  Wallet,
} from '~/generated/graphql'

import {
  buildLinkToActivityLog,
  formatActivityType,
  getResourceLink,
  isDeletedActivityType,
} from '../utils'

describe('activityLogs utils', () => {
  describe('formatActivityType', () => {
    it('should format activity type with created suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.CustomerCreated)).toBe('customer.created')
    })

    it('should format activity type with deleted suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.CustomerDeleted)).toBe('customer.deleted')
    })

    it('should format activity type with updated suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.CustomerUpdated)).toBe('customer.updated')
    })

    it('should format activity type with generated suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceGenerated)).toBe('invoice.generated')
    })

    it('should format activity type with published suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.ContractPublished)).toBe('contract.published')
    })

    it('should format activity type with canceled suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.ContractCanceled)).toBe('contract.canceled')
    })

    it('should format activity type with regenerated suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceRegenerated)).toBe('invoice.regenerated')
    })

    it('should format activity type with incomplete suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.SubscriptionIncomplete)).toBe(
        'subscription.incomplete',
      )
    })

    it.each(Object.values(ActivityTypeEnum))(
      'should separate the resource from the action for %s',
      (activityType) => {
        expect(formatActivityType(activityType)).toContain('.')
      },
    )

    it('should format activity type with payment_status_updated suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoicePaymentStatusUpdated)).toBe(
        'invoice.payment_status_updated',
      )
    })

    it('should format activity type with copied_to_production suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.ProductCategoryCopiedToProduction)).toBe(
        'product_category.copied_to_production',
      )
    })

    it('should format activity type with ready_to_finalize suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceReadyToFinalize)).toBe(
        'invoice.ready_to_finalize',
      )
    })

    it('should format activity type with paid_credit_added suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoicePaidCreditAdded)).toBe(
        'invoice.paid_credit_added',
      )
    })

    it('should format activity type with refund_failure suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.CreditNoteRefundFailure)).toBe(
        'credit_note.refund_failure',
      )
    })

    it('should format activity type with payment_failure suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoicePaymentFailure)).toBe(
        'invoice.payment_failure',
      )
    })

    it('should format activity type with payment_overdue suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoicePaymentOverdue)).toBe(
        'invoice.payment_overdue',
      )
    })

    it('should format activity type with one_off_created suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceOneOffCreated)).toBe(
        'invoice.one_off_created',
      )
    })

    it('should format activity type with terminated suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.SubscriptionTerminated)).toBe(
        'subscription.terminated',
      )
    })

    it('should format activity type with drafted suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceDrafted)).toBe('invoice.drafted')
    })

    it('should format activity type with failed suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceFailed)).toBe('invoice.failed')
    })

    it('should format activity type with voided suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.InvoiceVoided)).toBe('invoice.voided')
    })

    it('should format activity type with recorded suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.PaymentRecorded)).toBe('payment.recorded')
    })

    it('should format activity type with started suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.SubscriptionStarted)).toBe('subscription.started')
    })

    it('should format activity type with sent suffix', () => {
      expect(formatActivityType(ActivityTypeEnum.EmailSent)).toBe('email.sent')
    })

    it.each([
      [ActivityTypeEnum.QuoteApproved, 'quote.approved'],
      [ActivityTypeEnum.QuoteVoided, 'quote.voided'],
      // version_created has to win over the shorter created suffix
      [ActivityTypeEnum.QuoteVersionCreated, 'quote.version_created'],
      [ActivityTypeEnum.OrderFormSigned, 'order_form.signed'],
      [ActivityTypeEnum.OrderFormExpired, 'order_form.expired'],
      [ActivityTypeEnum.OrderFormFileUploaded, 'order_form.file_uploaded'],
      [ActivityTypeEnum.OrderFormCreated, 'order_form.created'],
      [ActivityTypeEnum.OrderExecuted, 'order.executed'],
      [ActivityTypeEnum.OrderCreated, 'order.created'],
    ])('should format %s as %s', (activityType, expected) => {
      expect(formatActivityType(activityType)).toBe(expected)
    })

    it('should return unchanged if no known suffix matches', () => {
      // Mock an enum value that doesn't match any known patterns
      const unknownType = 'unknown_type' as ActivityTypeEnum

      expect(formatActivityType(unknownType)).toBe('unknown_type')
    })
  })

  describe('isDeletedActivityType', () => {
    it('should return true for deleted activity types', () => {
      expect(isDeletedActivityType(ActivityTypeEnum.CustomerDeleted)).toBe(true)
      expect(isDeletedActivityType(ActivityTypeEnum.CouponDeleted)).toBe(true)
      expect(isDeletedActivityType(ActivityTypeEnum.PlanDeleted)).toBe(true)
      expect(isDeletedActivityType(ActivityTypeEnum.BillableMetricDeleted)).toBe(true)
    })

    it('should return false for non-deleted activity types', () => {
      expect(isDeletedActivityType(ActivityTypeEnum.CustomerCreated)).toBe(false)
      expect(isDeletedActivityType(ActivityTypeEnum.CustomerUpdated)).toBe(false)
      expect(isDeletedActivityType(ActivityTypeEnum.InvoiceGenerated)).toBe(false)
      expect(isDeletedActivityType(ActivityTypeEnum.EmailSent)).toBe(false)
    })
  })

  describe('getResourceLink', () => {
    it('should return null when resource is null', () => {
      expect(
        getResourceLink(null, {
          resourceType: 'Invoice',
          activityType: ActivityTypeEnum.InvoiceGenerated,
        }),
      ).toBeNull()
    })

    it('should return null when resource is undefined', () => {
      expect(
        getResourceLink(undefined, {
          resourceType: 'Invoice',
          activityType: ActivityTypeEnum.InvoiceGenerated,
        }),
      ).toBeNull()
    })

    it('should return null for deleted resources', () => {
      expect(
        getResourceLink(
          { id: 'coupon-123', __typename: 'Coupon' as const },
          { resourceType: 'Coupon', activityType: ActivityTypeEnum.CouponDeleted },
        ),
      ).toBeNull()
    })

    it('should return null when activityType is not provided', () => {
      expect(
        getResourceLink({ id: 'invoice-123', __typename: 'Invoice' as const } as Invoice, {
          resourceType: 'Invoice',
        }),
      ).toBeNull()
    })

    it('should return path for BillableMetric', () => {
      const link = getResourceLink(
        { id: 'metric-123', __typename: 'BillableMetric' as const },
        { resourceType: 'BillableMetric', activityType: ActivityTypeEnum.BillableMetricCreated },
      )

      expect(link).toContain('metric-123')
    })

    it('should return path for BillingEntity using its code', () => {
      const link = getResourceLink(
        {
          id: 'entity-123',
          code: 'entity-code',
          __typename: 'BillingEntity' as const,
        } as BillingEntity,
        { resourceType: 'BillingEntity', activityType: ActivityTypeEnum.BillingEntitiesCreated },
      )

      expect(link).toContain('entity-code')
    })

    it('should return path for Coupon', () => {
      const link = getResourceLink(
        { id: 'coupon-123', __typename: 'Coupon' as const },
        { resourceType: 'Coupon', activityType: ActivityTypeEnum.CouponCreated },
      )

      expect(link).toContain('coupon-123')
    })

    it('should return path for CreditNote when both customer and invoice are present', () => {
      const link = getResourceLink(
        {
          id: 'credit-note-123',
          customer: { id: 'customer-123' },
          invoice: { id: 'invoice-123' },
          __typename: 'CreditNote' as const,
        } as CreditNote,
        { resourceType: 'CreditNote', activityType: ActivityTypeEnum.CreditNoteCreated },
      )

      expect(link).toContain('customer-123')
      expect(link).toContain('invoice-123')
      expect(link).toContain('credit-note-123')
    })

    it('should return null for CreditNote without customer or invoice', () => {
      const link = getResourceLink(
        { id: 'credit-note-123', __typename: 'CreditNote' as const } as CreditNote,
        { resourceType: 'CreditNote', activityType: ActivityTypeEnum.CreditNoteCreated },
      )

      expect(link).toBeNull()
    })

    it('should return path for Invoice', () => {
      const link = getResourceLink(
        {
          id: 'invoice-123',
          customer: { id: 'customer-123' },
          __typename: 'Invoice' as const,
        } as Invoice,
        { resourceType: 'Invoice', activityType: ActivityTypeEnum.InvoiceGenerated },
      )

      expect(link).toContain('customer-123')
      expect(link).toContain('invoice-123')
    })

    it('should return path for Feature', () => {
      const link = getResourceLink(
        { id: 'feature-123', __typename: 'FeatureObject' as const },
        { resourceType: 'Feature', activityType: ActivityTypeEnum.FeatureCreated },
      )

      expect(link).toContain('feature-123')
    })

    it('should return path for Plan', () => {
      const link = getResourceLink(
        { id: 'plan-123', __typename: 'Plan' as const },
        { resourceType: 'Plan', activityType: ActivityTypeEnum.PlanCreated },
      )

      expect(link).toContain('plan-123')
    })

    it('should link a Contract to its details route', () => {
      const link = getResourceLink(
        { id: 'contract-123', __typename: 'Contract' },
        { resourceType: 'Contract', activityType: ActivityTypeEnum.ContractCreated },
      )

      expect(link).toBe('/contracts/contract-123')
    })

    it('GIVEN a PlanRateCard resource with its catalog plan THEN links to the plan rate card page', () => {
      const link = getResourceLink(
        {
          id: 'applied-rate-card-123',
          catalogPlan: { id: 'catalog-plan-123' },
          __typename: 'PlanAppliedRateCard' as const,
        } as PlanAppliedRateCard,
        { resourceType: 'PlanRateCard', activityType: ActivityTypeEnum.PlanRateCardUpdated },
      )

      expect(link).toBe('/plan-pricing/catalog-plan-123/rate-cards/applied-rate-card-123')
    })

    it('GIVEN a ContractRateCard resource with its contract THEN links to the contract rate card page', () => {
      const link = getResourceLink(
        {
          id: 'applied-rate-card-123',
          contract: { id: 'contract-123' },
          __typename: 'ContractAppliedRateCard' as const,
        } as ContractAppliedRateCard,
        {
          resourceType: 'ContractRateCard',
          activityType: ActivityTypeEnum.ContractRateCardUpdated,
        },
      )

      expect(link).toBe('/contracts/contract-123/rate-cards/applied-rate-card-123')
    })

    it.each([
      ['PlanRateCard', 'PlanAppliedRateCard', ActivityTypeEnum.PlanRateCardUpdated],
      ['ContractRateCard', 'ContractAppliedRateCard', ActivityTypeEnum.ContractRateCardUpdated],
    ] as const)(
      'GIVEN a %s resource without a parent id THEN returns null',
      (resourceType, typename, activityType) => {
        const link = getResourceLink(
          { id: 'applied-rate-card-123', __typename: typename } as never,
          {
            resourceType,
            activityType,
          },
        )

        expect(link).toBeNull()
      },
    )

    it('GIVEN a deleted PlanRateCard resource THEN returns null', () => {
      const link = getResourceLink(
        {
          id: 'applied-rate-card-123',
          catalogPlan: { id: 'catalog-plan-123' },
          __typename: 'PlanAppliedRateCard' as const,
        } as PlanAppliedRateCard,
        { resourceType: 'PlanRateCard', activityType: ActivityTypeEnum.PlanRateCardDeleted },
      )

      expect(link).toBeNull()
    })

    it('GIVEN a RateCardRate resource THEN returns null', () => {
      const link = getResourceLink({ id: 'resource-123', __typename: 'RateCardRate' } as never, {
        resourceType: 'RateCardRate',
        activityType: ActivityTypeEnum.RateCardRateCreated,
      })

      expect(link).toBeNull()
    })

    it('should return path for Quote', () => {
      const link = getResourceLink(
        { id: 'quote-123', __typename: 'Quote' as const },
        { resourceType: 'Quote', activityType: ActivityTypeEnum.QuoteCreated },
      )

      expect(link).toContain('quote-123')
    })

    it('should return path for OrderForm', () => {
      const link = getResourceLink(
        { id: 'order-form-123', __typename: 'OrderForm' as const },
        { resourceType: 'OrderForm', activityType: ActivityTypeEnum.OrderFormCreated },
      )

      expect(link).toContain('order-form-123')
    })

    it('should return path for Order', () => {
      const link = getResourceLink(
        { id: 'order-123', __typename: 'Order' as const },
        { resourceType: 'Order', activityType: ActivityTypeEnum.OrderCreated },
      )

      expect(link).toContain('order-123')
    })

    it("should return path for Wallet using its customer's id", () => {
      const link = getResourceLink(
        {
          id: 'wallet-123',
          walletCustomer: { id: 'customer-123' },
          __typename: 'Wallet' as const,
        } as unknown as Wallet,
        { resourceType: 'Wallet', activityType: ActivityTypeEnum.WalletCreated },
      )

      expect(link).toContain('customer-123')
    })

    it('should return null for unsupported resource types', () => {
      expect(
        getResourceLink(
          { id: 'subscription-123', __typename: 'Subscription' as const },
          {
            resourceType: 'Subscription' as keyof typeof ResourceTypeEnum,
            activityType: ActivityTypeEnum.SubscriptionStarted,
          },
        ),
      ).toBeNull()
    })
  })
  describe('buildLinkToActivityLog', () => {
    it('should build link with default activityIds filter', () => {
      const result = buildLinkToActivityLog('log-123')

      expect(result).toContain('/devtool/activity-logs/log-123')
      expect(result).toContain('actl_activityIds=log-123')
    })

    it('should build link with custom filter', () => {
      const result = buildLinkToActivityLog('log-456', AvailableFiltersEnum.resourceIds)

      expect(result).toContain('/devtool/activity-logs/log-456')
      expect(result).toContain('actl_resourceIds=log-456')
    })

    it('should build link with activity IDs filter explicitly', () => {
      const result = buildLinkToActivityLog('log-789', AvailableFiltersEnum.activityIds)

      expect(result).toContain('/devtool/activity-logs/log-789')
      expect(result).toContain('actl_activityIds=log-789')
    })

    it('should encode special characters in activity ID', () => {
      const result = buildLinkToActivityLog('log-with-special-chars-#-&-=')

      const url = new URL(result, window.location.origin)

      expect(url.pathname).toBe('/devtool/activity-logs/log-with-special-chars-%23-%26-%3D')
      expect(url.searchParams.get('actl_activityIds')).toBe('log-with-special-chars-#-&-=')
      expect(url.hash).toBe('')
    })
  })
})
