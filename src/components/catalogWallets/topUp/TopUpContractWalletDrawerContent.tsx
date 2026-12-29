import InputAdornment from '@mui/material/InputAdornment'
import { useStore } from '@tanstack/react-form'
import { useState } from 'react'

import { PRIORITY_RANGE_ERROR } from '~/components/catalogWallets/drawer/validationSchema'
import { Typography } from '~/components/designSystem/Typography'
import { ToggleableFieldAddButton, ToggleableFieldRow } from '~/components/form/ToggleableFieldRow'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import {
  ITEM_METADATA_KEY_MAX_LENGTH,
  ITEM_METADATA_VALUE_MAX_LENGTH,
  MAX_ITEM_METADATA_COUNT,
} from '~/components/metadata/constants'
import { MetadataRowsFieldGroup } from '~/components/metadata/MetadataRowsFieldGroup'
import {
  WALLET_PRIORITY_MAX,
  WALLET_PRIORITY_MIN,
} from '~/components/wallets/tanstackForm/walletFormSchema'
import { isZodErrors } from '~/core/form/isZodErrors'
import { getCurrencySymbol, intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { deserializeAmount } from '~/core/serializers/serializeAmount'
import { CurrencyEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { TOP_UP_FORM_DEFAULTS } from './validationSchema'

export const TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID = 'top-up-drawer-show-external-id'
export const TOP_UP_DRAWER_REMOVE_EXTERNAL_ID_TEST_ID = 'top-up-drawer-remove-external-id'
export const TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID = 'top-up-drawer-external-id'
export const TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID = 'top-up-drawer-purchase-amount'
export const TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID = 'top-up-drawer-credit-amount'
export const TOP_UP_DRAWER_AMOUNTS_HELPER_TEST_ID = 'top-up-drawer-amounts-helper'
export const TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID = 'top-up-drawer-skip-limits'
export const TOP_UP_DRAWER_INVOICING_TEST_ID = 'top-up-drawer-invoicing'

const ADD_METADATA_ROW_DATA_TEST = 'top-up-drawer-add-metadata'

type TopUpLimitCents = string | number | null | undefined

type TopUpContractWalletDrawerContentProps = {
  currency: CurrencyEnum
  topUpMinAmountCents: TopUpLimitCents
  topUpMaxAmountCents: TopUpLimitCents
  limitErrorPurchaseAmount: string | number | undefined | null
}

const topUpContractWalletDrawerContentDefaultProps: TopUpContractWalletDrawerContentProps = {
  currency: CurrencyEnum.Usd,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  limitErrorPurchaseAmount: null,
}

const getFirstErrorKey = (errors: unknown): string | undefined =>
  isZodErrors(errors) ? errors[0]?.message : undefined

const hasLimit = (cents: TopUpLimitCents): cents is string | number =>
  cents !== null && cents !== undefined

export const TopUpContractWalletDrawerContent = withForm({
  defaultValues: TOP_UP_FORM_DEFAULTS,
  props: topUpContractWalletDrawerContentDefaultProps,
  render: function TopUpContractWalletDrawerContentRender({
    form,
    currency,
    topUpMinAmountCents,
    topUpMaxAmountCents,
    limitErrorPurchaseAmount,
  }) {
    const { translate } = useInternationalization()
    const [shouldDisplayExternalId, setShouldDisplayExternalId] = useState(
      () => !!form.state.values.externalId,
    )

    const purchaseAmount = useStore(form.store, (state) => state.values.purchaseAmount)
    const creditAmount = useStore(form.store, (state) => state.values.creditAmount)
    const ignoreTopUpLimits = useStore(form.store, (state) => state.values.ignoreTopUpLimits)

    const currencySymbol = getCurrencySymbol(currency)
    const isPaidTopUp = Number(purchaseAmount) > 0
    const hasLimitError = limitErrorPurchaseAmount !== null
    const isLimitErrorShown =
      hasLimitError && !ignoreTopUpLimits && purchaseAmount === limitErrorPurchaseAmount

    const formatAmount = (amount: number): string => intlFormatNumber(amount, { currency })

    const formatLimit = (cents: string | number): string =>
      formatAmount(deserializeAmount(cents, currency))

    const getLimitErrorMessage = (): string | undefined => {
      if (!isLimitErrorShown) return undefined

      const amount = Number(purchaseAmount) || 0
      const isBelowMinimum =
        hasLimit(topUpMinAmountCents) && amount < deserializeAmount(topUpMinAmountCents, currency)
      const isAboveMaximum =
        hasLimit(topUpMaxAmountCents) && amount > deserializeAmount(topUpMaxAmountCents, currency)

      // The limits were read before the drawer opened: they may not explain the refusal anymore.
      if (!isBelowMinimum && !isAboveMaximum) return translate('text_1798467195187hwokjv6bj3x')

      if (hasLimit(topUpMinAmountCents) && hasLimit(topUpMaxAmountCents)) {
        return translate('text_179845169352301qdahfsu4w', {
          min: formatLimit(topUpMinAmountCents),
          max: formatLimit(topUpMaxAmountCents),
        })
      }

      if (hasLimit(topUpMinAmountCents)) {
        return translate('text_1798451693524uxui4yzew98', { min: formatLimit(topUpMinAmountCents) })
      }

      if (hasLimit(topUpMaxAmountCents)) {
        return translate('text_1798451693524e98jn9a0rrt', { max: formatLimit(topUpMaxAmountCents) })
      }

      return undefined
    }

    const hideExternalId = (): void => {
      setShouldDisplayExternalId(false)
      form.setFieldValue('externalId', '')
    }

    const currencyAdornment = {
      startAdornment: <InputAdornment position="start">{currencySymbol}</InputAdornment>,
    }

    return (
      <>
        <CenteredPage.PageTitle
          title={translate('text_1741103892833yi7redcuhoc')}
          description={translate('text_1798451693523z9yl0thdmjv')}
        />

        <CenteredPage.SubsectionWrapper>
          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle title={translate('text_6391f05df4bf96d81f3660a7')} />

            {shouldDisplayExternalId && (
              <ToggleableFieldRow
                onRemove={hideExternalId}
                removeDataTest={TOP_UP_DRAWER_REMOVE_EXTERNAL_ID_TEST_ID}
              >
                <form.AppField name="externalId">
                  {(field) => (
                    <field.TextInputField
                      className="mr-3 flex-1"
                      data-test={TOP_UP_DRAWER_EXTERNAL_ID_TEST_ID}
                      label={translate('text_6250304370f0f700a8fdc283')}
                      placeholder={translate('text_1798451693524i87i35ymwfk')}
                      helperText={translate('text_17984516935241ov2jcyxuas')}
                    />
                  )}
                </form.AppField>
              </ToggleableFieldRow>
            )}

            {!shouldDisplayExternalId && (
              <ToggleableFieldAddButton
                onClick={() => setShouldDisplayExternalId(true)}
                label={translate('text_65118a52df984447c1869472')}
                dataTest={TOP_UP_DRAWER_SHOW_EXTERNAL_ID_TEST_ID}
              />
            )}

            <div className="flex flex-col gap-1">
              <div className="grid grid-cols-2 gap-6">
                <form.AppField name="purchaseAmount">
                  {(field) => (
                    <field.AmountInputField
                      data-test={TOP_UP_DRAWER_PURCHASE_AMOUNT_TEST_ID}
                      currency={currency}
                      beforeChangeFormatter={['positiveNumber']}
                      label={translate('text_1798451693523wm888mv1819')}
                      placeholder="0.00"
                      InputProps={currencyAdornment}
                      errorOverride={getLimitErrorMessage()}
                    />
                  )}
                </form.AppField>
                <form.AppField name="creditAmount">
                  {(field) => (
                    <field.AmountInputField
                      data-test={TOP_UP_DRAWER_CREDIT_AMOUNT_TEST_ID}
                      currency={currency}
                      beforeChangeFormatter={['positiveNumber']}
                      label={translate('text_636bedf292786b19d3398ee0')}
                      placeholder="0"
                      InputProps={currencyAdornment}
                    />
                  )}
                </form.AppField>
              </div>
              <Typography
                variant="caption"
                color="grey600"
                data-test={TOP_UP_DRAWER_AMOUNTS_HELPER_TEST_ID}
              >
                {translate('text_1798451693523poype96qsh0', {
                  purchase_amount: formatAmount(Number(purchaseAmount) || 0),
                  credit_amount: formatAmount(Number(creditAmount) || 0),
                })}
              </Typography>
            </div>

            {hasLimitError && (
              <form.AppField name="ignoreTopUpLimits">
                {(field) => (
                  <field.SwitchField
                    dataTest={TOP_UP_DRAWER_SKIP_LIMITS_TEST_ID}
                    label={translate('text_1798451693523vyhbecapu0b')}
                    subLabel={translate('text_1798451693523xkb27mhiq4e')}
                  />
                )}
              </form.AppField>
            )}

            <form.AppField name="priority">
              {(field) => (
                <field.TextInputField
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

          {isPaidTopUp && (
            <CenteredPage.PageSection>
              <div className="flex flex-col gap-6" data-test={TOP_UP_DRAWER_INVOICING_TEST_ID}>
                <CenteredPage.PageSectionTitle
                  title={translate('text_17423672025282dl7iozy1ru')}
                  description={translate('text_1798451693523g49iw4yz8e5')}
                />
                <form.AppField name="invoiceRequiresSuccessfulPayment">
                  {(field) => (
                    <field.SwitchField
                      label={translate('text_66a8aed1c3e07b277ec3990d')}
                      subLabel={translate('text_66a8aed1c3e07b277ec3990f')}
                    />
                  )}
                </form.AppField>
              </div>
            </CenteredPage.PageSection>
          )}

          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_63fcc3218d35b9377840f59b')}
              description={translate('text_1798451693524rtv2q4xab1j')}
            />
            <MetadataRowsFieldGroup
              form={form}
              fields={{ metadata: 'metadata' }}
              keyMaxLength={ITEM_METADATA_KEY_MAX_LENGTH}
              valueMaxLength={ITEM_METADATA_VALUE_MAX_LENGTH}
              maxCount={MAX_ITEM_METADATA_COUNT}
              keyColumnLabel={translate('text_63fcc3218d35b9377840f5a3')}
              valueColumnLabel={translate('text_63fcc3218d35b9377840f5ab')}
              addRowLabel={translate('text_6405cac5c833dcf18cad0196')}
              addRowDataTest={ADD_METADATA_ROW_DATA_TEST}
              gridClassName="grid grid-cols-[200px_1fr_24px] gap-x-3 gap-y-6"
            />
          </CenteredPage.PageSection>
        </CenteredPage.SubsectionWrapper>
      </>
    )
  },
})
