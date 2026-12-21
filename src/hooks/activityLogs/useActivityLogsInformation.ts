import { intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { ActivityTypeEnum, CurrencyEnum, ResourceTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'

import { isEmailActivity } from './typeguards'

// This function is used to check if all activity types are handled
const exhaustiveCheck = (value: never): never => {
  try {
    throw new Error(`Unhandled activity type: ${value}`)
  } catch {
    // Do nothing to avoid breaking on runtime
  }

  return value
}

const activityTypeTranslations: Record<ActivityTypeEnum, string> = {
  [ActivityTypeEnum.ContractCreated]: 'text_1791921842761by5ureagbe9',
  [ActivityTypeEnum.ContractUpdated]: 'text_1791921974802th7lzdwh96w',
  [ActivityTypeEnum.ContractPublished]: 'text_1795463201390brdh9tn75s0',
  [ActivityTypeEnum.ContractStarted]: 'text_1791921974802xc0m2b09axm',
  [ActivityTypeEnum.ContractTerminated]: 'text_1791921974802gn196zpm2rp',
  [ActivityTypeEnum.ContractCanceled]: 'text_1791921974802vliv1zlrf36',
  [ActivityTypeEnum.ContractEntitlementCreated]: 'text_1795681244641o5k04d8p5bn',
  [ActivityTypeEnum.ContractEntitlementDeleted]: 'text_1795681244641oqqrptwqj9s',
  [ActivityTypeEnum.ContractEntitlementUpdated]: 'text_17956812446425r8x6i3ttiq',
  [ActivityTypeEnum.ContractRateCardCreated]: 'text_17919219748028qs8slf9r4r',
  [ActivityTypeEnum.ContractRateCardDeleted]: 'text_1791921974802buml62fqqaz',
  [ActivityTypeEnum.ContractRateCardUpdated]: 'text_1791921974802geeg4bwwkvk',
  [ActivityTypeEnum.ContractWalletCreated]: 'text_1795454086814mzvn73ebgux',
  [ActivityTypeEnum.ContractWalletDeleted]: 'text_1795454086814j2ad501cmlx',
  [ActivityTypeEnum.ContractWalletUpdated]: 'text_1795454086814egs32zmws65',
  [ActivityTypeEnum.ContractWalletCreditAllocationCreated]: 'text_1797366120131kwad0pwk5t0',
  [ActivityTypeEnum.ContractWalletCreditAllocationDeleted]: 'text_1797366120132ykvclhp92cy',
  [ActivityTypeEnum.ContractWalletCreditAllocationUpdated]: 'text_1797366120132jzbshd3wngz',
  [ActivityTypeEnum.PlanEntitlementCreated]: 'text_1795681244642hq1kpnc87as',
  [ActivityTypeEnum.PlanEntitlementDeleted]: 'text_1795681244642pqdx58sovxo',
  [ActivityTypeEnum.PlanEntitlementUpdated]: 'text_1795681244642rjqw91vilsx',
  [ActivityTypeEnum.PlanRateCardCreated]: 'text_1791921974802ltk52urixbp',
  [ActivityTypeEnum.PlanRateCardDeleted]: 'text_17919219748027k069qsq455',
  [ActivityTypeEnum.PlanRateCardUpdated]: 'text_1791921974802pda62e0zdtv',
  [ActivityTypeEnum.PlanRateCardCopiedToProduction]: 'text_179579307534542xjwmjsb0y',
  [ActivityTypeEnum.PlanWalletCreated]: 'text_1795093921133goym1lmktoq',
  [ActivityTypeEnum.PlanWalletDeleted]: 'text_1795093921133a8yyd8l1i37',
  [ActivityTypeEnum.PlanWalletUpdated]: 'text_1795093921133stwkpx4uv8x',
  [ActivityTypeEnum.PlanWalletCreditAllocationCreated]: 'text_1797366120132ypzcsc3sraa',
  [ActivityTypeEnum.PlanWalletCreditAllocationDeleted]: 'text_17973661201322zeu3fg5e9z',
  [ActivityTypeEnum.PlanWalletCreditAllocationUpdated]: 'text_17973661201324bh22acoh9u',
  [ActivityTypeEnum.RateCardRateCreated]: 'text_1791921974803r2tomq2nay3',
  [ActivityTypeEnum.RateCardRateDeleted]: 'text_1791921974803zghgbb7drn4',
  [ActivityTypeEnum.RateCardRateUpdated]: 'text_1791921974803lfnnssptes9',
  [ActivityTypeEnum.AppliedCouponCreated]: 'text_1747404806714mt6os3k8404',
  [ActivityTypeEnum.AppliedCouponDeleted]: 'text_1747404902717ou47ei2bfd3',
  [ActivityTypeEnum.BillableMetricCreated]: 'text_17474046566318icwya96cm4',
  [ActivityTypeEnum.BillableMetricDeleted]: 'text_17474046566319c9b81v2r5b',
  [ActivityTypeEnum.BillableMetricUpdated]: 'text_17474046566311zhsu2i0thx',
  [ActivityTypeEnum.BillableMetricCopiedToProduction]: 'text_1795793075337v018byteyw2',
  [ActivityTypeEnum.BillingEntitiesCreated]: 'text_1747404806714wz80iiebunk',
  [ActivityTypeEnum.BillingEntitiesDeleted]: 'text_1747404806714fiv08w2gvok',
  [ActivityTypeEnum.BillingEntitiesUpdated]: 'text_1747404806714s6gku7iz6n0',
  [ActivityTypeEnum.CouponCreated]: 'text_1747404806714yvdfvc0bveg',
  [ActivityTypeEnum.CouponDeleted]: 'text_1747404806714vk3273sh3d1',
  [ActivityTypeEnum.CouponUpdated]: 'text_1747404806714pksbcbh2a0l',
  [ActivityTypeEnum.CouponCopiedToProduction]: 'text_1795793075339qrkwpru7akp',
  [ActivityTypeEnum.CreditNoteCreated]: 'text_1747404806714iqx0zaabim9',
  [ActivityTypeEnum.CreditNoteGenerated]: 'text_1747404806714x3lucaeii8l',
  [ActivityTypeEnum.CreditNoteRefundFailure]: 'text_1747404806714jb0pjc1kh7r',
  [ActivityTypeEnum.CustomerCreated]: 'text_1747404656632oqee107ov8u',
  [ActivityTypeEnum.CustomerDeleted]: 'text_1747404656632qp9qrpp0k7g',
  [ActivityTypeEnum.CustomerUpdated]: 'text_1747404656632j5yxb9h6lsu',
  [ActivityTypeEnum.EmailSent]: 'text_17691652749726aa4es5s80q',
  [ActivityTypeEnum.FeatureCreated]: 'text_1754570508183f0dl9q0pqtx',
  [ActivityTypeEnum.FeatureDeleted]: 'text_1754570508183pw3m9k2lv68',
  [ActivityTypeEnum.FeatureUpdated]: 'text_1754570508183pw3m9k2lv69',
  [ActivityTypeEnum.FeatureCopiedToProduction]: 'text_17957930753404g3xlvt79fp',
  [ActivityTypeEnum.InvoiceCreated]: 'text_174740465663205ip0mama6w',
  [ActivityTypeEnum.InvoiceDeleted]: 'text_17842142209100wegryv1st3',
  [ActivityTypeEnum.InvoiceDrafted]: 'text_1747404656632jux35a9cxrt',
  [ActivityTypeEnum.InvoiceFailed]: 'text_1747404656632twxlowkc160',
  [ActivityTypeEnum.InvoiceGenerated]: 'text_174740465663232x0p7cp9d3',
  [ActivityTypeEnum.InvoiceRegenerated]: 'text_174740465663232x0p7cp9d3',
  [ActivityTypeEnum.InvoiceOneOffCreated]: 'text_174740465663240bop3g6rbp',
  [ActivityTypeEnum.InvoicePaidCreditAdded]: 'text_1747404656632eu9n87cmyi2',
  [ActivityTypeEnum.InvoicePaymentFailure]: 'text_1747404656632e428r46tabf',
  [ActivityTypeEnum.InvoicePaymentOverdue]: 'text_1747404656632mx2lodxufuz',
  [ActivityTypeEnum.InvoicePaymentStatusUpdated]: 'text_1747404656632gzd7vuk85kk',
  [ActivityTypeEnum.InvoiceReadyToFinalize]: 'text_1779108075497ugghnttia9w',
  [ActivityTypeEnum.InvoiceVoided]: 'text_174740465663220m8nkwjqjq',
  [ActivityTypeEnum.OrderCreated]: 'text_1786955447407vssusoglzlx',
  [ActivityTypeEnum.OrderExecuted]: 'text_1786955447407iaeqqhoqqlr',
  [ActivityTypeEnum.OrderFormCreated]: 'text_17869554474079t2uurp16yt',
  [ActivityTypeEnum.OrderFormExpired]: 'text_1786955447407mnrr7w7329i',
  [ActivityTypeEnum.OrderFormFileUploaded]: 'text_1786955447407im4rt988ssq',
  [ActivityTypeEnum.OrderFormSigned]: 'text_1786955447407my7879j5w85',
  [ActivityTypeEnum.OrderFormVoided]: 'text_1786955447407vg4w8tnjyzv',
  [ActivityTypeEnum.PaymentReceiptCreated]: 'text_1747404656632xnc93fx6cw8',
  [ActivityTypeEnum.PaymentReceiptGenerated]: 'text_1747404806714bdtx6o45wx8',
  [ActivityTypeEnum.PaymentRequestCreated]: 'text_1749561986883tqfllead7o3',
  [ActivityTypeEnum.PaymentRecorded]: 'text_1747404806714jl31k553sr3',
  [ActivityTypeEnum.PlanCreated]: 'text_17474046566311qv73xswmnm',
  [ActivityTypeEnum.PlanDeleted]: 'text_1747404656631vh02b35uq80',
  [ActivityTypeEnum.PlanUpdated]: 'text_1747404656631mkfxe18tzkx',
  [ActivityTypeEnum.PlanCopiedToProduction]: 'text_179579307534548e2gpyiemrg',
  [ActivityTypeEnum.ProductCategoryCreated]: 'text_1786365890845g3bnsrpvkkn',
  [ActivityTypeEnum.ProductCategoryDeleted]: 'text_1786365890845nletp3u06fp',
  [ActivityTypeEnum.ProductCategoryUpdated]: 'text_17863658908458ygd1210nj1',
  [ActivityTypeEnum.ProductCategoryCopiedToProduction]: 'text_1795793075341zvlricdmzwp',
  [ActivityTypeEnum.ProductCreated]: 'text_17863658908457bi7j06nkm1',
  [ActivityTypeEnum.ProductDeleted]: 'text_1786365890845upo9l4n9ec8',
  [ActivityTypeEnum.ProductUpdated]: 'text_17863658908452gqonndfq1c',
  [ActivityTypeEnum.ProductCopiedToProduction]: 'text_1795793075342fmsv59d8i7n',
  [ActivityTypeEnum.ProductFilterCreated]: 'text_1786365890845d2vq3ufddsd',
  [ActivityTypeEnum.ProductFilterDeleted]: 'text_1786365890845pml4uzbtp7c',
  [ActivityTypeEnum.ProductFilterUpdated]: 'text_1786365890845pt4roxdajsk',
  [ActivityTypeEnum.QuoteApproved]: 'text_1786955447407x1mw2cxfk3k',
  [ActivityTypeEnum.QuoteCreated]: 'text_1786955447407cvhaqre7dxd',
  [ActivityTypeEnum.QuoteUpdated]: 'text_1786955447407vbz8j99t6lh',
  [ActivityTypeEnum.QuoteVersionCreated]: 'text_17869554474075bgy7thx2lb',
  [ActivityTypeEnum.QuoteVoided]: 'text_178695544740796c9l3cd8v9',
  [ActivityTypeEnum.RateCardCreated]: 'text_1786367738116xtz2r6c9eoz',
  [ActivityTypeEnum.RateCardDeleted]: 'text_1786367738117541mevhwa63',
  [ActivityTypeEnum.RateCardUpdated]: 'text_1786367738117gbjclk29or1',
  [ActivityTypeEnum.RateCardCopiedToProduction]: 'text_17957930753430kgtot0j0d2',
  [ActivityTypeEnum.SubscriptionCanceled]: 'text_1777471747994p4c7cm9pri6',
  [ActivityTypeEnum.SubscriptionIncomplete]: 'text_17774717479940xot2f14xbr',
  [ActivityTypeEnum.SubscriptionStarted]: 'text_1747404806714xgkold0s07a',
  [ActivityTypeEnum.SubscriptionTerminated]: 'text_1747404806714tszk62qvleq',
  [ActivityTypeEnum.SubscriptionUpdated]: 'text_1747404806714d01vx7xuhzc',
  [ActivityTypeEnum.WalletCreated]: 'text_1747404806714dnwyhj6r0l9',
  [ActivityTypeEnum.WalletTransactionCreated]: 'text_1747404806714tl9vk3y3mzw',
  [ActivityTypeEnum.WalletTransactionPaymentFailure]: 'text_1747404806714mghtx7cickp',
  [ActivityTypeEnum.WalletTransactionUpdated]: 'text_1747404806714etwdmgd36ni',
  [ActivityTypeEnum.WalletUpdated]: 'text_1747404806714x0expgzlcnt',
}

type ActivityLogDocumentTypename = 'ContractAppliedRateCard' | 'PlanAppliedRateCard'

const resourceTypeTranslations: Record<
  keyof typeof ResourceTypeEnum | ActivityLogDocumentTypename,
  string
> = {
  Contract: 'text_1791921974803dy39wywfdfl',
  ContractAppliedRateCard: 'text_1791921974803pyof8qcdfk5',
  ContractRateCard: 'text_1791921974803pyof8qcdfk5',
  ContractWallet: 'text_1796116810319xoxy435q3jd',
  ContractWalletCreditAllocation: 'text_1797366120132lbupp8qimsr',
  Feature: 'text_1796116810320pt8h8cfh6bq',
  PlanAppliedRateCard: 'text_1791921974803v4u3b2dekrv',
  PlanRateCard: 'text_1791921974803v4u3b2dekrv',
  PlanWallet: 'text_1796116810319m0z7gmi5gsb',
  PlanWalletCreditAllocation: 'text_17973661201327s4a1m6n83w',
  RateCardRate: 'text_17919219748033tsf7k2uaro',
  BillableMetric: 'text_64352657267c3d916f962757',
  BillingEntity: 'text_1743077296189ms0shds6g53',
  CatalogPlan: 'text_17961258421175ipp4v33wnj',
  Coupon: 'text_628b8c693e464200e00e4677',
  CreditNote: 'text_1748341883774iypsrgem3hr',
  Customer: 'text_65201c5a175a4b0238abf29a',
  Invoice: 'text_63fcc3218d35b9377840f5b3',
  Order: 'text_1786955447407xkrcha3k3x8',
  OrderForm: 'text_17869554474070hpjb5xm2ft',
  Plan: 'text_63d3a658c6d84a5843032145',
  Product: 'text_1786365890845gfq9jteut9u',
  ProductCategory: 'text_1786365890846dgl39wcqgik',
  ProductFilter: 'text_1786365890846v53b5wwzxjh',
  Quote: 'text_17869554474074s8lhp2f0vt',
  RateCard: 'text_1786367738117s1n9lpwf97k',
  PaymentRequest: 'text_17495622741665lrk6dp6czk',
  Subscription: 'text_1728472697691k6k2e9m5ibb',
  Wallet: 'text_62d175066d2dbf1d50bc9384',
  PaymentReceipt: 'text_1769180515750z7jxssqkdvu',
}

const isTranslatedResourceTypename = (
  typename: string,
): typename is keyof typeof resourceTypeTranslations =>
  Object.hasOwn(resourceTypeTranslations, typename)

const getResourceTypenameTranslationKey = (typename: string): string | undefined =>
  isTranslatedResourceTypename(typename) ? resourceTypeTranslations[typename] : undefined

export const getResourceTypeValueTranslationKey = (value: string): string | undefined => {
  const typename = Object.entries(ResourceTypeEnum).find(
    ([, resourceType]) => resourceType === value,
  )?.[0]

  return typename ? getResourceTypenameTranslationKey(typename) : undefined
}

export const useActivityLogsInformation = () => {
  const { translate } = useInternationalization()

  const getResourceType = (resourceType: string): string =>
    translate(getResourceTypenameTranslationKey(resourceType) || resourceType)

  const getActivityDescription = (
    activityType: ActivityTypeEnum | undefined,
    {
      activityObject,
      externalCustomerId,
      externalSubscriptionId,
    }: {
      activityObject: Record<string, unknown>
      externalCustomerId?: string
      externalSubscriptionId?: string
    },
  ): string => {
    let parameters = {}
    let amount = 0
    let currency: CurrencyEnum

    if (!activityType) return ''

    switch (activityType) {
      case ActivityTypeEnum.AppliedCouponCreated:
      case ActivityTypeEnum.AppliedCouponDeleted:
        parameters = {
          couponCode: activityObject.coupon_code,
          externalCustomerId: externalCustomerId,
        }
        break
      case ActivityTypeEnum.BillableMetricCreated:
      case ActivityTypeEnum.BillableMetricDeleted:
      case ActivityTypeEnum.BillableMetricUpdated:
      case ActivityTypeEnum.BillableMetricCopiedToProduction:
      case ActivityTypeEnum.PlanCreated:
      case ActivityTypeEnum.PlanDeleted:
      case ActivityTypeEnum.PlanUpdated:
      case ActivityTypeEnum.PlanCopiedToProduction:
        parameters = {
          code: activityObject.code,
        }
        break
      case ActivityTypeEnum.BillingEntitiesCreated:
      case ActivityTypeEnum.BillingEntitiesDeleted:
      case ActivityTypeEnum.BillingEntitiesUpdated:
        parameters = {
          entityName: activityObject.name,
        }
        break
      case ActivityTypeEnum.CouponCreated:
      case ActivityTypeEnum.CouponDeleted:
      case ActivityTypeEnum.CouponUpdated:
      case ActivityTypeEnum.CouponCopiedToProduction:
        parameters = {
          couponCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.ContractCreated:
      case ActivityTypeEnum.ContractUpdated:
      case ActivityTypeEnum.ContractPublished:
      case ActivityTypeEnum.ContractStarted:
      case ActivityTypeEnum.ContractTerminated:
      case ActivityTypeEnum.ContractCanceled:
      case ActivityTypeEnum.ContractEntitlementCreated:
      case ActivityTypeEnum.ContractEntitlementDeleted:
      case ActivityTypeEnum.ContractEntitlementUpdated:
      case ActivityTypeEnum.ContractRateCardCreated:
      case ActivityTypeEnum.ContractRateCardDeleted:
      case ActivityTypeEnum.ContractRateCardUpdated:
      case ActivityTypeEnum.ContractWalletCreated:
      case ActivityTypeEnum.ContractWalletDeleted:
      case ActivityTypeEnum.ContractWalletUpdated:
      case ActivityTypeEnum.ContractWalletCreditAllocationCreated:
      case ActivityTypeEnum.ContractWalletCreditAllocationDeleted:
      case ActivityTypeEnum.ContractWalletCreditAllocationUpdated:
      case ActivityTypeEnum.PlanEntitlementCreated:
      case ActivityTypeEnum.PlanEntitlementDeleted:
      case ActivityTypeEnum.PlanEntitlementUpdated:
      case ActivityTypeEnum.PlanRateCardCreated:
      case ActivityTypeEnum.PlanRateCardDeleted:
      case ActivityTypeEnum.PlanRateCardUpdated:
      case ActivityTypeEnum.PlanRateCardCopiedToProduction:
      case ActivityTypeEnum.PlanWalletCreated:
      case ActivityTypeEnum.PlanWalletDeleted:
      case ActivityTypeEnum.PlanWalletUpdated:
      case ActivityTypeEnum.PlanWalletCreditAllocationCreated:
      case ActivityTypeEnum.PlanWalletCreditAllocationDeleted:
      case ActivityTypeEnum.PlanWalletCreditAllocationUpdated:
      case ActivityTypeEnum.RateCardRateCreated:
      case ActivityTypeEnum.RateCardRateDeleted:
      case ActivityTypeEnum.RateCardRateUpdated:
        break
      case ActivityTypeEnum.CreditNoteCreated:
      case ActivityTypeEnum.CreditNoteGenerated:
      case ActivityTypeEnum.CreditNoteRefundFailure:
        currency = activityObject.currency as CurrencyEnum
        amount = Number(activityObject.total_amount_cents) || 0

        parameters = {
          creditNoteNumber: activityObject.number,
          totalAmount: intlFormatNumber(deserializeAmount(amount, currency), {
            style: 'currency',
            currency,
          }),
        }
        break
      case ActivityTypeEnum.CustomerCreated:
      case ActivityTypeEnum.CustomerDeleted:
      case ActivityTypeEnum.CustomerUpdated:
        parameters = {
          externalCustomerId: externalCustomerId,
        }
        break
      case ActivityTypeEnum.EmailSent:
        if (!isEmailActivity(activityObject)) {
          break
        }

        parameters = {
          resource: getResourceType(activityObject.document.type),
          resourceNumber: activityObject.document.number,
        }
        break
      case ActivityTypeEnum.InvoiceCreated:
      case ActivityTypeEnum.InvoiceDeleted:
      case ActivityTypeEnum.InvoiceDrafted:
      case ActivityTypeEnum.InvoiceFailed:
      case ActivityTypeEnum.InvoiceGenerated:
      case ActivityTypeEnum.InvoiceRegenerated:
      case ActivityTypeEnum.InvoiceOneOffCreated:
      case ActivityTypeEnum.InvoicePaidCreditAdded:
      case ActivityTypeEnum.InvoicePaymentFailure:
      case ActivityTypeEnum.InvoicePaymentOverdue:
      case ActivityTypeEnum.InvoicePaymentStatusUpdated:
      case ActivityTypeEnum.InvoiceReadyToFinalize:
      case ActivityTypeEnum.InvoiceVoided:
        currency = activityObject.currency as CurrencyEnum
        amount = Number(activityObject.total_amount_cents) || 0

        parameters = {
          invoiceNumber: activityObject.number,
          totalAmount: intlFormatNumber(deserializeAmount(amount, currency), {
            style: 'currency',
            currency,
          }),
        }
        break
      case ActivityTypeEnum.FeatureCreated:
      case ActivityTypeEnum.FeatureDeleted:
      case ActivityTypeEnum.FeatureUpdated:
      case ActivityTypeEnum.FeatureCopiedToProduction:
        parameters = {
          featureCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.OrderCreated:
      case ActivityTypeEnum.OrderExecuted:
        parameters = {
          orderNumber: activityObject.number,
        }
        break
      case ActivityTypeEnum.OrderFormCreated:
      case ActivityTypeEnum.OrderFormExpired:
      case ActivityTypeEnum.OrderFormFileUploaded:
      case ActivityTypeEnum.OrderFormSigned:
      case ActivityTypeEnum.OrderFormVoided:
        parameters = {
          orderFormNumber: activityObject.number,
        }
        break
      case ActivityTypeEnum.PaymentReceiptCreated:
      case ActivityTypeEnum.PaymentReceiptGenerated:
        parameters = {
          receiptNumber: activityObject.number,
        }
        break
      case ActivityTypeEnum.ProductCategoryCreated:
      case ActivityTypeEnum.ProductCategoryDeleted:
      case ActivityTypeEnum.ProductCategoryUpdated:
      case ActivityTypeEnum.ProductCategoryCopiedToProduction:
        parameters = {
          productCategoryCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.ProductCreated:
      case ActivityTypeEnum.ProductDeleted:
      case ActivityTypeEnum.ProductUpdated:
      case ActivityTypeEnum.ProductCopiedToProduction:
        parameters = {
          productCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.ProductFilterCreated:
      case ActivityTypeEnum.ProductFilterDeleted:
      case ActivityTypeEnum.ProductFilterUpdated:
        parameters = {
          productFilterCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.QuoteCreated:
        parameters = {
          quoteNumber: activityObject.number,
        }
        break
      // The logged object is a QuoteVersion for the version-scoped events, and either a Quote or a
      // QuoteVersion for quote.updated, so `number` is only reliable on quote.created.
      case ActivityTypeEnum.QuoteApproved:
      case ActivityTypeEnum.QuoteVersionCreated:
      case ActivityTypeEnum.QuoteVoided:
        parameters = {
          version: activityObject.version,
        }
        break
      case ActivityTypeEnum.QuoteUpdated:
        break
      case ActivityTypeEnum.RateCardCreated:
      case ActivityTypeEnum.RateCardDeleted:
      case ActivityTypeEnum.RateCardUpdated:
      case ActivityTypeEnum.RateCardCopiedToProduction:
        parameters = {
          rateCardCode: activityObject.code,
        }
        break
      case ActivityTypeEnum.PaymentRequestCreated:
      case ActivityTypeEnum.PaymentRecorded:
        currency = activityObject.currency as CurrencyEnum
        amount = Number(activityObject.amount_cents) || 0

        parameters = {
          amount: intlFormatNumber(deserializeAmount(amount, currency), {
            style: 'currency',
            currency,
          }),
        }

        break
      case ActivityTypeEnum.SubscriptionCanceled:
      case ActivityTypeEnum.SubscriptionIncomplete:
      case ActivityTypeEnum.SubscriptionStarted:
      case ActivityTypeEnum.SubscriptionTerminated:
      case ActivityTypeEnum.SubscriptionUpdated:
        parameters = {
          externalSubscriptionId: externalSubscriptionId,
        }
        break
      case ActivityTypeEnum.WalletCreated:
      case ActivityTypeEnum.WalletUpdated:
        parameters = {
          walletId: activityObject.lago_id,
        }
        break
      case ActivityTypeEnum.WalletTransactionCreated:
      case ActivityTypeEnum.WalletTransactionPaymentFailure:
      case ActivityTypeEnum.WalletTransactionUpdated:
        parameters = {
          walletId: activityObject.lago_wallet_id,
          transactionId: activityObject.lago_id,
        }
        break
      default:
        exhaustiveCheck(activityType)
    }

    const description = activityTypeTranslations[activityType]

    return translate(description, parameters)
  }

  return {
    getResourceType,
    getActivityDescription,
  }
}
