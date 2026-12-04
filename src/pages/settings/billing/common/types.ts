import { ContractStatusEnum, CountryCode, CurrencyEnum } from '~/generated/graphql'

export type BillingContract = {
  status: ContractStatusEnum
  planName: string
  startedAt: string
  endedAt: string | null
}

export type BillingUsageUnit = 'unit' | 'usd' | 'event'

export type BillingIntervalUnit = 'day' | 'week' | 'month' | 'year'

export type BillingGraduatedRange = {
  toValue: string | null
  perUnitAmount: string
  flatAmount: string
}

// Amounts, rates and bounds are decimal strings: format them, never compute with them.
export type BillingPrice =
  | { rateModel: 'standard'; currency: CurrencyEnum; amount: string }
  | { rateModel: 'percentage'; currency: CurrencyEnum; rate: string }
  | { rateModel: 'graduated'; currency: CurrencyEnum; graduatedRanges: BillingGraduatedRange[] }

export type BillingPlanProduct = {
  name: string
  unit: BillingUsageUnit | null
  price: BillingPrice | null
  billingInterval: { unit: BillingIntervalUnit; count: number } | null
}

export type BillingPlanCategory = {
  name: string
  products: BillingPlanProduct[]
}

export type BillingPlan = {
  categories: BillingPlanCategory[]
}

export type BillingInvoicePaymentStatus = 'paid' | 'unpaid' | 'overdue'

export type BillingInvoice = {
  lagoId: string
  number: string
  issuingDate: string
  totalAmountCents: number
  currency: CurrencyEnum
  paymentStatus: BillingInvoicePaymentStatus
}

export type BillingInvoicesPage = {
  invoices: BillingInvoice[]
  nextCursor: string | null
}

export type BillingInvoiceDownload = { status: 'ready'; pdfUrl: string } | { status: 'generating' }

export type BillingWallet = {
  name: string
  status: 'active' | 'terminated'
  balanceCents: number
  currency: CurrencyEnum
}

export type BillingUsageLine = {
  name: string
  unit: BillingUsageUnit | null
  units: string
  amountCents: number
  fromDatetime: string
  toDatetime: string
}

export type BillingCurrentUsage = {
  planName: string | null
  currency: CurrencyEnum | null
  amountCents: number
  fromDatetime: string | null
  toDatetime: string | null
  lines: BillingUsageLine[]
}

export type BillingInformation = {
  name: string | null
  legalName: string | null
  taxIdentificationNumber: string | null
  email: string | null
  addressLine1: string | null
  addressLine2: string | null
  zipcode: string | null
  city: string | null
  state: string | null
  country: CountryCode | null
}

export type BillingInformationFieldErrors = Partial<Record<keyof BillingInformation, string[]>>

export type BillingPaymentMethod = {
  lagoId: string
  isDefault: boolean
}
