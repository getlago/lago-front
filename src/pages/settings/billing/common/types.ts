import { ContractStatusEnum, CountryCode, CurrencyEnum } from '~/generated/graphql'

// The bodies billing-accounts answers, keyed as it sends them.

export type BillingContract = {
  status: ContractStatusEnum
  plan_name: string
  started_at: string
  ended_at: string | null
}

export type BillingUsageUnit = 'unit' | 'usd' | 'event'

export type BillingIntervalUnit = 'day' | 'week' | 'month' | 'year'

export type BillingGraduatedRange = {
  to_value: string | null
  per_unit_amount: string
  flat_amount: string
}

export type BillingPrice =
  | { rate_model: 'standard'; currency: CurrencyEnum; amount: string }
  | { rate_model: 'percentage'; currency: CurrencyEnum; rate: string }
  | { rate_model: 'graduated'; currency: CurrencyEnum; graduated_ranges: BillingGraduatedRange[] }

export type BillingPlanProduct = {
  name: string
  unit: BillingUsageUnit | null
  price: BillingPrice | null
  billing_interval_unit: BillingIntervalUnit | null
  billing_interval_count: number | null
}

// `name` is null for the products outside the listed categories, sent last.
export type BillingPlanCategory = {
  name: string | null
  products: BillingPlanProduct[]
}

export type BillingPlan = {
  categories: BillingPlanCategory[]
}

export type BillingInvoicePaymentStatus = 'paid' | 'unpaid' | 'overdue'

export type BillingInvoice = {
  lago_id: string
  number: string
  issuing_date: string
  total_amount_cents: number
  currency: CurrencyEnum
  payment_status: BillingInvoicePaymentStatus
}

export type BillingInvoicesPage = {
  invoices: BillingInvoice[]
  meta: { next_cursor: string | null }
}

export type BillingInvoiceDownload = { status: 'ready'; pdfUrl: string } | { status: 'generating' }

export type BillingWallet = {
  name: string
  status: 'active' | 'terminated'
  balance_cents: number
  currency: CurrencyEnum
}

export type BillingUsageLine = {
  name: string
  unit: BillingUsageUnit | null
  units: string
  amount_cents: number
  from_datetime: string | null
  to_datetime: string | null
}

export type BillingCurrentUsage = {
  plan_name: string | null
  currency: CurrencyEnum | null
  amount_cents: number
  from_datetime: string | null
  to_datetime: string | null
  lines: BillingUsageLine[]
}

export type BillingInformation = {
  name: string | null
  legal_name: string | null
  tax_identification_number: string | null
  email: string | null
  address_line1: string | null
  address_line2: string | null
  zipcode: string | null
  city: string | null
  state: string | null
  country: CountryCode | null
}

export type BillingPaymentMethod = {
  lago_id: string
  is_default: boolean
  type?: string | null
  brand?: string | null
  last4?: string | null
  expiration_month?: string | null
  expiration_year?: string | null
}
