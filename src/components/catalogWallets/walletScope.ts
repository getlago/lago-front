import { z } from 'zod'

import {
  ContractScopeOptions,
  deriveContractScopeOptions,
  PRODUCT_SCOPE_TYPE,
} from '~/components/contracts/drawers/contractAlert/alertScope'
import { getDisplayName } from '~/components/invoices/productCatalog/formatInvoiceProductFees'
import { getProductScopeChipLabels } from '~/components/scope/scopeChipLabels'
import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import {
  ProductTypeEnum,
  WalletScope,
  WalletScopeFeeTypeEnum,
  WalletScopeInput,
  WalletScopeTypeEnum,
} from '~/generated/graphql'
import { TranslateFunc } from '~/hooks/core/useInternationalization'

export const FEE_TYPE_SCOPE_TYPE = 'fee_type'

const MANDATORY_ERROR = 'text_624ea7c29103fd010732ab7d'

const FEE_TYPE_CHIP_KEYS: Record<WalletScopeFeeTypeEnum, string> = {
  [WalletScopeFeeTypeEnum.Fixed]: 'text_17978674301661lfnd56017x',
  [WalletScopeFeeTypeEnum.Metered]: 'text_1797867430166lqus2l3st5b',
}

type WalletScopeEntry = Pick<
  WalletScope,
  'feeTypes' | 'productCode' | 'productFilterCodes' | 'withProductFilters'
>

const isWalletScopeFeeType = (value: string): value is WalletScopeFeeTypeEnum =>
  Object.values(WalletScopeFeeTypeEnum).some((feeType) => feeType === value)

export const deriveWalletScopeOptions = (
  appliedRateCards: Parameters<typeof deriveContractScopeOptions>[0],
): ContractScopeOptions =>
  deriveContractScopeOptions(appliedRateCards, undefined, Object.values(ProductTypeEnum))

const mapEntryFromApi = ({
  feeTypes,
  productCode,
  productFilterCodes,
  withProductFilters,
}: WalletScopeEntry): ScopeEntryFormValues => {
  if (feeTypes?.length) return { ...EMPTY_SCOPE_ENTRY, type: FEE_TYPE_SCOPE_TYPE, feeTypes }

  if (productFilterCodes?.length) {
    return {
      ...EMPTY_SCOPE_ENTRY,
      type: PRODUCT_SCOPE_TYPE,
      productCode: productCode ?? '',
      productFilterCodes,
    }
  }

  return {
    ...EMPTY_SCOPE_ENTRY,
    type: PRODUCT_SCOPE_TYPE,
    productCode: productCode ?? '',
    withProductFilters: !!withProductFilters,
  }
}

export const mapWalletScopeFromApi = (scope: WalletScopeEntry[]): ScopeEntryFormValues[] =>
  scope.map(mapEntryFromApi)

const mapEntryToApi = (entry: ScopeEntryFormValues): WalletScopeInput => {
  const type = WalletScopeTypeEnum.Contract

  if (entry.type === FEE_TYPE_SCOPE_TYPE) {
    return { type, feeTypes: entry.feeTypes.filter(isWalletScopeFeeType) }
  }

  if (entry.productFilterCodes.length) {
    return { type, productCode: entry.productCode, productFilterCodes: entry.productFilterCodes }
  }

  return { type, productCode: entry.productCode, withProductFilters: entry.withProductFilters }
}

export const mapWalletScopeToApi = (entries: ScopeEntryFormValues[]): WalletScopeInput[] =>
  entries.map(mapEntryToApi)

const getEntryErrorField = (entry: ScopeEntryFormValues): keyof ScopeEntryFormValues | null => {
  if (!entry.type) return 'type'

  if (entry.type === FEE_TYPE_SCOPE_TYPE) return entry.feeTypes.length ? null : 'feeTypes'

  if (!entry.productCode) return 'productCode'
  if (entry.isFilterAdded && !entry.productFilterCodes.length) return 'productFilterCodes'

  return null
}

export const walletScopeSchema = z
  .array(
    z.object({
      type: z.string().optional(),
      productCode: z.string().optional(),
      productFilterCodes: z.array(z.string()),
      feeTypes: z.array(z.string()),
      withProductFilters: z.boolean(),
      isFilterAdded: z.boolean().optional(),
    }),
  )
  .superRefine((entries, ctx) => {
    entries.forEach((entry, index) => {
      const field = getEntryErrorField(entry)

      if (field) ctx.addIssue({ code: 'custom', path: [index, field], message: MANDATORY_ERROR })
    })
  })

export const getWalletScopeChipLabels = (
  scope: WalletScopeEntry[],
  { products, filtersByProduct }: ContractScopeOptions,
  translate: TranslateFunc,
): string[] =>
  scope.flatMap(({ feeTypes, productCode, productFilterCodes, withProductFilters }) => {
    if (feeTypes?.length) return feeTypes.map((feeType) => translate(FEE_TYPE_CHIP_KEYS[feeType]))

    const code = productCode ?? ''
    const product = products.find((candidate) => candidate.code === code)
    const filters = filtersByProduct[code] ?? []

    return getProductScopeChipLabels(
      {
        productName: product ? getDisplayName(product) : code,
        filterNames: (productFilterCodes ?? []).map((filterCode) => {
          const filter = filters.find((candidate) => candidate.code === filterCode)

          return filter ? getDisplayName(filter) : filterCode
        }),
        withProductFilters: !!withProductFilters,
      },
      translate,
    )
  })
