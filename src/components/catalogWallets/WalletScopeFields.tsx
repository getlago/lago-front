import { useStore } from '@tanstack/react-form'

import {
  ContractScopeOptions,
  PRODUCT_SCOPE_TYPE,
} from '~/components/contracts/drawers/contractAlert/alertScope'
import { Button } from '~/components/designSystem/Button'
import { getDisplayName } from '~/components/invoices/productCatalog/formatInvoiceProductFees'
import { buildProductsComboboxData } from '~/components/products/buildProductsComboboxData'
import { EMPTY_SCOPE_ENTRY, ScopeEntryFormValues } from '~/components/scope/scopeEntry'
import { ScopeRow, ScopeTypeOption } from '~/components/scope/ScopeRow'
import { WalletScopeFeeTypeEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withFieldGroup } from '~/hooks/forms/useAppform'

import { FEE_TYPE_SCOPE_TYPE } from './walletScope'

export const WALLET_SCOPE_LIST_TEST_ID = 'wallet-scope-list'
export const WALLET_SCOPE_ADD_TEST_ID = 'wallet-scope-add'
export const WALLET_SCOPE_CLEAR_ALL_TEST_ID = 'wallet-scope-clear-all'

const FEE_TYPE_LABEL_KEYS: Record<WalletScopeFeeTypeEnum, string> = {
  [WalletScopeFeeTypeEnum.Fixed]: 'text_1783980718113ritmy7z94je',
  [WalletScopeFeeTypeEnum.Metered]: 'text_6310755befed49627644222b',
}

type WalletScopeFieldsProps = {
  options: ContractScopeOptions
  disabled: boolean
  getRowErrorMessage?: (index: number) => string | undefined
}

const walletScopeFieldsDefaultProps: WalletScopeFieldsProps = {
  options: { products: [], filtersByProduct: {} },
  disabled: false,
}

const walletScopeDefaultValues: { scope: ScopeEntryFormValues[] } = { scope: [] }

export const WalletScopeFields = withFieldGroup({
  defaultValues: walletScopeDefaultValues,
  props: walletScopeFieldsDefaultProps,
  render: function WalletScopeFieldsRender({ group, options, disabled, getRowErrorMessage }) {
    const { translate } = useInternationalization()
    const scope = useStore(group.store, (state) => state.values.scope)

    const feeTypeRowIndex = scope.findIndex((entry) => entry.type === FEE_TYPE_SCOPE_TYPE)

    const getTypeOptions = (index: number): ScopeTypeOption[] => [
      {
        value: FEE_TYPE_SCOPE_TYPE,
        label: translate('text_1797867430165v4dhqj40k1b'),
        disabled: feeTypeRowIndex !== -1 && feeTypeRowIndex !== index,
      },
      {
        value: PRODUCT_SCOPE_TYPE,
        label: translate('text_1783020794400si0ioidu0m5'),
        labelNode: translate('text_17979479508058fnvqu8w5vs'),
      },
    ]
    const feeType = {
      scopeType: FEE_TYPE_SCOPE_TYPE,
      options: Object.values(WalletScopeFeeTypeEnum).map((value) => ({
        value,
        label: translate(FEE_TYPE_LABEL_KEYS[value]),
      })),
    }
    const products = buildProductsComboboxData(options.products, translate, { valueKey: 'code' })

    const getFilters = (
      productCode: string,
    ): Array<{ value: string; label: string; description: string }> =>
      (options.filtersByProduct[productCode] ?? []).map((filter) => ({
        value: filter.code,
        label: getDisplayName(filter),
        description: filter.code,
      }))

    const addRow = (): void => group.setFieldValue('scope', [...scope, { ...EMPTY_SCOPE_ENTRY }])

    const removeRow = (index: number): void =>
      group.setFieldValue(
        'scope',
        scope.filter((_, rowIndex) => rowIndex !== index),
      )

    const addButton = disabled ? null : (
      <Button
        fitContent
        startIcon="plus"
        variant="inline"
        data-test={WALLET_SCOPE_ADD_TEST_ID}
        onClick={addRow}
      >
        {translate('text_1795778599615shnkj1tzofb')}
      </Button>
    )

    if (!scope.length) return addButton

    return (
      <div className="flex flex-col gap-4">
        <div
          className="flex flex-col gap-3 rounded-xl border border-grey-300 p-3"
          data-test={WALLET_SCOPE_LIST_TEST_ID}
        >
          {scope.map((_, index) => (
            <ScopeRow
              key={index}
              form={group}
              fields={`scope[${index}]`}
              label={translate(
                index === 0 ? 'text_17957785996155n8vwyzbs2k' : 'text_17978674301664rfn1yo9rkd',
              )}
              typeOptions={getTypeOptions(index)}
              feeType={feeType}
              products={products}
              getFilters={getFilters}
              disabled={disabled}
              errorMessage={getRowErrorMessage?.(index)}
              onRemove={() => removeRow(index)}
            />
          ))}
        </div>
        {!disabled && (
          <div className="flex items-center justify-between">
            {addButton}
            <Button
              fitContent
              variant="inline"
              data-test={WALLET_SCOPE_CLEAR_ALL_TEST_ID}
              onClick={() => group.setFieldValue('scope', [])}
            >
              {translate('text_66ab42d4ece7e6b7078993a9')}
            </Button>
          </div>
        )}
      </div>
    )
  },
})
