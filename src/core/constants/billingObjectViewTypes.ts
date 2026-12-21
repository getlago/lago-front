// Billing objects that mount the per-object payment & invoicing settings
// (drawers, field components, summaries). Each surface carries its own
// parametric copy via VIEW_TYPE_TRANSLATION_KEYS.
export enum ViewTypeEnum {
  Contract = 'contract',
  Subscription = 'subscription',
  WalletTopUp = 'walletTopUp',
  WalletRecurringTopUp = 'walletRecurringTopUp',
  WalletTransactionTopUp = 'walletTransactionTopUp',
  OneOffInvoice = 'oneOffInvoice',
}

export const VIEW_TYPE_TRANSLATION_KEYS: Record<ViewTypeEnum, string> = {
  [ViewTypeEnum.Contract]: 'text_17900187850083qq7n4r5x6g',
  [ViewTypeEnum.Subscription]: 'text_1764327933607nrezuuiheuc',
  [ViewTypeEnum.WalletTopUp]: 'text_1765895170354ovelm7g07o4',
  [ViewTypeEnum.WalletRecurringTopUp]: 'text_1765959116589recur1ngrul',
  [ViewTypeEnum.WalletTransactionTopUp]: 'text_17659678187872em8xoix499',
  [ViewTypeEnum.OneOffInvoice]: 'text_1766405484863ts63ubynxt3',
}

// Full-sentence captions under the "Invoicing settings" / "Payments apps and
// settings" headings (form sections + drawer titles). Per-view sentences, not
// a parametric template: the wallet-scoped surfaces phrase around "the wallet
// [...] invoices" while the others phrase around the object itself.
export const VIEW_TYPE_INVOICING_CAPTION_KEYS: Record<ViewTypeEnum, string> = {
  [ViewTypeEnum.Contract]: 'text_17900187850085d5g0gun480',
  [ViewTypeEnum.Subscription]: 'text_1782738644346p066xtwa8yj',
  [ViewTypeEnum.WalletTopUp]: 'text_1785164421080mvdaqb17yzp',
  [ViewTypeEnum.WalletRecurringTopUp]: 'text_17851644210806680b9rdlpa',
  [ViewTypeEnum.WalletTransactionTopUp]: 'text_17851644210809yu9jgh0zsr',
  [ViewTypeEnum.OneOffInvoice]: 'text_1785164421080j4ohbewttiq',
}

export const VIEW_TYPE_INTEGRATIONS_CAPTION_KEYS: Record<ViewTypeEnum, string> = {
  [ViewTypeEnum.Contract]: 'text_1790063786375kwwwep9h7cd',
  [ViewTypeEnum.Subscription]: 'text_178948416677832fz1lquc9c',
  [ViewTypeEnum.WalletTopUp]: 'text_1789472252793x4lfuqim3a1',
  [ViewTypeEnum.WalletRecurringTopUp]: 'text_1789484166778pyg3ypgpdgo',
  [ViewTypeEnum.WalletTransactionTopUp]: 'text_1789484166778hblkj5i4ue4',
  [ViewTypeEnum.OneOffInvoice]: 'text_1789484166778ng9z9mfgqc7',
}

export const VIEW_TYPE_PAYMENT_CAPTION_KEYS: Record<ViewTypeEnum, string> = {
  [ViewTypeEnum.Contract]: 'text_1790018785008zycb16wfr1x',
  [ViewTypeEnum.Subscription]: 'text_17828013737955532qxu3wq4',
  [ViewTypeEnum.WalletTopUp]: 'text_1785164421080e3ku2v2stj6',
  [ViewTypeEnum.WalletRecurringTopUp]: 'text_1785164421080tk7v5844l7t',
  [ViewTypeEnum.WalletTransactionTopUp]: 'text_1785164421080k7xsvr02s6q',
  [ViewTypeEnum.OneOffInvoice]: 'text_17851644210801zgw4bfuqv5',
}

type InheritLabelKeys = {
  paymentOption: string
  paymentSummary: string
  integrationOption: string
  integrationSummary: string
}

const CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS: InheritLabelKeys = {
  paymentOption: 'text_17893745905099pokuoi3cgy',
  paymentSummary: 'text_1789374590510l3b1mod7l77',
  integrationOption: 'text_1789484418605ewe86zu0g4c',
  integrationSummary: 'text_17894845850934kgklcyl5dz',
}

// `ConnectionResolvable#fallback_record`: wallet transactions and recurring rules inherit
// from their wallet first, then from the customer.
const WALLET_OR_CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS: InheritLabelKeys = {
  paymentOption: 'text_1796906554405t6m58ksv1so',
  paymentSummary: 'text_1796906554405juhrqix9ujq',
  integrationOption: 'text_1796906554405bgwnmdl7g9h',
  integrationSummary: 'text_17969065544056prwqurjc20',
}

export const VIEW_TYPE_INHERIT_LABEL_KEYS: Record<ViewTypeEnum, InheritLabelKeys> = {
  [ViewTypeEnum.Contract]: CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
  [ViewTypeEnum.Subscription]: CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
  [ViewTypeEnum.WalletTopUp]: CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
  [ViewTypeEnum.WalletRecurringTopUp]: WALLET_OR_CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
  [ViewTypeEnum.WalletTransactionTopUp]: WALLET_OR_CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
  [ViewTypeEnum.OneOffInvoice]: CUSTOMER_DEFAULT_INHERIT_LABEL_KEYS,
}
