import { z } from 'zod'

import { ContractStatusEnum, CountryCode, CurrencyEnum } from '~/generated/graphql'

import {
  BillingContract,
  BillingCurrentUsage,
  BillingInformation,
  BillingInformationFieldErrors,
  BillingInvoiceDownload,
  BillingInvoicesPage,
  BillingPaymentMethod,
  BillingPlan,
  BillingPlanProduct,
  BillingPrice,
  BillingWallet,
} from './types'

// Every billing-accounts wire key of the Billing page lives here: the rest of the page reads the
// camelCase models of `./types`.

const currencySchema = z.enum(CurrencyEnum)

// A unit the page does not know yet falls back to the generic noun rather than failing the block.
const usageUnitSchema = z.enum(['unit', 'usd', 'event']).nullish().catch(null)

export const contractResponseSchema = z
  .object({
    contract: z.object({
      status: z.enum(ContractStatusEnum),
      plan_name: z.string(),
      started_at: z.string(),
      ended_at: z.string().nullable(),
    }),
  })
  .transform(({ contract }): BillingContract => ({
    status: contract.status,
    planName: contract.plan_name,
    startedAt: contract.started_at,
    endedAt: contract.ended_at,
  }))

const priceSchema = z
  .discriminatedUnion('rate_model', [
    z.object({ rate_model: z.literal('standard'), currency: currencySchema, amount: z.string() }),
    z.object({ rate_model: z.literal('percentage'), currency: currencySchema, rate: z.string() }),
    z.object({
      rate_model: z.literal('graduated'),
      currency: currencySchema,
      graduated_ranges: z.array(
        z.object({
          to_value: z.string().nullable(),
          per_unit_amount: z.string(),
          flat_amount: z.string(),
        }),
      ),
    }),
  ])
  .transform((price): BillingPrice => {
    if (price.rate_model === 'standard') {
      return { rateModel: 'standard', currency: price.currency, amount: price.amount }
    }

    if (price.rate_model === 'percentage') {
      return { rateModel: 'percentage', currency: price.currency, rate: price.rate }
    }

    return {
      rateModel: 'graduated',
      currency: price.currency,
      graduatedRanges: price.graduated_ranges.map((range) => ({
        toValue: range.to_value,
        perUnitAmount: range.per_unit_amount,
        flatAmount: range.flat_amount,
      })),
    }
  })

const planProductSchema = z
  .object({
    name: z.string(),
    unit: usageUnitSchema,
    price: priceSchema.nullable(),
    billing_interval_unit: z.enum(['day', 'week', 'month', 'year']).nullable(),
    billing_interval_count: z.number().int().positive().nullable(),
  })
  .transform((product): BillingPlanProduct => ({
    name: product.name,
    unit: product.unit ?? null,
    price: product.price,
    billingInterval:
      product.billing_interval_unit && product.billing_interval_count
        ? { unit: product.billing_interval_unit, count: product.billing_interval_count }
        : null,
  }))

export const planResponseSchema = z
  .object({
    plan: z.object({
      categories: z.array(z.object({ name: z.string(), products: z.array(planProductSchema) })),
    }),
  })
  .transform(({ plan }): BillingPlan => ({ categories: plan.categories }))

export const invoicesResponseSchema = z
  .object({
    invoices: z.array(
      z.object({
        lago_id: z.string(),
        number: z.string(),
        issuing_date: z.string(),
        total_amount_cents: z.number().int(),
        currency: currencySchema,
        payment_status: z.enum(['paid', 'unpaid', 'overdue']),
      }),
    ),
    meta: z.object({ next_cursor: z.string().nullable() }),
  })
  .transform(({ invoices, meta }): BillingInvoicesPage => ({
    invoices: invoices.map((invoice) => ({
      lagoId: invoice.lago_id,
      number: invoice.number,
      issuingDate: invoice.issuing_date,
      totalAmountCents: invoice.total_amount_cents,
      currency: invoice.currency,
      paymentStatus: invoice.payment_status,
    })),
    nextCursor: meta.next_cursor,
  }))

export const invoiceDownloadResponseSchema = z
  .object({ pdf_url: z.string().min(1) })
  .transform(({ pdf_url }): BillingInvoiceDownload => ({ status: 'ready', pdfUrl: pdf_url }))

export const invoicePaymentUrlResponseSchema = z
  .object({ payment_url: z.string().min(1) })
  .transform(({ payment_url }): string => payment_url)

