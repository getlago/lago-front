import InputAdornment from '@mui/material/InputAdornment'
import { useStore } from '@tanstack/react-form'

import { formatIntervalDuration } from '~/components/appliedRateCards/ratePhaseDisplay'
import { PRIORITY_RANGE_ERROR } from '~/components/catalogWallets/drawer/validationSchema'
import { getAllocationTypeTranslationKey } from '~/components/catalogWallets/transactions/translations'
import { deriveWalletScopeOptions } from '~/components/catalogWallets/walletScope'
import { Alert } from '~/components/designSystem/Alert'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Typography } from '~/components/designSystem/Typography'
import { ToggleableFieldAddButton, ToggleableFieldRow } from '~/components/form/ToggleableFieldRow'
import { getDisplayName } from '~/components/invoices/productCatalog/formatInvoiceProductFees'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import { buildProductsComboboxData } from '~/components/products/buildProductsComboboxData'
import {
  WALLET_PRIORITY_MAX,
  WALLET_PRIORITY_MIN,
} from '~/components/wallets/tanstackForm/walletFormSchema'
import {
  MUI_INPUT_BASE_ROOT_CLASSNAME,
  SEARCH_FILTER_FOR_CREDIT_ALLOCATION_CLASSNAME,
} from '~/core/constants/form'
import { isZodErrors } from '~/core/form/isZodErrors'
import { getCurrencySymbol, intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { scrollToAndClickElement } from '~/core/utils/domUtils'
import {
  CurrencyEnum,
  PlanRateCardForCreditAllocationDrawerFragment,
  WalletCreditAllocationTriggerEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { CREDIT_ALLOCATION_FORM_DEFAULTS } from './validationSchema'

import { findSourceRateCard, getGrantInterval } from '../sourceRateCard'

export const CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID = 'credit-allocation-drawer-code'
export const CREDIT_ALLOCATION_DRAWER_PRIORITY_TEST_ID = 'credit-allocation-drawer-priority'
export const CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID = 'credit-allocation-drawer-trigger'
export const CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID =
  'credit-allocation-drawer-billing-cycles'
export const CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID = 'credit-allocation-drawer-product'
export const CREDIT_ALLOCATION_DRAWER_PRODUCT_SKELETON_TEST_ID =
  'credit-allocation-drawer-product-skeleton'
export const CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID = 'credit-allocation-drawer-filter'
export const CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID = 'credit-allocation-drawer-add-filter'
export const CREDIT_ALLOCATION_DRAWER_REMOVE_FILTER_TEST_ID =
  'credit-allocation-drawer-remove-filter'
export const CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID = 'credit-allocation-drawer-threshold'
export const CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID =
  'credit-allocation-drawer-purchase-amount'
export const CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID =
  'credit-allocation-drawer-credit-amount'
export const CREDIT_ALLOCATION_DRAWER_INVOICING_TEST_ID = 'credit-allocation-drawer-invoicing'
export const CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID = 'credit-allocation-drawer-callout'

const { BillingCycle, OngoingBalance } = WalletCreditAllocationTriggerEnum

const getFirstErrorKey = (errors: unknown): string | undefined =>
  isZodErrors(errors) ? errors[0]?.message : undefined

type CreditAllocationDrawerContentProps = {
  isEdition: boolean
  currency: CurrencyEnum
  isCodeLocked: boolean
  isDataReady: boolean
  hasOngoingBalanceAllocation: boolean
  appliedRateCards: Omit<PlanRateCardForCreditAllocationDrawerFragment, '__typename'>[]
}

const creditAllocationDrawerContentDefaultProps: CreditAllocationDrawerContentProps = {
  isEdition: false,
  currency: CurrencyEnum.Usd,
  isCodeLocked: false,
  isDataReady: false,
  hasOngoingBalanceAllocation: false,
  appliedRateCards: [],
}

export const CreditAllocationDrawerContent = withForm({
  defaultValues: CREDIT_ALLOCATION_FORM_DEFAULTS,
  props: creditAllocationDrawerContentDefaultProps,
  render: function CreditAllocationDrawerContentRender({
    form,
    isEdition,
    currency,
    isCodeLocked,
    isDataReady,
    hasOngoingBalanceAllocation,
    appliedRateCards,
  }) {
    const { translate } = useInternationalization()

    const trigger = useStore(form.store, (state) => state.values.trigger)
    const productCode = useStore(form.store, (state) => state.values.productCode)
    const productFilterCode = useStore(form.store, (state) => state.values.productFilterCode)
    const isFilterAdded = useStore(form.store, (state) => state.values.isFilterAdded)
    const thresholdCredits = useStore(form.store, (state) => state.values.thresholdCredits)
    const purchaseAmount = useStore(form.store, (state) => state.values.purchaseAmount)
    const creditAmount = useStore(form.store, (state) => state.values.creditAmount)

    const isBillingCycle = trigger === BillingCycle
    const { products, filtersByProduct } = deriveWalletScopeOptions(appliedRateCards)

    const currencyAdornment = {
      startAdornment: (
        <InputAdornment position="start">{getCurrencySymbol(currency)}</InputAdornment>
      ),
    }

    const formatAmount = (amount: string | number | undefined): string =>
      intlFormatNumber(Number(amount) || 0, { currency })

    const triggerOptions = [
      {
        value: BillingCycle,
        label: translate(getAllocationTypeTranslationKey(BillingCycle)),
        sublabel: translate('text_1798547015982901r0fs4oi2'),
      },
      {
        value: OngoingBalance,
        label: translate(getAllocationTypeTranslationKey(OngoingBalance)),
        sublabel: translate('text_1798547015982v078jg9y1b3'),
        disabled: !isDataReady || hasOngoingBalanceAllocation,
      },
    ]

    const clearOtherTriggerFields = ({
      value,
    }: {
      value: WalletCreditAllocationTriggerEnum
    }): void => {
      if (value === BillingCycle) {
        form.setFieldValue('thresholdCredits', '')
        form.setFieldValue('purchaseAmount', '')
        form.setFieldValue('invoiceRequiresSuccessfulPayment', false)
        return
      }

      form.setFieldValue('billingCycles', '')
      form.setFieldValue('productCode', '')
      form.setFieldValue('productFilterCode', '')
      form.setFieldValue('isFilterAdded', false)
    }

    const addFilter = (): void => {
      form.setFieldValue('isFilterAdded', true)
      scrollToAndClickElement({
        selector: `.${SEARCH_FILTER_FOR_CREDIT_ALLOCATION_CLASSNAME} .${MUI_INPUT_BASE_ROOT_CLASSNAME}`,
      })
    }

    const removeFilter = (): void => {
      form.setFieldValue('productFilterCode', '')
      form.setFieldValue('isFilterAdded', false)
    }

    const renderFilterField = (): JSX.Element => (
      <form.AppField name="productFilterCode">
        {(field) => (
          <field.ComboBoxField
            dataTest={CREDIT_ALLOCATION_DRAWER_FILTER_TEST_ID}
            className={SEARCH_FILTER_FOR_CREDIT_ALLOCATION_CLASSNAME}
            containerClassName="flex-1"
            disabled={isEdition}
            label={translate('text_1783104239825gamldgumtq0')}
            placeholder={translate('text_1784927788140s9l160t42mm')}
            emptyText={productCode ? undefined : translate('text_179577859961560fs3k5zbv8')}
            data={(filtersByProduct[productCode ?? ''] ?? []).map((filter) => ({
              value: filter.code,
              label: getDisplayName(filter),
              description: filter.code,
            }))}
          />
        )}
      </form.AppField>
    )

    const renderFilter = (): JSX.Element | null => {
      if (isEdition) return isFilterAdded ? renderFilterField() : null

      if (!isFilterAdded) {
        return (
          <ToggleableFieldAddButton
            onClick={addFilter}
            label={translate('text_1783104239825gamldgumtq0')}
            dataTest={CREDIT_ALLOCATION_DRAWER_ADD_FILTER_TEST_ID}
          />
        )
      }

      return (
        <ToggleableFieldRow
          rowClassName="flex items-start gap-3"
          onRemove={removeFilter}
          removeDataTest={CREDIT_ALLOCATION_DRAWER_REMOVE_FILTER_TEST_ID}
        >
          {renderFilterField()}
        </ToggleableFieldRow>
      )
    }

    const renderProduct = (): JSX.Element => {
      if (!isDataReady) {
        return (
          <div
            className="flex flex-col gap-3"
            data-test={CREDIT_ALLOCATION_DRAWER_PRODUCT_SKELETON_TEST_ID}
          >
            <Skeleton variant="text" className="w-60" />
            <Skeleton variant="text" className="w-full" />
          </div>
        )
      }

      return (
        <>
          <form.AppField
            name="productCode"
            listeners={{ onChange: () => form.setFieldValue('productFilterCode', '') }}
          >
            {(field) => (
              <field.ComboBoxField
                dataTest={CREDIT_ALLOCATION_DRAWER_PRODUCT_TEST_ID}
                disabled={isEdition}
                label={translate('text_1783020794400si0ioidu0m5')}
                placeholder={translate('text_1784579021080kajutbc14la')}
                {...buildProductsComboboxData(products, translate, { valueKey: 'code' })}
              />
            )}
          </form.AppField>
          {renderFilter()}
        </>
      )
    }

    const renderBillingCycleFields = (): JSX.Element => (
      <>
        <form.AppField name="billingCycles">
          {(field) => (
            <field.TextInputField
              data-test={CREDIT_ALLOCATION_DRAWER_BILLING_CYCLES_TEST_ID}
              label={translate(getAllocationTypeTranslationKey(BillingCycle))}
              placeholder="1"
              beforeChangeFormatter={['int', 'positiveNumber']}
              helperText={translate('text_1798547015982avnpo8ti4os')}
              InputProps={{
                endAdornment: (
                  <InputAdornment position="end">
                    {translate('text_1798547015982fof16egrw07')}
                  </InputAdornment>
                ),
              }}
            />
          )}
        </form.AppField>
        {renderProduct()}
      </>
    )

    const getCalloutText = (): string | undefined => {
      if (!isBillingCycle) {
        return translate('text_1798547015982lmj177lm4ry', {
          threshold: formatAmount(thresholdCredits),
          purchase_amount: formatAmount(purchaseAmount),
          credit_amount: formatAmount(creditAmount),
        })
      }

      const sourceRateCard = findSourceRateCard(appliedRateCards, {
        productCode,
        productFilterCode,
      })
      const interval = sourceRateCard && getGrantInterval(sourceRateCard)

      if (!interval) return undefined

      return translate('text_1798547015982yukcb4a6ezw', {
        credit_amount: formatAmount(creditAmount),
        interval: formatIntervalDuration(interval.count, interval.unit, translate),
        name: getDisplayName(sourceRateCard.rateCard.productFilter ?? sourceRateCard.product),
      })
    }

    const calloutText = getCalloutText()

    const creditAmountField = (
      <form.AppField name="creditAmount">
        {(field) => (
          <field.AmountInputField
            data-test={CREDIT_ALLOCATION_DRAWER_CREDIT_AMOUNT_TEST_ID}
            currency={currency}
            beforeChangeFormatter={['positiveNumber']}
            label={translate('text_636bedf292786b19d3398ee0')}
            InputProps={currencyAdornment}
          />
        )}
      </form.AppField>
    )

    const renderOngoingBalanceAmounts = (): JSX.Element => (
      <>
        <form.AppField name="thresholdCredits">
          {(field) => (
            <field.AmountInputField
              data-test={CREDIT_ALLOCATION_DRAWER_THRESHOLD_TEST_ID}
              currency={currency}
              beforeChangeFormatter={['positiveNumber']}
              label={translate('text_6560809c38fb9de88d8a5315')}
              InputProps={currencyAdornment}
            />
          )}
        </form.AppField>

        <div className="flex flex-col gap-1">
          <div className="grid grid-cols-2 gap-6">
            <form.AppField name="purchaseAmount">
              {(field) => (
                <field.AmountInputField
                  data-test={CREDIT_ALLOCATION_DRAWER_PURCHASE_AMOUNT_TEST_ID}
                  currency={currency}
                  beforeChangeFormatter={['positiveNumber']}
                  label={translate('text_1798451693523wm888mv1819')}
                  InputProps={currencyAdornment}
                />
              )}
            </form.AppField>
            {creditAmountField}
          </div>
          <Typography variant="caption" color="grey600">
            {translate('text_1798451693523poype96qsh0', {
              purchase_amount: formatAmount(purchaseAmount),
              credit_amount: formatAmount(creditAmount),
            })}
          </Typography>
        </div>

        {Number(purchaseAmount) > 0 && (
          <form.AppField name="invoiceRequiresSuccessfulPayment">
            {(field) => (
              <field.SwitchField
                dataTest={CREDIT_ALLOCATION_DRAWER_INVOICING_TEST_ID}
                label={translate('text_66a8aed1c3e07b277ec3990d')}
                subLabel={translate('text_66a8aed1c3e07b277ec3990f')}
              />
            )}
          </form.AppField>
        )}
      </>
    )

    return (
      <>
        <CenteredPage.PageTitle
          title={translate(
            isEdition ? 'text_1798547015980uhlp0xio2rr' : 'text_17985470159803rlrl8zg87f',
          )}
          description={translate('text_1798547015980epypk1l3ylh')}
        />

        <CenteredPage.SubsectionWrapper>
          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_1798547015981nlfu6q4hgmo')}
              description={translate('text_1798547015981qk9l8gjni6x')}
            />

            <form.AppField name="code">
              {(field) => (
                <field.TextInputField
                  data-test={CREDIT_ALLOCATION_DRAWER_CODE_TEST_ID}
                  label={translate('text_629728388c4d2300e2d380b7')}
                  placeholder={translate('text_629728388c4d2300e2d380d9')}
                  beforeChangeFormatter="code"
                  disabled={isCodeLocked}
                />
              )}
            </form.AppField>

            <form.AppField name="priority">
              {(field) => (
                <field.TextInputField
                  data-test={CREDIT_ALLOCATION_DRAWER_PRIORITY_TEST_ID}
                  label={translate('text_1755695821678c8hkgkxkh73')}
                  placeholder={String(WALLET_PRIORITY_MAX)}
                  beforeChangeFormatter={['int', 'positiveNumber']}
                  errorOverride={
                    getFirstErrorKey(field.state.meta.errors) === PRIORITY_RANGE_ERROR
                      ? translate(PRIORITY_RANGE_ERROR, {
                          min: WALLET_PRIORITY_MIN,
                          max: WALLET_PRIORITY_MAX,
                        })
                      : undefined
                  }
                />
              )}
            </form.AppField>
          </CenteredPage.PageSection>

          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_179854701598177by5kyhu5a')}
              description={translate('text_17985470159819m0tnh2iqbx')}
            />

            <form.AppField name="trigger" listeners={{ onChange: clearOtherTriggerFields }}>
              {(field) => (
                <div data-test={CREDIT_ALLOCATION_DRAWER_TRIGGER_TEST_ID}>
                  <field.RadioGroupField
                    label={translate('text_6657c29c84ad4500ad764ee1')}
                    description={translate('text_1798547015981thpka7qu6hm')}
                    options={triggerOptions}
                    disabled={isEdition}
                  />
                </div>
              )}
            </form.AppField>

            {isBillingCycle && renderBillingCycleFields()}
          </CenteredPage.PageSection>

          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_636bedf292786b19d3398ee0')}
              description={translate(
                isBillingCycle ? 'text_1798547015982wofybm0m2an' : 'text_1798547015982eu692on7dev',
              )}
            />

            {isBillingCycle ? creditAmountField : renderOngoingBalanceAmounts()}

            {!!calloutText && (
              <Alert type="info" data-test={CREDIT_ALLOCATION_DRAWER_CALLOUT_TEST_ID}>
                {calloutText}
              </Alert>
            )}
          </CenteredPage.PageSection>
        </CenteredPage.SubsectionWrapper>
      </>
    )
  },
})
