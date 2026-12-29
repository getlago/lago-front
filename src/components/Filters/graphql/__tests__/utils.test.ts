import { DateTime } from 'luxon'

import {
  defineDefaultToDateValue,
  escapeFilterLabel,
  FILTER_VALUE_MAP,
  formatActiveFilterValueDisplay,
  formatFiltersForAppliedRateCardsQuery,
  formatFiltersForContractQuery,
  formatFiltersForContractWalletTransactionsQuery,
  formatFiltersForCreditNotesQuery,
  formatFiltersForCustomerQuery,
  formatFiltersForInvoiceQuery,
  formatFiltersForMrrQuery,
  formatFiltersForOrderFormsQuery,
  formatFiltersForOrdersQuery,
  formatFiltersForProductFiltersQuery,
  formatFiltersForProductsQuery,
  formatFiltersForQuery,
  formatFiltersForQuotesQuery,
  formatFiltersForRateCardsQuery,
  formatFiltersForRevenueStreamsQuery,
  formatFiltersForSecurityLogsQuery,
  formatFiltersForSubscriptionQuery,
  formatFiltersForWebhookLogsQuery,
  formatMetadataFilter,
  getFilterValue,
  isValidDateRangeValue,
  keyWithPrefix,
  mapAppliedRateCardProductFilterValue,
  orderIntervalBounds,
  parseFromToValue,
  parseMetadataFilter,
  unescapeFilterLabel,
} from '~/components/Filters/graphql/utils'
import {
  AMOUNT_INTERVALS_TRANSLATION_MAP,
  AmountFilterInterval,
  AvailableFiltersEnum,
  CustomerFiltersHiddenForProductCatalog,
  filterDataInlineSeparator,
  filterWithoutProductCategoryValue,
  filterWithoutProductFilterValue,
  filterWithoutProductValue,
  InvoiceFiltersHiddenForProductCatalog,
} from '~/components/Filters/presentation/types'
import { ResourceTypeEnum } from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

import baseTranslations from '../../../../../translations/base.json'