export const walletsResponseSchema = z
  .object({
    wallets: z.array(
      z.object({
        name: z.string(),
        status: z.enum(['active', 'terminated']),
        balance_cents: z.number().int(),
        currency: currencySchema,
      }),
    ),
  })
  .transform(({ wallets }): BillingWallet[] =>
    wallets.map((wallet) => ({
      name: wallet.name,
      status: wallet.status,
      balanceCents: wallet.balance_cents,
      currency: wallet.currency,
    })),
  )

export const currentUsageResponseSchema = z
  .object({
    current_usage: z.object({
      plan_name: z.string().nullable(),
      currency: currencySchema.nullable(),
      amount_cents: z.number().int(),
      from_datetime: z.string().nullable(),
      to_datetime: z.string().nullable(),
      lines: z.array(
        z.object({
          name: z.string(),
          unit: usageUnitSchema,
          units: z.string(),
          amount_cents: z.number().int(),
          from_datetime: z.string(),
          to_datetime: z.string(),
        }),
      ),
    }),
  })
  .transform(({ current_usage: usage }): BillingCurrentUsage => ({
    planName: usage.plan_name,
    currency: usage.currency,
    amountCents: usage.amount_cents,
    fromDatetime: usage.from_datetime,
    toDatetime: usage.to_datetime,
    lines: usage.lines.map((line) => ({
      name: line.name,
      unit: line.unit ?? null,
      units: line.units,
      amountCents: line.amount_cents,
      fromDatetime: line.from_datetime,
      toDatetime: line.to_datetime,
    })),
  }))

const BILLING_INFORMATION_WIRE_KEYS = {
  name: 'name',
  legalName: 'legal_name',
  taxIdentificationNumber: 'tax_identification_number',
  email: 'email',
  addressLine1: 'address_line1',
  addressLine2: 'address_line2',
  zipcode: 'zipcode',
  city: 'city',
  state: 'state',
  country: 'country',
} as const satisfies Record<keyof BillingInformation, string>

const blankToNull = (value: string | null): string | null => value || null

// All ten fields, a blank one as null: lago-api refuses an empty `country`.
export const toBillingInformationRequestBody = (
  information: BillingInformation,
): { billing_information: Record<string, string | null> } => ({
  billing_information: {
    name: blankToNull(information.name),
    legal_name: blankToNull(information.legalName),
    tax_identification_number: blankToNull(information.taxIdentificationNumber),
    email: blankToNull(information.email),
    address_line1: blankToNull(information.addressLine1),
    address_line2: blankToNull(information.addressLine2),
    zipcode: blankToNull(information.zipcode),
    city: blankToNull(information.city),
    state: blankToNull(information.state),
    country: information.country,
  },
})

const validationErrorDetailsSchema = z.record(z.string(), z.array(z.string()))

export const toBillingInformationFieldErrors = (
  errorDetails: unknown,
): BillingInformationFieldErrors | null => {
  const details = validationErrorDetailsSchema.safeParse(errorDetails)

  if (!details.success) return null

  return Object.fromEntries(
    Object.entries(BILLING_INFORMATION_WIRE_KEYS).flatMap(([key, wireKey]) => {
      const codes = details.data[wireKey]

      return codes?.length ? [[key, codes]] : []
    }),
  )
}

export const billingInformationResponseSchema = z
  .object({
    billing_information: z.object({
      name: z.string().nullable(),
      legal_name: z.string().nullable(),
      tax_identification_number: z.string().nullable(),
      email: z.string().nullable(),
      address_line1: z.string().nullable(),
      address_line2: z.string().nullable(),
      zipcode: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
      country: z.enum(CountryCode).nullable(),
    }),
  })
  .transform(({ billing_information: information }): BillingInformation => ({
    name: information.name,
    legalName: information.legal_name,
    taxIdentificationNumber: information.tax_identification_number,
    email: information.email,
    addressLine1: information.address_line1,
    addressLine2: information.address_line2,
    zipcode: information.zipcode,
    city: information.city,
    state: information.state,
    country: information.country,
  }))

export const paymentMethodsResponseSchema = z
  .object({
    payment_methods: z.array(z.object({ lago_id: z.string(), is_default: z.boolean() })),
  })
  .transform(({ payment_methods }): BillingPaymentMethod[] =>
    payment_methods.map((method) => ({ lagoId: method.lago_id, isDefault: method.is_default })),
  )

export const checkoutUrlResponseSchema = z
  .object({ checkout_url: z.string().min(1) })
  .transform(({ checkout_url }): string => checkout_url)