describe('Filters utils', () => {
  describe('formatFiltersForInvoiceQuery', () => {
    it('drops hidden filters even when they are set in the URL', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invoiceType', 'one_off')
      searchParams.set('status', 'finalized')

      const result = formatFiltersForInvoiceQuery(
        searchParams,
        InvoiceFiltersHiddenForProductCatalog,
      )

      expect(result).not.toHaveProperty('invoiceType')
      expect(result).toHaveProperty('status')
    })

    it('should format filters for invoice query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('paymentStatus', 'failed,pending')
      searchParams.set('invoiceType', 'advance_charges,credit,one_off,subscription')
      searchParams.set('status', 'finalized')
      searchParams.set('paymentDisputeLost', 'false')
      searchParams.set('paymentOverdue', 'true')
      searchParams.set(
        'customerExternalId',
        `externalCustomerIdValue${filterDataInlineSeparator}my name to be displayed`,
      )
      searchParams.set('randomSearchUrlParam', 'anditsvalue')

      const result = formatFiltersForInvoiceQuery(searchParams)

      expect(result).toEqual({
        customerExternalId: 'externalCustomerIdValue',
        invoiceType: ['advance_charges', 'credit', 'one_off', 'subscription'],
        paymentDisputeLost: false,
        paymentOverdue: true,
        paymentStatus: ['failed', 'pending'],
        status: ['finalized'],
      })

      expect(result).not.toHaveProperty('randomSearchUrlParam')
    })

    it('should return empty object when filters are not valid', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')

      const result = formatFiltersForInvoiceQuery(searchParams)

      expect(result).toEqual({})
    })
  })

  describe('formatFiltersForRevenueStreamsQuery', () => {
    it('should format filters for revenue streams query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('timeGranularity', 'day')
      searchParams.set('customerType', 'company')
      searchParams.set('invoiceType', 'advance_charges,credit,one_off,subscription')
      searchParams.set('status', 'finalized')
      searchParams.set('currency', 'USD')
      searchParams.set('paymentOverdue', 'true')
      searchParams.set('date', '2022-01-01,2022-01-31')
      searchParams.set('country', 'US')
      searchParams.set(
        'customerExternalId',
        `externalCustomerIdValue${filterDataInlineSeparator}my name to be displayed`,
      )
      searchParams.set('planCode', 'planCodeValue')
      searchParams.set('partiallyPaid', 'true')
      searchParams.set('selfBilled', 'true')

      const result = formatFiltersForRevenueStreamsQuery(searchParams)

      expect(result).toEqual({
        customerType: 'company',
        fromDate: '2022-01-01',
        planCode: 'planCodeValue',
        timeGranularity: 'day',
        toDate: '2022-01-31',
        currency: 'USD',
        customerCountry: 'US',
        externalCustomerId: 'externalCustomerIdValue',
      })
    })
  })

  describe('formatFiltersForCreditNotesQuery', () => {
    it('should format filters for credit notes query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cn_creditNoteCreditStatus', 'available,consumed')
      searchParams.set('cn_creditNoteRefundStatus', 'pending,succeeded')
      searchParams.set('cn_creditNoteReason', 'duplicated_charge,order_change')
      searchParams.set('cn_creditNoteType', 'credit,refund')
      searchParams.set('cn_currency', 'USD')
      searchParams.set('cn_invoiceNumber', 'INV-001')
      searchParams.set('cn_selfBilled', 'true')
      searchParams.set(
        'cn_customerExternalId',
        `externalCustomerIdValue${filterDataInlineSeparator}my name to be displayed`,
      )

      const result = formatFiltersForCreditNotesQuery(searchParams)

      expect(result).toEqual({
        creditStatus: ['available', 'consumed'],
        refundStatus: ['pending', 'succeeded'],
        reason: ['duplicated_charge', 'order_change'],
        types: ['credit', 'refund'],
        currency: 'USD',
        invoiceNumber: 'INV-001',
        selfBilled: true,
        customerExternalId: 'externalCustomerIdValue',
      })
    })

    it('should format credit note type filter with all types', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cn_creditNoteType', 'credit,refund,offset')

      const result = formatFiltersForCreditNotesQuery(searchParams)

      expect(result).toEqual({
        types: ['credit', 'refund', 'offset'],
      })
    })

    it('should format credit note type filter with single type', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cn_creditNoteType', 'offset')

      const result = formatFiltersForCreditNotesQuery(searchParams)

      expect(result).toEqual({
        types: ['offset'],
      })
    })

    it('should return empty object when filters are not valid', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')

      const result = formatFiltersForCreditNotesQuery(searchParams)

      expect(result).toEqual({})
    })
  })

  describe('formatFiltersForCustomerQuery', () => {
    it('drops hidden filters even when they are set in the URL', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cu_accountType', 'partner')
      searchParams.set('cu_activeSubscriptions', '1,5')
      searchParams.set('cu_countries', 'US')

      const result = formatFiltersForCustomerQuery(
        searchParams,
        CustomerFiltersHiddenForProductCatalog,
      )

      expect(result).toEqual({ countries: ['US'] })
    })

    it('should format filters for customer query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cu_externalId', 'customer_external_id_123')
      searchParams.set('cu_customerType', 'company')
      searchParams.set('cu_countries', 'US,FR')
      searchParams.set('cu_currencies', 'USD,EUR')
      searchParams.set('cu_zipcodes', '12345,67890')

      const result = formatFiltersForCustomerQuery(searchParams)

      expect(result).toEqual({
        externalId: 'customer_external_id_123',
        customerType: 'company',
        countries: ['US', 'FR'],
        currencies: ['USD', 'EUR'],
        zipcodes: ['12345', '67890'],
      })
    })

    it('should rename activeSubscriptions keys for customer query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('cu_activeSubscriptions', 'isBetween,2,5')

      const result = formatFiltersForCustomerQuery(searchParams)

      expect(result).toEqual({
        activeSubscriptionsCountFrom: 2,
        activeSubscriptionsCountTo: 5,
      })
    })

    it('should map isCustomerTinEmpty ("Customer has Tax ID") onto hasTaxIdentificationNumber', () => {
      const searchParams = new URLSearchParams()

      // The URL value reflects the "Customer has Tax ID" label: 'true' means the customer has one
      searchParams.set('cu_isCustomerTinEmpty', 'true')

      expect(formatFiltersForCustomerQuery(searchParams)).toEqual({
        hasTaxIdentificationNumber: true,
      })

      searchParams.set('cu_isCustomerTinEmpty', 'false')

      expect(formatFiltersForCustomerQuery(searchParams)).toEqual({
        hasTaxIdentificationNumber: false,
      })
    })

    it('should return empty object when filters are not valid', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')

      const result = formatFiltersForCustomerQuery(searchParams)

      expect(result).toEqual({})
    })
  })

  describe('formatFiltersForSubscriptionQuery', () => {
    it('should format filters for subscription query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('sub_externalId', 'subscription_external_id_123')
      searchParams.set('sub_planCode', 'planCodeValue')
      searchParams.set('sub_overriden', 'true')
      searchParams.set('sub_subscriptionStatus', 'active,pending')
      searchParams.set(
        'sub_customerExternalId',
        `externalCustomerIdValue${filterDataInlineSeparator}my name to be displayed`,
      )

      const result = formatFiltersForSubscriptionQuery(searchParams)

      expect(result).toEqual({
        externalId: 'subscription_external_id_123',
        planCode: 'planCodeValue',
        overriden: true,
        status: ['active', 'pending'],
        externalCustomerId: 'externalCustomerIdValue',
      })
    })

    it('should return empty object when filters are not valid', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')

      const result = formatFiltersForSubscriptionQuery(searchParams)

      expect(result).toEqual({})
    })
  })

  describe('formatFiltersForContractQuery', () => {
    it('formats every supported contract filter', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'clf_contractAffiliatedEntityIds',
        `entity-1${filterDataInlineSeparator}France,entity-2${filterDataInlineSeparator}Germany`,
      )
      searchParams.set('clf_customerExternalId', `customer-1${filterDataInlineSeparator}Acme`)
      searchParams.set('clf_externalId', 'contract-2026')
      searchParams.set('clf_contractPlanCode', `enterprise${filterDataInlineSeparator}Enterprise`)
      searchParams.set('clf_contractRateOverrides', 'false')
      searchParams.set('clf_contractStatus', 'active,pending')

      expect(formatFiltersForContractQuery(searchParams)).toEqual({
        billingEntityIds: ['entity-1', 'entity-2'],
        externalCustomerId: 'customer-1',
        externalId: 'contract-2026',
        hasRateOverrides: false,
        planCode: 'enterprise',
        status: ['active', 'pending'],
      })
    })

    it('should return empty object when filters are not valid', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')

      expect(formatFiltersForContractQuery(searchParams)).toEqual({})
    })
  })

  describe('formatFiltersForMrrQuery', () => {
    it('should format filters for MRR query', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('timeGranularity', 'month')
      searchParams.set('customerType', 'individual')
      searchParams.set('invoiceType', 'advance_charges,credit,one_off,subscription')
      searchParams.set('status', 'finalized')
      searchParams.set('currency', 'EUR')
      searchParams.set('paymentOverdue', 'true')
      searchParams.set('date', '2023-01-01,2023-01-31')
      searchParams.set('country', 'FR')
      searchParams.set(
        'customerExternalId',
        `customer123${filterDataInlineSeparator}Customer Display Name`,
      )
      searchParams.set('planCode', 'premium')
      searchParams.set('partiallyPaid', 'true')
      searchParams.set('selfBilled', 'true')

      const result = formatFiltersForMrrQuery(searchParams)

      expect(result).toEqual({
        customerType: 'individual',
        fromDate: '2023-01-01',
        timeGranularity: 'month',
        toDate: '2023-01-31',
        currency: 'EUR',
        customerCountry: 'FR',
        externalCustomerId: 'customer123',
      })
    })
  })

  describe('formatActiveFilterValueDisplay', () => {
    it('should format active filter country value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.country, 'US')

      expect(result).toBe('US')
    })
    it('should format active filter currency value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.currency, 'USD')

      expect(result).toBe('USD')
    })
    it('should format active filter resource type values with translated labels', () => {
      const translations: Record<string, string> = {
        text_1791921974803v4u3b2dekrv: 'Plan rate card',
        text_1796116810319xoxy435q3jd: 'Contract wallet',
        text_17961258421175ipp4v33wnj: 'Catalog plan',
        text_63d3a658c6d84a5843032145: 'Plan',
      }
      const translate = ((key: string) => translations[key] || key) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.resourceTypes,
        `${ResourceTypeEnum.ContractWallet},${ResourceTypeEnum.PlanRateCard},${ResourceTypeEnum.CatalogPlan},${ResourceTypeEnum.Plan}`,
        translate,
      )

      expect(result).toBe('Contract wallet, Plan rate card, Catalog plan, Plan')
    })
    it('should keep unknown resource type values as is', () => {
      const translate = ((key: string) => `translated:${key}`) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.resourceTypes,
        'unknown_type',
        translate,
      )

      expect(result).toBe('unknown_type')
    })
    it('should format active filter customerExternalId value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.customerExternalId,
        `externalCustomerIdValue${filterDataInlineSeparator}my name to be displayed`,
      )

      expect(result).toBe('my name to be displayed')
    })
    it('should format active filter issuingDate value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.issuingDate,
        '2022-01-01,2022-01-31',
      )

      expect(result).toBe('1/1/2022 - 1/31/2022')
    })
    it('should keep positive offsets when formatting an issuingDate value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.issuingDate,
        '2026-08-20T00:00:00.000+02:00,2026-08-20T23:59:59.999+02:00',
      )

      expect(result).toBe('8/20/2026 - 8/20/2026')
    })
    it('should keep negative offsets when formatting a webhookDate value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.webhookDate,
        '2026-08-20T00:00:00.000-05:00,2026-08-20T23:59:59.999-05:00',
      )

      expect(result).toBe('8/20/2026 - 8/20/2026')
    })
    it('should format active filter date value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.date,
        '2022-01-01,2022-01-31',
      )

      expect(result).toBe('1/1/2022 - 1/31/2022')
    })
    it('should format active filter paymentStatus value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.paymentStatus,
        'failed,pending',
      )

      expect(result).toBe('Failed, Pending')
    })
    it('should format active filter planCode value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.planCode, 'planCodeValue')

      expect(result).toBe('PlanCodeValue')
    })
    it('should format active filter productProductCategory productCategory code display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.productProductCategory,
        `prod-1${filterDataInlineSeparator}code-1,prod-2${filterDataInlineSeparator}code-2`,
      )

      expect(result).toBe('code-1, code-2')
    })
    it('should format active filter productProductCategory "Not defined" with translation', () => {
      const translate = ((key: string) =>
        key === 'text_1784214117868fh6rndi4m75' ? 'Not defined' : key) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.productProductCategory,
        `${filterWithoutProductCategoryValue},prod-1${filterDataInlineSeparator}code-1`,
        translate,
      )

      expect(result).toBe('Not defined, code-1')
    })
    it('should format active filter productFilterProductCategory productCategory code display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.productFilterProductCategory,
        `prod-1${filterDataInlineSeparator}code-1,prod-2${filterDataInlineSeparator}code-2`,
      )

      expect(result).toBe('code-1, code-2')
    })
    it('should format active filter productFilterProduct name display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.productFilterProduct,
        `pi-1${filterDataInlineSeparator}Seats,pi-2${filterDataInlineSeparator}Extra`,
      )

      expect(result).toBe('Seats, Extra')
    })
    it('should format active filter productFilterProduct "Not defined" with translation', () => {
      const translate = ((key: string) =>
        key === 'text_1784214117868fh6rndi4m75' ? 'Not defined' : key) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.productFilterProduct,
        `${filterWithoutProductValue},pi-1${filterDataInlineSeparator}Seats`,
        translate,
      )

      expect(result).toBe('Not defined, Seats')
    })
    it('should format active filter appliedRateCardProductFilter name display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardProductFilter,
        `pf-1${filterDataInlineSeparator}Seats,pf-2${filterDataInlineSeparator}Extra`,
      )

      expect(result).toBe('Seats, Extra')
    })
    it('should format active filter appliedRateCardProductFilter "Not defined" with translation', () => {
      const translate = ((key: string) =>
        key === 'text_1784214117868fh6rndi4m75' ? 'Not defined' : key) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardProductFilter,
        filterWithoutProductFilterValue,
        translate,
      )

      expect(result).toBe('Not defined')
    })
    it('should format active filter appliedRateCardProductFilter "Not defined" combined with a real id', () => {
      const translate = ((key: string) =>
        key === 'text_1784214117868fh6rndi4m75' ? 'Not defined' : key) as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardProductFilter,
        `${filterWithoutProductFilterValue},pf-1${filterDataInlineSeparator}Seats`,
        translate,
      )

      expect(result).toBe('Not defined, Seats')
    })
    it('should format active filter appliedRateCardHasOverrides true value display', () => {
      const translate = ((key: string) =>
        key === 'text_65251f46339c650084ce0d57' ? 'True' : 'False') as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardHasOverrides,
        'true',
        translate,
      )

      expect(result).toBe('True')
    })
    it('should format active filter appliedRateCardHasOverrides false value display', () => {
      const translate = ((key: string) =>
        key === 'text_65251f46339c650084ce0d57' ? 'True' : 'False') as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardHasOverrides,
        'false',
        translate,
      )

      expect(result).toBe('False')
    })
    it('should format active filter appliedRateCardProductType fixed value display', () => {
      const translate = ((key: string) =>
        key === 'text_1783980718113ritmy7z94je' ? 'Fixed' : 'Metered') as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardProductType,
        'fixed',
        translate,
      )

      expect(result).toBe('Fixed')
    })
    it('should format active filter appliedRateCardProductType metered value display', () => {
      const translate = ((key: string) =>
        key === 'text_1783980718113ritmy7z94je' ? 'Fixed' : 'Metered') as TranslateFunc

      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.appliedRateCardProductType,
        'metered',
        translate,
      )

      expect(result).toBe('Metered')
    })
    it('should format active filter paymentDisputeLost value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.paymentDisputeLost, 'true')

      expect(result).toBe('True')
    })
    it('should format active filter paymentOverdue value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.paymentOverdue, 'true')

      expect(result).toBe('True')
    })
    it('should format active filter invoiceType value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.invoiceType,
        'advance_charges,credit,one_off,subscription',
      )

      expect(result).toBe('Advance charges, Credit, One off, Subscription')
    })
    it('should format active filter status value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.status, 'finalized')

      expect(result).toBe('Finalized')
    })
    it('should format active filter subscriptionExternalId value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.subscriptionExternalId,
        '1234',
      )

      expect(result).toBe('1234')
    })
    it('should format active filter externalId value display keeping the raw value', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.externalId,
        'external_id_123',
      )

      expect(result).toBe('external_id_123')
    })
    it('should format active filter timeGranularity value display', () => {
      const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.timeGranularity, 'daily')

      expect(result).toBe('Daily')
    })
    it('should format active filter quoteCreatedAt value display', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.quoteCreatedAt,
        '2026-01-01,2026-01-31',
      )

      expect(result).toBe('1/1/2026 - 1/31/2026')
    })
    it('should format active filter multipleCustomers value display extracting names', () => {
      const result = formatActiveFilterValueDisplay(
        AvailableFiltersEnum.multipleCustomers,
        `cust-1${filterDataInlineSeparator}Acme Corp,cust-2${filterDataInlineSeparator}Beta Inc`,
      )

      expect(result).toBe('Acme Corp, Beta Inc')
    })

    describe('GIVEN an is between interval', () => {
      const translate = ((key: string) =>
        key === AMOUNT_INTERVALS_TRANSLATION_MAP[AmountFilterInterval.isBetween]
          ? 'Is between'
          : 'And') as TranslateFunc

      it.each([
        ['ascending bounds', 'isBetween,10,11'],
        ['descending bounds', 'isBetween,11,10'],
      ])('WHEN the amount value has %s THEN should read the interval ascending', (_, value) => {
        const result = formatActiveFilterValueDisplay(AvailableFiltersEnum.amount, value, translate)

        expect(result).toBe('Is between 10 and 11')
      })

      it('WHEN the activeSubscriptions bounds are descending THEN should read the interval ascending', () => {
        const result = formatActiveFilterValueDisplay(
          AvailableFiltersEnum.activeSubscriptions,
          'isBetween,8,3',
          translate,
        )

        expect(result).toBe('Is between 3 and 8')
      })
    })
  })

  describe('getFilterValue', () => {
    it('should return null when filter value is not set', () => {
      const searchParams = new URLSearchParams()

      const result = getFilterValue({
        key: AvailableFiltersEnum.timeGranularity,
        searchParams,
      })

      expect(result).toBeNull()
    })

    it('should get filter value', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('timeGranularity', 'day')
      searchParams.set('randomFilter', 'randomValue')

      const result = getFilterValue({
        key: AvailableFiltersEnum.timeGranularity,
        searchParams,
      })

      expect(result).toBe('day')
    })

    it('should get filter value with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('timeGranularity', 'daily')
      searchParams.set('rs_timeGranularity', 'monthly')
      searchParams.set('rs_randomFilter', 'randomValue')

      const result = getFilterValue({
        key: AvailableFiltersEnum.timeGranularity,
        searchParams,
        prefix: 'rs',
      })

      expect(result).toBe('monthly')
    })
  })

  describe('parseFromToValue', () => {
    it('should handle zero values correctly', () => {
      const result = parseFromToValue('isEqualTo,0,0', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: 0,
        to: 0,
      })
    })

    it('should handle empty values correctly', () => {
      const result = parseFromToValue('isEqualTo,,', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: null,
        to: null,
      })
    })

    it('should handle positive numbers correctly', () => {
      const result = parseFromToValue('isBetween,5,10', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: 5,
        to: 10,
      })
    })

    it('should handle isEqualTo interval', () => {
      const result = parseFromToValue('isEqualTo,7,', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: 7,
        to: 7,
      })
    })

    it('should handle isBetween interval', () => {
      const result = parseFromToValue('isBetween,3,8', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: 3,
        to: 8,
      })
    })

    it('should handle isLessThan interval', () => {
      const result = parseFromToValue('isLessThan,,15', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: null,
        to: 15,
      })
    })

    it('should handle isGreaterThan interval', () => {
      const result = parseFromToValue('isGreaterThan,20,', { from: 'from', to: 'to' })

      expect(result).toEqual({
        from: 20,
        to: null,
      })
    })
  })

  describe('orderIntervalBounds', () => {
    describe('GIVEN an is between interval with both bounds', () => {
      it.each([
        ['the from is greater than the to', 'isBetween,11,10', 'isBetween,10,11'],
        ['the bounds are decimals', 'isBetween,10.5,10.05', 'isBetween,10.05,10.5'],
        ['the from is positive and the to is zero', 'isBetween,3,0', 'isBetween,0,3'],
      ])('WHEN %s THEN should swap the bounds', (_, value, expected) => {
        expect(orderIntervalBounds(value)).toBe(expected)
      })

      it.each([
        ['the from is lower than the to', 'isBetween,10,11'],
        ['the bounds are identical', 'isBetween,10,10'],
        ['both bounds are zero', 'isBetween,0,0'],
        ['a bound is not a number', 'isBetween,abc,10'],
      ])('WHEN %s THEN should keep the value untouched', (_, value) => {
        expect(orderIntervalBounds(value)).toBe(value)
      })
    })

    describe('GIVEN a value without two comparable bounds', () => {
      it.each([
        ['the interval has a single bound', 'isAtLeast,11'],
        ['the interval compares to one bound', 'isEqualTo,11,'],
        ['the upper bound only is set', 'isUpTo,,10'],
        ['the interval is lower than', 'isLessThan,,10'],
        ['the interval is greater than', 'isGreaterThan,11,'],
        ['the is between from is missing', 'isBetween,,10'],
        ['the is between to is missing', 'isBetween,11,'],
        ['the value is empty', ''],
      ])('WHEN %s THEN should keep the value untouched', (_, value) => {
        expect(orderIntervalBounds(value)).toBe(value)
      })
    })
  })

  describe('formatFiltersForQuery', () => {
    it('should format filters without prefix and keyMap', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('country', 'US')
      searchParams.set('currency', 'USD')
      searchParams.set('customerType', 'company')
      searchParams.set('invalidFilter', 'shouldBeIgnored')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [
          AvailableFiltersEnum.country,
          AvailableFiltersEnum.currency,
          AvailableFiltersEnum.customerType,
        ],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        country: 'US',
        currency: 'USD',
        customerType: 'company',
      })
      expect(result).not.toHaveProperty('invalidFilter')
    })

    it('should format filters with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('rs_country', 'FR')
      searchParams.set('rs_currency', 'EUR')
      searchParams.set('rs_timeGranularity', 'month')
      searchParams.set('other_filter', 'shouldBeIgnored')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [
          AvailableFiltersEnum.country,
          AvailableFiltersEnum.currency,
          AvailableFiltersEnum.timeGranularity,
        ],
        filtersNamePrefix: 'rs',
      })

      expect(result).toEqual({
        country: 'FR',
        currency: 'EUR',
        timeGranularity: 'month',
      })
      expect(result).not.toHaveProperty('other_filter')
    })

    it('should format filters with keyMap', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('country', 'US')
      searchParams.set('currency', 'USD')

      const keyMap = {
        [AvailableFiltersEnum.country]: 'customerCountry',
        [AvailableFiltersEnum.currency]: 'customerCurrency',
      }

      const result = formatFiltersForQuery({
        searchParams,
        keyMap,
        availableFilters: [AvailableFiltersEnum.country, AvailableFiltersEnum.currency],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        customerCountry: 'US',
        customerCurrency: 'USD',
      })
    })

    it('should apply filter value transformations', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('paymentStatus', 'failed,pending')
      searchParams.set('paymentOverdue', 'true')
      searchParams.set('amount', 'isBetween,10,100')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [
          AvailableFiltersEnum.paymentStatus,
          AvailableFiltersEnum.paymentOverdue,
          AvailableFiltersEnum.amount,
        ],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        paymentStatus: ['failed', 'pending'],
        paymentOverdue: true,
        amountFrom: 10,
        amountTo: 100,
      })
    })

    it('should handle date filters that return objects', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('date', '2023-01-01,2023-01-31')
      searchParams.set('issuingDate', '2023-02-01,2023-02-28')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.date, AvailableFiltersEnum.issuingDate],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        fromDate: '2023-01-01',
        toDate: '2023-01-31',
        issuingDateFrom: '2023-02-01',
        issuingDateTo: '2023-02-28',
      })
    })

    it('should handle customerExternalId with separator', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'customerExternalId',
        `customer123${filterDataInlineSeparator}Customer Display Name`,
      )

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.customerExternalId],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        customerExternalId: 'customer123',
      })
    })

    it('should handle boolean filters correctly', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('paymentOverdue', 'true')
      searchParams.set('paymentDisputeLost', 'false')
      searchParams.set('selfBilled', 'true')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [
          AvailableFiltersEnum.paymentOverdue,
          AvailableFiltersEnum.paymentDisputeLost,
          AvailableFiltersEnum.selfBilled,
        ],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        paymentOverdue: true,
        paymentDisputeLost: false,
        selfBilled: true,
      })
    })

    it('should handle array filters correctly', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invoiceType', 'subscription,one_off')
      searchParams.set('status', 'finalized,draft')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.invoiceType, AvailableFiltersEnum.status],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        invoiceType: ['subscription', 'one_off'],
        status: ['finalized', 'draft'],
      })
    })

    it('should handle filters with no transformation function', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('planCode', 'premium')
      searchParams.set('invoiceNumber', 'INV-001')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.planCode, AvailableFiltersEnum.invoiceNumber],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        planCode: 'premium',
        invoiceNumber: 'INV-001',
      })
    })

    it('should return empty object when no valid filters are provided', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('invalidFilter', 'value')
      searchParams.set('anotherInvalid', 'anotherValue')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.country, AvailableFiltersEnum.currency],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({})
    })

    it('should handle mixed valid and invalid filters', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('country', 'US')
      searchParams.set('invalidFilter', 'shouldBeIgnored')
      searchParams.set('currency', 'USD')
      searchParams.set('anotherInvalid', 'alsoIgnored')

      const result = formatFiltersForQuery({
        searchParams,
        availableFilters: [AvailableFiltersEnum.country, AvailableFiltersEnum.currency],
        filtersNamePrefix: '',
      })

      expect(result).toEqual({
        country: 'US',
        currency: 'USD',
      })
      expect(result).not.toHaveProperty('invalidFilter')
      expect(result).not.toHaveProperty('anotherInvalid')
    })

    it('should handle filters with prefix and keyMap together', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('rs_country', 'FR')
      searchParams.set('rs_currency', 'EUR')

      const keyMap = {
        [AvailableFiltersEnum.country]: 'customerCountry',
        [AvailableFiltersEnum.currency]: 'customerCurrency',
      }

      const result = formatFiltersForQuery({
        searchParams,
        keyMap,
        availableFilters: [AvailableFiltersEnum.country, AvailableFiltersEnum.currency],
        filtersNamePrefix: 'rs',
      })

      expect(result).toEqual({
        customerCountry: 'FR',
        customerCurrency: 'EUR',
      })
    })
  })

  describe('defineDefaultToDateValue', () => {
    const filtersNamePrefix = 'test'
    const loggedDateKey = keyWithPrefix(AvailableFiltersEnum.loggedDate, filtersNamePrefix)

    const currentTimeString = '2023-06-15T10:30:00.000Z'
    const mockCurrentTime = DateTime.fromISO(currentTimeString).setZone('utc') as DateTime<true>
    const fromDate = mockCurrentTime.minus({ days: 1 }).toISO()

    let mockNow: jest.SpyInstance

    beforeEach(() => {
      // Mock DateTime.now() to return a consistent date for testing
      mockNow = jest.spyOn(DateTime, 'now').mockImplementation(() => mockCurrentTime)
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('should set default loggedDate when no existing value is present', () => {
      const searchParams = new URLSearchParams()

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      expect(result.get(loggedDateKey)).toBe(`,${currentTimeString}`)
    })

    it('should set default loggedDate with empty prefix when no existing value is present', () => {
      const searchParams = new URLSearchParams()

      const result = defineDefaultToDateValue(searchParams, '')

      expect(result.get(keyWithPrefix(AvailableFiltersEnum.loggedDate, ''))).toBe(
        `,${currentTimeString}`,
      )
    })

    it('should preserve existing searchParams when setting default loggedDate', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('existingParam', 'existingValue')

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      expect(result.get('existingParam')).toBe('existingValue')
      expect(result.get(loggedDateKey)).toBe(`,${currentTimeString}`)
    })

    it('should use current time as toDate when existing toDate is in the future', () => {
      const searchParams = new URLSearchParams()
      const futureDate = mockCurrentTime.plus({ days: 1 }).toISO()

      searchParams.set(loggedDateKey, `${fromDate},${futureDate}`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      expect(result.get(loggedDateKey)).toBe(`${fromDate},${currentTimeString}`)
    })

    it('should preserve existing toDate when it is in the past', () => {
      const searchParams = new URLSearchParams()
      const pastDate = mockCurrentTime.minus({ days: 1 }).toISO()

      searchParams.set(loggedDateKey, `${fromDate},${pastDate}`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      // Should use the end of day for the past date
      const expectedEndOfDay = DateTime.fromISO(pastDate).endOf('day').toISO()

      expect(result.get(loggedDateKey)).toBe(`${fromDate},${expectedEndOfDay}`)
    })

    it('should use current time when existing toDate end of day is greater than now', () => {
      const searchParams = new URLSearchParams()
      const currentDate = mockCurrentTime.minus({ hours: 2 }).toISO()

      searchParams.set(loggedDateKey, `${fromDate},${currentDate}`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      // Should use current time because end of day for currentDate would be greater than now
      expect(result.get(loggedDateKey)).toBe(`${fromDate},${currentTimeString}`)
    })

    it('should handle existing loggedDate with only fromDate', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(loggedDateKey, `${fromDate},`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      expect(result.get(loggedDateKey)).toBe(`${fromDate},${currentTimeString}`)
    })

    it('should handle existing loggedDate with only toDate', () => {
      const searchParams = new URLSearchParams()
      const pastDate = mockCurrentTime.minus({ days: 1 }).toISO()

      searchParams.set(loggedDateKey, `,${pastDate}`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      const expectedEndOfDay = DateTime.fromISO(pastDate).endOf('day').toISO()

      expect(result.get(loggedDateKey)).toBe(`,${expectedEndOfDay}`)
    })

    it('should return a new URLSearchParams instance without modifying the original', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('existingParam', 'existingValue')

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      // Original should remain unchanged
      expect(searchParams.get(loggedDateKey)).toBeNull()
      expect(searchParams.get('existingParam')).toBe('existingValue')

      // Result should have the new value
      expect(result.get(loggedDateKey)).toBe(`,${currentTimeString}`)
      expect(result.get('existingParam')).toBe('existingValue')

      // Should be different instances
      expect(result).not.toBe(searchParams)
    })

    it('should handle edge case where toDate is exactly at end of current day', () => {
      // Mock current time to be at start of day
      const startOfDayTimeString = mockCurrentTime.startOf('day').toISO()

      mockNow.mockImplementation(() => DateTime.fromISO(startOfDayTimeString).setZone('utc'))

      const searchParams = new URLSearchParams()
      const endOfCurrentDay = mockCurrentTime.endOf('day').toISO()

      searchParams.set(loggedDateKey, `${fromDate},${endOfCurrentDay}`)

      const result = defineDefaultToDateValue(searchParams, filtersNamePrefix)

      // Since endOfCurrentDay.endOf('day') would be greater than current time (start of day),
      // it should use the current time instead
      expect(result.get(loggedDateKey)).toBe(`${fromDate},${startOfDayTimeString}`)
    })
  })

  describe('parseMetadataFilter', () => {
    it('should parse metadata filter correctly on a single pair', () => {
      const expected = [
        {
          key: 'metadata',
          value: 'value',
        },
      ]

      const result = parseMetadataFilter('metadata=value')

      expect(result).toEqual(expected)
    })

    it('should parse metadata filter correctly on a multi pair', () => {
      const expected = [
        {
          key: 'metadata',
          value: 'value',
        },
        {
          key: 'anotherMetadata',
          value: 'value',
        },
      ]

      const result = parseMetadataFilter('metadata=value&anotherMetadata=value')

      expect(result).toEqual(expected)
    })

    it('should parse metadata filter correctly even without value', () => {
      const expected = [
        {
          key: 'metadata',
          value: '',
        },
      ]

      const result = parseMetadataFilter('metadata')

      expect(result).toEqual(expected)
    })

    it('should parse metadata filter correctly on an empty string', () => {
      const result = parseMetadataFilter('')

      expect(result).toEqual([])
    })
  })

  describe('FILTER_VALUE_MAP', () => {
    describe('GIVEN an is between interval with reversed bounds', () => {
      it('WHEN parsing the amount filter THEN should query the same interval as ordered bounds', () => {
        const result = FILTER_VALUE_MAP[AvailableFiltersEnum.amount]('isBetween,11,10')

        expect(result).toEqual(FILTER_VALUE_MAP[AvailableFiltersEnum.amount]('isBetween,10,11'))
        expect(result).toEqual({ amountFrom: 10, amountTo: 11 })
      })

      it('WHEN parsing the activeSubscriptions filter THEN should query the same interval as ordered bounds', () => {
        const result = FILTER_VALUE_MAP[AvailableFiltersEnum.activeSubscriptions]('isBetween,8,3')

        expect(result).toEqual({ activeSubscriptionsFrom: 3, activeSubscriptionsTo: 8 })
      })
    })

    it('should parse creditNoteType filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.creditNoteType]('credit,refund,offset')

      expect(result).toEqual(['credit', 'refund', 'offset'])
    })

    it('should parse creditNoteType filter with single value', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.creditNoteType]('credit')

      expect(result).toEqual(['credit'])
    })

    it('should parse logEvents filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.logEvents](
        'api_key_created,user_signed_up',
      )

      expect(result).toEqual(['api_key_created', 'user_signed_up'])
    })

    it('should parse logTypes filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.logTypes]('api_key,user')

      expect(result).toEqual(['api_key', 'user'])
    })

    it('should parse userIds filter and extract ids before separator', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.userIds](
        `user-1${filterDataInlineSeparator}alice@example.com,user-2${filterDataInlineSeparator}bob@example.com`,
      )

      expect(result).toEqual(['user-1', 'user-2'])
    })

    it('should parse multipleCustomers filter and extract ids before separator', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.multipleCustomers](
        `cust-1${filterDataInlineSeparator}Acme Corp,cust-2${filterDataInlineSeparator}Beta Inc`,
      )

      expect(result).toEqual(['cust-1', 'cust-2'])
    })

    it('should parse quoteCreatedAt filter into fromDate and toDate', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.quoteCreatedAt]('2026-01-01,2026-01-31')

      expect(result).toEqual({ fromDate: '2026-01-01', toDate: '2026-01-31' })
    })

    it('should parse quoteNumber filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.quoteNumber]('QT-001,QT-002')

      expect(result).toEqual(['QT-001', 'QT-002'])
    })

    it('should parse quoteOrderType filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.quoteOrderType](
        'one_off,subscription_creation',
      )

      expect(result).toEqual(['one_off', 'subscription_creation'])
    })

    it('should parse quoteStatus filter correctly', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.quoteStatus]('draft,approved')

      expect(result).toEqual(['draft', 'approved'])
    })

    it('should map productProductCategory productCategories-only to productCategoryIds', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productProductCategory](
        `prod-1${filterDataInlineSeparator}code-1,prod-2${filterDataInlineSeparator}code-2`,
      )

      expect(result).toEqual({ productCategoryIds: ['prod-1', 'prod-2'] })
    })

    it('should map productProductCategory "Not defined" only to withoutProductCategory', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productProductCategory](
        filterWithoutProductCategoryValue,
      )

      expect(result).toEqual({ withoutProductCategory: true })
    })

    it('should map productProductCategory with "Not defined" and productCategories to both keys', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productProductCategory](
        `${filterWithoutProductCategoryValue},prod-1${filterDataInlineSeparator}code-1`,
      )

      expect(result).toEqual({ productCategoryIds: ['prod-1'], withoutProductCategory: true })
    })

    it('should map productFilterProductCategory the same way as productProductCategory', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productFilterProductCategory](
        `${filterWithoutProductCategoryValue},prod-1${filterDataInlineSeparator}code-1`,
      )

      expect(result).toEqual({ productCategoryIds: ['prod-1'], withoutProductCategory: true })
    })

    it('should map productFilterProduct to the first real productId', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productFilterProduct](
        `pi-1${filterDataInlineSeparator}Seats,pi-2${filterDataInlineSeparator}Extra`,
      )

      expect(result).toEqual({ productId: 'pi-1' })
    })

    it('should map productFilterProduct "Not defined"-only to an empty object', () => {
      const result =
        FILTER_VALUE_MAP[AvailableFiltersEnum.productFilterProduct](filterWithoutProductValue)

      expect(result).toEqual({})
    })

    it('should skip a leading "Not defined" entry and map productFilterProduct to the first real id', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.productFilterProduct](
        `${filterWithoutProductValue},pi-1${filterDataInlineSeparator}Seats`,
      )

      expect(result).toEqual({ productId: 'pi-1' })
    })

    it('should map appliedRateCardHasOverrides "true" to boolean true', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.appliedRateCardHasOverrides]('true')

      expect(result).toBe(true)
    })

    it('should map appliedRateCardHasOverrides "false" to boolean false', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.appliedRateCardHasOverrides]('false')

      expect(result).toBe(false)
    })

    it('FILTER_VALUE_MAP wires appliedRateCardProductFilter to mapAppliedRateCardProductFilterValue', () => {
      expect(FILTER_VALUE_MAP[AvailableFiltersEnum.appliedRateCardProductFilter]).toBe(
        mapAppliedRateCardProductFilterValue,
      )
    })

    it('should map appliedRateCardProductType to the raw value', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.appliedRateCardProductType]('fixed')

      expect(result).toBe('fixed')
    })
  })

  describe('mapAppliedRateCardProductFilterValue', () => {
    it('maps real ids to productFilterIds', () => {
      const result = mapAppliedRateCardProductFilterValue(
        `pf-1${filterDataInlineSeparator}A,pf-2${filterDataInlineSeparator}B`,
      )

      expect(result).toEqual({ productFilterIds: ['pf-1', 'pf-2'] })
    })

    it('maps the "Not defined" sentinel alone to withoutProductFilter, with no productFilterIds key', () => {
      const result = mapAppliedRateCardProductFilterValue(filterWithoutProductFilterValue)

      expect(result).toEqual({ withoutProductFilter: true })
      expect(result).not.toHaveProperty('productFilterIds')
    })

    it('maps "Not defined" combined with a real id to both keys', () => {
      const result = mapAppliedRateCardProductFilterValue(
        `${filterWithoutProductFilterValue},pf-1${filterDataInlineSeparator}A`,
      )

      expect(result).toEqual({ productFilterIds: ['pf-1'], withoutProductFilter: true })
    })
  })

  describe('formatMetadataFilter', () => {
    it('should format metadata filter correctly on a single pair', () => {
      const value = [
        {
          key: 'metadata',
          value: 'value',
        },
      ]

      const expected = 'metadata=value'

      const result = formatMetadataFilter(value)

      expect(result).toEqual(expected)
    })

    it('should format metadata filter correctly on a multi pair', () => {
      const value = [
        {
          key: 'metadata',
          value: 'value',
        },
        {
          key: 'anotherMetadata',
          value: 'value',
        },
      ]

      const expected = 'metadata=value&anotherMetadata=value'

      const result = formatMetadataFilter(value)

      expect(result).toEqual(expected)
    })

    it('should format metadata filter correctly even without value', () => {
      const value = [
        {
          key: 'metadata',
          value: '',
        },
      ]

      const expected = 'metadata='

      const result = formatMetadataFilter(value)

      expect(result).toEqual(expected)
    })

    it('should format metadata filter correctly on an empty array', () => {
      const result = formatMetadataFilter([])

      expect(result).toEqual('')
    })
  })

  describe('formatFiltersForWebhookLogsQuery', () => {
    it('should format webhook status filter with key mapping', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_webhookStatus', 'succeeded,failed')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('statuses', ['succeeded', 'failed'])
    })

    it('should format webhook event types filter with key mapping', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_webhookEventTypes', 'invoice.created,customer.created')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('eventTypes', ['invoice.created', 'customer.created'])
    })

    it('should format webhook http statuses filter with key mapping', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_webhookHttpStatuses', '200,404,500')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('httpStatuses', ['200', '404', '500'])
    })

    it('should format webhook date filter', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_webhookDate', '2024-01-01T00:00:00.000Z,2024-01-31T23:59:59.000Z')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('fromDate', '2024-01-01T00:00:00.000Z')
      expect(result).toHaveProperty('toDate')
    })

    it('should set default toDate when no date filter is provided', () => {
      const searchParams = new URLSearchParams()

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('toDate')
    })

    it('should ignore filters not in WebhookLogsAvailableFilters', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_paymentStatus', 'failed')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).not.toHaveProperty('paymentStatus')
    })

    it('should format all webhook filters together', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('dw_webhookStatus', 'failed')
      searchParams.set('dw_webhookEventTypes', 'invoice.created')
      searchParams.set('dw_webhookHttpStatuses', '500')

      const result = formatFiltersForWebhookLogsQuery(searchParams)

      expect(result).toHaveProperty('statuses', ['failed'])
      expect(result).toHaveProperty('eventTypes', ['invoice.created'])
      expect(result).toHaveProperty('httpStatuses', ['500'])
    })
  })

  describe('FILTER_VALUE_MAP webhook entries', () => {
    it('should parse webhookDate filter', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookDate](
        '2024-01-01T00:00:00.000Z,2024-01-31T23:59:59.000Z',
      )

      expect(result).toEqual({
        fromDate: '2024-01-01T00:00:00.000Z',
        toDate: '2024-01-31T23:59:59.000Z',
      })
    })

    it('should parse webhookDate filter with only fromDate', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookDate]('2024-01-01T00:00:00.000Z,')

      expect(result).toEqual({
        fromDate: '2024-01-01T00:00:00.000Z',
        toDate: undefined,
      })
    })

    it('should parse webhookDate filter with only toDate', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookDate](',2024-01-31T23:59:59.000Z')

      expect(result).toEqual({
        fromDate: undefined,
        toDate: '2024-01-31T23:59:59.000Z',
      })
    })

    it('should parse webhookEventTypes filter', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookEventTypes](
        'invoice.created,customer.created,subscription.updated',
      )

      expect(result).toEqual(['invoice.created', 'customer.created', 'subscription.updated'])
    })

    it('should parse webhookEventTypes filter with single value', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookEventTypes]('invoice.created')

      expect(result).toEqual(['invoice.created'])
    })

    it('should parse webhookHttpStatuses filter', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookHttpStatuses]('200,404,500')

      expect(result).toEqual(['200', '404', '500'])
    })

    it('should parse webhookHttpStatuses filter with single value', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookHttpStatuses]('200')

      expect(result).toEqual(['200'])
    })

    it('should parse webhookStatus filter', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookStatus]('succeeded,failed')

      expect(result).toEqual(['succeeded', 'failed'])
    })

    it('should parse webhookStatus filter with single value', () => {
      const result = FILTER_VALUE_MAP[AvailableFiltersEnum.webhookStatus]('pending')

      expect(result).toEqual(['pending'])
    })
  })
  describe('formatFiltersForSecurityLogsQuery', () => {
    const currentTimeString = '2025-06-15T10:30:00.000Z'
    const mockCurrentTime = DateTime.fromISO(currentTimeString).setZone('utc') as DateTime<true>

    beforeEach(() => {
      jest.spyOn(DateTime, 'now').mockImplementation(() => mockCurrentTime)
    })

    afterEach(() => {
      jest.restoreAllMocks()
    })

    it('should format security log filters with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('secul_logEvents', 'api_key_created,user_signed_up')
      searchParams.set('secul_logTypes', 'api_key,user')
      searchParams.set(
        'secul_userIds',
        `user-1${filterDataInlineSeparator}alice@example.com,user-2${filterDataInlineSeparator}bob@example.com`,
      )

      const result = formatFiltersForSecurityLogsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          logEvents: ['api_key_created', 'user_signed_up'],
          logTypes: ['api_key', 'user'],
          userIds: ['user-1', 'user-2'],
        }),
      )
    })

    it('should format security log filters with loggedDate', () => {
      const searchParams = new URLSearchParams()
      const pastDate = mockCurrentTime.minus({ days: 30 }).toISO()

      searchParams.set('secul_loggedDate', `${pastDate},${currentTimeString}`)

      const result = formatFiltersForSecurityLogsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          fromDate: pastDate,
          toDate: currentTimeString,
        }),
      )
    })

    it('should inject default toDate when no loggedDate is provided', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('secul_logEvents', 'api_key_created')

      const result = formatFiltersForSecurityLogsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          logEvents: ['api_key_created'],
          fromDate: undefined,
          toDate: currentTimeString,
        }),
      )
    })

    it('should ignore filters with a different prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('actl_logEvents', 'api_key_created')
      searchParams.set('secul_logTypes', 'api_key')

      const result = formatFiltersForSecurityLogsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          logTypes: ['api_key'],
        }),
      )
    })
  })

  describe('formatFiltersForProductsQuery', () => {
    it('should map productCategories-only ProductCategory filter to productCategoryIds', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'pit_productProductCategory',
        `prod-1${filterDataInlineSeparator}code-1,prod-2${filterDataInlineSeparator}code-2`,
      )

      const result = formatFiltersForProductsQuery(searchParams)

      expect(result).toEqual({ productCategoryIds: ['prod-1', 'prod-2'] })
    })

    it('should map "Not defined"-only ProductCategory filter to withoutProductCategory with no productCategoryIds', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('pit_productProductCategory', filterWithoutProductCategoryValue)

      const result = formatFiltersForProductsQuery(searchParams)

      expect(result).toEqual({ withoutProductCategory: true })
      expect(result).not.toHaveProperty('productCategoryIds')
    })

    it('should map "Not defined" + productCategories + productType to all three query args', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'pit_productProductCategory',
        `${filterWithoutProductCategoryValue},prod-1${filterDataInlineSeparator}code-1`,
      )
      searchParams.set('pit_productType', 'fixed')

      const result = formatFiltersForProductsQuery(searchParams)

      expect(result).toEqual({
        productCategoryIds: ['prod-1'],
        withoutProductCategory: true,
        productType: 'fixed',
      })
    })
  })

  describe('formatFiltersForProductFiltersQuery', () => {
    it('maps the product-item filter to a single productId', () => {
      const params = new URLSearchParams()

      params.set('pif_productFilterProduct', 'pi-1|-_-|Seats')

      expect(formatFiltersForProductFiltersQuery(params)).toEqual({ productId: 'pi-1' })
    })

    it('keeps only the first product when multiple are selected', () => {
      const params = new URLSearchParams()

      params.set(
        'pif_productFilterProduct',
        `pi-1${filterDataInlineSeparator}Seats,pi-2${filterDataInlineSeparator}Extra`,
      )

      expect(formatFiltersForProductFiltersQuery(params)).toEqual({ productId: 'pi-1' })
    })

    it('maps the ProductCategory filter to a plural productCategoryIds array', () => {
      const params = new URLSearchParams()

      params.set(
        'pif_productFilterProductCategory',
        `cat-1${filterDataInlineSeparator}code-1,cat-2${filterDataInlineSeparator}code-2`,
      )

      expect(formatFiltersForProductFiltersQuery(params)).toEqual({
        productCategoryIds: ['cat-1', 'cat-2'],
      })
    })

    it('maps a "Not defined"-only ProductCategory filter to withoutProductCategory', () => {
      const params = new URLSearchParams()

      params.set('pif_productFilterProductCategory', filterWithoutProductCategoryValue)

      const result = formatFiltersForProductFiltersQuery(params)

      expect(result).toEqual({ withoutProductCategory: true })
      expect(result).not.toHaveProperty('productCategoryIds')
    })

    it('maps "Not defined" + productCategories + a product to all three query args', () => {
      const params = new URLSearchParams()

      params.set(
        'pif_productFilterProductCategory',
        `${filterWithoutProductCategoryValue},cat-1${filterDataInlineSeparator}code-1`,
      )
      params.set('pif_productFilterProduct', `pi-1${filterDataInlineSeparator}Seats`)

      expect(formatFiltersForProductFiltersQuery(params)).toEqual({
        productCategoryIds: ['cat-1'],
        withoutProductCategory: true,
        productId: 'pi-1',
      })
    })

    it('returns an empty object when no filter is set', () => {
      const params = new URLSearchParams()

      expect(formatFiltersForProductFiltersQuery(params)).toEqual({})
    })
  })

  describe('formatFiltersForRateCardsQuery', () => {
    it('maps the Product category filter to a plural productCategoryIds array', () => {
      const params = new URLSearchParams()

      params.set(
        'rc_rateCardProductCategory',
        `cat-1${filterDataInlineSeparator}A,cat-2${filterDataInlineSeparator}B`,
      )

      expect(formatFiltersForRateCardsQuery(params)).toEqual({
        productCategoryIds: ['cat-1', 'cat-2'],
      })
    })

    it('filters the "Not defined" sentinel out of the productCategoryIds array', () => {
      const params = new URLSearchParams()

      params.set(
        'rc_rateCardProductCategory',
        `${filterWithoutProductValue},cat-1${filterDataInlineSeparator}A`,
      )

      expect(formatFiltersForRateCardsQuery(params)).toEqual({
        productCategoryIds: ['cat-1'],
      })
    })

    it('returns an empty productCategoryIds array when only the "Not defined" sentinel is selected', () => {
      const params = new URLSearchParams()

      params.set('rc_rateCardProductCategory', filterWithoutProductValue)

      expect(formatFiltersForRateCardsQuery(params)).toEqual({
        productCategoryIds: [],
      })
    })

    it('maps the Product filter to a plural productIds array', () => {
      const params = new URLSearchParams()

      params.set(
        'rc_rateCardProduct',
        `id1${filterDataInlineSeparator}A,id2${filterDataInlineSeparator}B`,
      )

      expect(formatFiltersForRateCardsQuery(params)).toEqual({
        productIds: ['id1', 'id2'],
      })
    })

    it('maps the Product filter filter to a plural productFilterIds array', () => {
      const params = new URLSearchParams()

      params.set(
        'rc_rateCardProductFilter',
        `f1${filterDataInlineSeparator}A,f2${filterDataInlineSeparator}B`,
      )

      expect(formatFiltersForRateCardsQuery(params)).toEqual({
        productFilterIds: ['f1', 'f2'],
      })
    })

    it('returns an empty object when no filter is set', () => {
      const params = new URLSearchParams()

      expect(formatFiltersForRateCardsQuery(params)).toEqual({})
    })
  })

  describe('formatFiltersForAppliedRateCardsQuery', () => {
    it('maps the Has rate overrides filter to a boolean', () => {
      const params = new URLSearchParams()

      params.set('arc_appliedRateCardHasOverrides', 'false')

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        hasRateOverrides: false,
      })
    })

    it('maps the Category filter to productCategoryIds only when real ids are selected', () => {
      const params = new URLSearchParams()

      params.set(
        'arc_productProductCategory',
        `cat-1${filterDataInlineSeparator}A,cat-2${filterDataInlineSeparator}B`,
      )

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        productCategoryIds: ['cat-1', 'cat-2'],
      })
    })

    it('maps the Category "Not defined" selection to withoutProductCategory with no productCategoryIds key', () => {
      const params = new URLSearchParams()

      params.set('arc_productProductCategory', filterWithoutProductCategoryValue)

      const result = formatFiltersForAppliedRateCardsQuery(params)

      expect(result).toEqual({ withoutProductCategory: true })
      expect(result).not.toHaveProperty('productCategoryIds')
    })

    it('maps the Product filter to productIds', () => {
      const params = new URLSearchParams()

      params.set(
        'arc_rateCardProduct',
        `id1${filterDataInlineSeparator}A,id2${filterDataInlineSeparator}B`,
      )

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        productIds: ['id1', 'id2'],
      })
    })

    it('maps the Product filters facet with "Not defined" and a real id to both keys', () => {
      const params = new URLSearchParams()

      params.set(
        'arc_appliedRateCardProductFilter',
        `${filterWithoutProductFilterValue},pf-1${filterDataInlineSeparator}A`,
      )

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        productFilterIds: ['pf-1'],
        withoutProductFilter: true,
      })
    })

    it('maps the Product type filter to productType', () => {
      const params = new URLSearchParams()

      params.set('arc_appliedRateCardProductType', 'fixed')

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        productType: 'fixed',
      })
    })

    it('merges all 5 facets into one object with no key collisions', () => {
      const params = new URLSearchParams()

      params.set('arc_appliedRateCardHasOverrides', 'true')
      params.set('arc_productProductCategory', `cat-1${filterDataInlineSeparator}A`)
      params.set('arc_rateCardProduct', `id1${filterDataInlineSeparator}A`)
      params.set(
        'arc_appliedRateCardProductFilter',
        `${filterWithoutProductFilterValue},pf-1${filterDataInlineSeparator}A`,
      )
      params.set('arc_appliedRateCardProductType', 'metered')

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({
        hasRateOverrides: true,
        productCategoryIds: ['cat-1'],
        productIds: ['id1'],
        productFilterIds: ['pf-1'],
        withoutProductFilter: true,
        productType: 'metered',
      })
    })

    it('returns an empty object when no filter is set', () => {
      const params = new URLSearchParams()

      expect(formatFiltersForAppliedRateCardsQuery(params)).toEqual({})
    })
  })

  describe('formatFiltersForQuotesQuery', () => {
    it('should format quote filters with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('qu_quoteStatus', 'draft,approved')
      searchParams.set('qu_quoteNumber', 'QT-001,QT-002')
      searchParams.set('qu_quoteOrderType', 'one_off,subscription_creation')

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          statuses: ['draft', 'approved'],
          numbers: ['QT-001', 'QT-002'],
          orderTypes: ['one_off', 'subscription_creation'],
        }),
      )
    })

    it('should format multipleCustomers filter extracting ids', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'qu_multipleCustomers',
        `cust-1${filterDataInlineSeparator}Acme Corp,cust-2${filterDataInlineSeparator}Beta Inc`,
      )

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          customers: ['cust-1', 'cust-2'],
        }),
      )
    })

    it('should format quoteCreatedAt filter into fromDate and toDate', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('qu_quoteCreatedAt', '2026-01-01,2026-01-31')

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          fromDate: '2026-01-01',
          toDate: '2026-01-31',
        }),
      )
    })

    it('should format userIds filter as owners', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'qu_userIds',
        `user-1${filterDataInlineSeparator}alice@example.com,user-2${filterDataInlineSeparator}bob@example.com`,
      )

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          owners: ['user-1', 'user-2'],
        }),
      )
    })

    it('should ignore filters with a different prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('secul_logTypes', 'api_key')
      searchParams.set('qu_quoteStatus', 'draft')

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          statuses: ['draft'],
        }),
      )
      expect(result).not.toHaveProperty('logTypes')
    })
  })

  describe('GIVEN contract wallet transaction filters', () => {
    it('WHEN they are all in the URL THEN should map each to its query variable', () => {
      const searchParams = new URLSearchParams({
        cwt_contractWalletTransactionAllocationCode: 'monthly_grant',
        cwt_contractWalletTransactionCreatedAt: '2026-11-01T00:00:00.000Z,2026-12-01T23:59:59.999Z',
        cwt_contractWalletTransactionDirection: 'inbound',
        cwt_contractWalletTransactionReason: 'top_up',
        cwt_contractWalletTransactionStatus: 'settled',
      })

      expect(formatFiltersForContractWalletTransactionsQuery(searchParams)).toEqual({
        creditAllocationCode: 'monthly_grant',
        createdAtFrom: '2026-11-01T00:00:00.000Z',
        createdAtTo: '2026-12-01T23:59:59.999Z',
        direction: 'inbound',
        reason: 'top_up',
        status: 'settled',
      })
    })

    it.each([
      [
        AvailableFiltersEnum.contractWalletTransactionAllocationCode,
        'monthly_grant',
        'monthly_grant',
      ],
      [
        AvailableFiltersEnum.contractWalletTransactionCreatedAt,
        '2026-11-01T00:00:00.000Z,2026-12-01T23:59:59.999Z',
        '11/1/2026 - 12/1/2026',
      ],
      [AvailableFiltersEnum.contractWalletTransactionDirection, 'inbound', 'Inbound'],
      [AvailableFiltersEnum.contractWalletTransactionReason, 'top_up', 'Top-up'],
      [AvailableFiltersEnum.contractWalletTransactionStatus, 'settled', 'Settled'],
      [AvailableFiltersEnum.contractWalletTransactionStatus, 'unknown', 'unknown'],
    ])('WHEN %s is %s THEN its chip should read %s', (filter, value, copy) => {
      const copyByKey: Record<string, string> = baseTranslations

      expect(formatActiveFilterValueDisplay(filter, value, (key) => copyByKey[key])).toBe(copy)
    })
  })

  describe('formatFiltersForOrderFormsQuery', () => {
    it('should format order form status filter with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('of_orderFormStatus', 'generated,signed')

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          status: ['generated', 'signed'],
        }),
      )
    })

    it('should format order form number filter as number', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('of_orderFormNumber', 'OF-001,OF-002')

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          number: ['OF-001', 'OF-002'],
        }),
      )
    })

    it('should format multipleCustomers filter as customerId extracting ids', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'of_multipleCustomers',
        `cust-1${filterDataInlineSeparator}Acme Corp,cust-2${filterDataInlineSeparator}Beta Inc`,
      )

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          customerId: ['cust-1', 'cust-2'],
        }),
      )
    })

    it('should format orderFormCreatedAt into createdAtFrom and createdAtTo', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('of_orderFormCreatedAt', '2026-01-01,2026-01-31')

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          createdAtFrom: '2026-01-01',
          createdAtTo: '2026-01-31',
        }),
      )
    })

    it('should format userIds filter as ownerId', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'of_userIds',
        `user-1${filterDataInlineSeparator}alice@example.com,user-2${filterDataInlineSeparator}bob@example.com`,
      )

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          ownerId: ['user-1', 'user-2'],
        }),
      )
    })

    it('should ignore filters with a different prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('qu_quoteStatus', 'draft')
      searchParams.set('of_orderFormStatus', 'signed')

      const result = formatFiltersForOrderFormsQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          status: ['signed'],
        }),
      )
      expect(result).not.toHaveProperty('statuses')
    })
  })

  describe('formatFiltersForOrdersQuery', () => {
    it('should format order status filter with prefix', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('or_orderStatus', 'created,executed')

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          status: ['created', 'executed'],
        }),
      )
    })

    it('should format order number filter as number', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('or_orderNumber', 'OR-001,OR-002')

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          number: ['OR-001', 'OR-002'],
        }),
      )
    })

    it('should format execution mode filter', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('or_orderExecutionMode', 'execute_in_lago,order_only')

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          executionMode: ['execute_in_lago', 'order_only'],
        }),
      )
    })

    it('should format multipleCustomers filter as customerId extracting ids', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'or_multipleCustomers',
        `cust-1${filterDataInlineSeparator}Acme Corp,cust-2${filterDataInlineSeparator}Beta Inc`,
      )

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          customerId: ['cust-1', 'cust-2'],
        }),
      )
    })

    it('should format userIds filter as ownerId extracting ids', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'or_userIds',
        `user-1${filterDataInlineSeparator}Alice,user-2${filterDataInlineSeparator}Bob`,
      )

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          ownerId: ['user-1', 'user-2'],
        }),
      )
    })

    it('should format orderExecutedAt into executedAtFrom and executedAtTo', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('or_orderExecutedAt', '2026-01-01,2026-01-31')

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          executedAtFrom: '2026-01-01',
          executedAtTo: '2026-01-31',
        }),
      )
    })

    it('should ignore unknown params', () => {
      const searchParams = new URLSearchParams()

      searchParams.set('or_orderStatus', 'created')
      searchParams.set('randomSearchUrlParam', 'anditsvalue')

      const result = formatFiltersForOrdersQuery(searchParams)

      expect(result).toEqual({ status: ['created'] })
    })
  })

  describe('comma-safe filter labels (escapeFilterLabel / unescapeFilterLabel)', () => {
    it('escapes and unescapes a label containing commas, round-tripping exactly', () => {
      const label = 'Bernhard, Strosin & Rolfson'
      const escaped = escapeFilterLabel(label)

      expect(escaped).not.toContain(',')
      expect(unescapeFilterLabel(escaped)).toBe(label)
    })

    it('is a no-op for labels without commas', () => {
      expect(escapeFilterLabel('Acme Corp')).toBe('Acme Corp')
      expect(unescapeFilterLabel('Acme Corp')).toBe('Acme Corp')
    })

    it('keeps a comma-named customer as a single multipleCustomers chip with the real name', () => {
      const value = `cust-1${filterDataInlineSeparator}${escapeFilterLabel('Bernhard, Strosin & Rolfson')}`

      expect(formatActiveFilterValueDisplay(AvailableFiltersEnum.multipleCustomers, value)).toBe(
        'Bernhard, Strosin & Rolfson',
      )
    })

    it('extracts a single customer id from a comma-named customer in the query filters', () => {
      const searchParams = new URLSearchParams()

      searchParams.set(
        'qu_multipleCustomers',
        `cust-1${filterDataInlineSeparator}${escapeFilterLabel('Bernhard, Strosin & Rolfson')}`,
      )

      const result = formatFiltersForQuotesQuery(searchParams)

      expect(result).toEqual(
        expect.objectContaining({
          customers: ['cust-1'],
        }),
      )
    })
  })

  describe('isValidDateRangeValue', () => {
    describe('GIVEN an ordered range', () => {
      it.each([
        ['a from before the to', '2024-01-01T00:00:00.000Z,2024-01-31T23:59:59.999Z'],
        ['a single-day range', '2024-01-01T00:00:00.000Z,2024-01-01T23:59:59.999Z'],
        ['identical bounds', '2024-01-01T00:00:00.000Z,2024-01-01T00:00:00.000Z'],
      ])('WHEN the value has %s THEN should be valid', (_, value) => {
        expect(isValidDateRangeValue(value)).toBe(true)
      })
    })

    describe('GIVEN a range that cannot be queried', () => {
      it.each([
        ['the to is before the from', '2024-01-31T23:59:59.999Z,2024-01-01T00:00:00.000Z'],
        ['the from is missing', ',2024-01-31T23:59:59.999Z'],
        ['the to is missing', '2024-01-01T00:00:00.000Z,'],
        ['both bounds are missing', ','],
        ['a bound is unparsable', 'not-a-date,2024-01-31T23:59:59.999Z'],
        ['there is no separator', '2024-01-01T00:00:00.000Z'],
        ['the value is empty', ''],
      ])('WHEN %s THEN should be invalid', (_, value) => {
        expect(isValidDateRangeValue(value)).toBe(false)
      })

      it('WHEN the value is undefined THEN should be invalid', () => {
        expect(isValidDateRangeValue(undefined)).toBe(false)
      })
    })
  })
})
