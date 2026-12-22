import InputAdornment from '@mui/material/InputAdornment'
import { useStore } from '@tanstack/react-form'

import { ContractScopeOptions } from '~/components/contracts/drawers/contractAlert/alertScope'
import { Button } from '~/components/designSystem/Button'
import { Skeleton } from '~/components/designSystem/Skeleton'
import { Tooltip } from '~/components/designSystem/Tooltip'
import { Typography } from '~/components/designSystem/Typography'
import NameAndCodeGroup from '~/components/form/NameAndCodeGroup/NameAndCodeGroup'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import { TaxesSelectorSection } from '~/components/taxes/TaxesSelectorSection'
import {
  WALLET_PRIORITY_MAX,
  WALLET_PRIORITY_MIN,
} from '~/components/wallets/tanstackForm/walletFormSchema'
import { SEARCH_TAX_INPUT_FOR_WALLET_CLASSNAME } from '~/core/constants/form'
import { isZodErrors } from '~/core/form/isZodErrors'
import { getCurrencySymbol, intlFormatNumber } from '~/core/formats/intlFormatNumber'
import { getCurrencyPrecision } from '~/core/serializers/serializeAmount'
import { CurrencyEnum, WalletTaxApplicationEnum } from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import {
  PRIORITY_RANGE_ERROR,
  ScopeRowErrors,
  TOP_UP_MIN_ABOVE_MAX_ERROR,
  WALLET_FORM_DEFAULTS,
} from './validationSchema'

import { WalletScopeFields } from '../WalletScopeFields'

export const WALLET_DRAWER_CODE_TEST_ID = 'wallet-drawer-code'
export const WALLET_DRAWER_PRIORITY_TEST_ID = 'wallet-drawer-priority'
export const WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID = 'wallet-drawer-add-top-up-limits'
export const WALLET_DRAWER_REMOVE_TOP_UP_LIMITS_TEST_ID = 'wallet-drawer-remove-top-up-limits'
export const WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID = 'wallet-drawer-top-up-limits'
export const WALLET_DRAWER_TAX_APPLICATION_TEST_ID = 'wallet-drawer-tax-application'
export const WALLET_DRAWER_SCOPE_SKELETON_TEST_ID = 'wallet-drawer-scope-skeleton'

const SCOPE_ROW_ERROR = 'text_17979299269747hz15ngro44'

const getFirstErrorKey = (errors: unknown): string | undefined =>
  isZodErrors(errors) ? errors[0]?.message : undefined

type WalletDrawerContentProps = {
  isEdition: boolean
  currency: CurrencyEnum
  isCodeLocked: boolean
  isDataReady: boolean
  scopeOptions: ContractScopeOptions
  scopeRowErrors: ScopeRowErrors | null
}

const walletDrawerContentDefaultProps: WalletDrawerContentProps = {
  isEdition: false,
  currency: CurrencyEnum.Usd,
  isCodeLocked: false,
  isDataReady: false,
  scopeOptions: { products: [], filtersByProduct: {} },
  scopeRowErrors: null,
}

export const WalletDrawerContent = withForm({
  defaultValues: WALLET_FORM_DEFAULTS,
  props: walletDrawerContentDefaultProps,
  render: function WalletDrawerContentRender({
    form,
    isEdition,
    currency,
    isCodeLocked,
    isDataReady,
    scopeOptions,
    scopeRowErrors,
  }) {
    const { translate } = useInternationalization()

    const hasTopUpLimits = useStore(form.store, (state) => state.values.hasTopUpLimits)
    const topUpMaxAmount = useStore(form.store, (state) => state.values.topUpMaxAmount)
    const taxApplication = useStore(form.store, (state) => state.values.taxApplication)
    const taxes = useStore(form.store, (state) => state.values.taxes)
    const scope = useStore(form.store, (state) => state.values.scope)
    const erroredScopeRows = scopeRowErrors?.scope === scope ? scopeRowErrors.rows : []

    const currencySymbol = getCurrencySymbol(currency)

    const taxApplicationOptions = [
      {
        value: WalletTaxApplicationEnum.TaxOnPurchase,
        label: translate('text_1797929926973gzwet5o3czo'),
        sublabel: translate('text_17979299269732c7l4foy6om'),
      },
      {
        value: WalletTaxApplicationEnum.TaxOnConsumption,
        label: translate('text_1797929926973esrn6cofusu'),
        sublabel: translate('text_1797929926973ly8l0ndnnjk'),
      },
    ]

    const getMinAmountError = (errorKey: string | undefined): string | undefined => {
      if (errorKey !== TOP_UP_MIN_ABOVE_MAX_ERROR) return undefined

      return translate(TOP_UP_MIN_ABOVE_MAX_ERROR, {
        currency: currencySymbol,
        max_amount: intlFormatNumber(Number(topUpMaxAmount) || 0, {
          style: 'decimal',
          minimumFractionDigits: getCurrencyPrecision(currency),
          maximumFractionDigits: getCurrencyPrecision(currency),
        }),
      })
    }

    const removeTopUpLimits = (): void => {
      form.setFieldValue('hasTopUpLimits', false)
      form.setFieldValue('topUpMinAmount', '')
      form.setFieldValue('topUpMaxAmount', '')
    }

    const renderAmountAdornments = (
      suffixKey: string,
    ): { startAdornment: JSX.Element; endAdornment: JSX.Element } => ({
      startAdornment: <InputAdornment position="start">{currencySymbol}</InputAdornment>,
      endAdornment: <InputAdornment position="end">{translate(suffixKey)}</InputAdornment>,
    })

    const renderTopUpLimits = (): JSX.Element => {
      if (!hasTopUpLimits) {
        return (
          <Button
            fitContent
            startIcon="plus"
            variant="inline"
            data-test={WALLET_DRAWER_ADD_TOP_UP_LIMITS_TEST_ID}
            onClick={() => form.setFieldValue('hasTopUpLimits', true)}
          >
            {translate('text_17582856866461p9g3nsnrgc')}
          </Button>
        )
      }

      return (
        <div className="flex items-start gap-4" data-test={WALLET_DRAWER_TOP_UP_LIMITS_TEST_ID}>
          <div className="grid flex-1 grid-cols-2 gap-4">
            <form.AppField name="topUpMinAmount">
              {(field) => (
                <field.AmountInputField
                  currency={currency}
                  beforeChangeFormatter={['positiveNumber']}
                  InputProps={renderAmountAdornments('text_17979299269733xpag0rgdci')}
                  errorOverride={getMinAmountError(getFirstErrorKey(field.state.meta.errors))}
                />
              )}
            </form.AppField>
            <form.AppField name="topUpMaxAmount">
              {(field) => (
                <field.AmountInputField
                  currency={currency}
                  beforeChangeFormatter={['positiveNumber']}
                  InputProps={renderAmountAdornments('text_1797929926973z2f0db8y4v4')}
                  displayErrorText={false}
                />
              )}
            </form.AppField>
          </div>
          <Tooltip placement="top-end" title={translate('text_63aa085d28b8510cd46443ff')}>
            <Button
              icon="trash"
              variant="quaternary"
              data-test={WALLET_DRAWER_REMOVE_TOP_UP_LIMITS_TEST_ID}
              onClick={removeTopUpLimits}
            />
          </Tooltip>
        </div>
      )
    }

    const renderScope = (): JSX.Element => {
      if (!isDataReady) {
        return (
          <div className="flex flex-col gap-3" data-test={WALLET_DRAWER_SCOPE_SKELETON_TEST_ID}>
            <Skeleton variant="text" className="w-full" />
            <Skeleton variant="text" className="w-60" />
          </div>
        )
      }

      return (
        <WalletScopeFields
          form={form}
          fields={{ scope: 'scope' }}
          options={scopeOptions}
          disabled={false}
          getRowErrorMessage={(index) =>
            erroredScopeRows.includes(index) ? translate(SCOPE_ROW_ERROR) : undefined
          }
        />
      )
    }

    return (
      <>
        <CenteredPage.PageTitle
          title={translate(
            isEdition ? 'text_62e161ceb87c201025388aa2' : 'text_62d175066d2dbf1d50bc9382',
          )}
          description={translate('text_1797929926972ffs36rlgmjf')}
        />

        <div>
          <CenteredPage.SubsectionWrapper>
            <CenteredPage.PageSection>
              <CenteredPage.PageSectionTitle
                title={translate('text_6560809c38fb9de88d8a5090')}
                description={translate('text_17979299269731x84n3p5ig2')}
              />

              <NameAndCodeGroup
                form={form}
                fields={{ name: 'name', code: 'code' }}
                disableCodeInput={isCodeLocked}
                disableAutoGenerateCode={isEdition}
                codeDataTest={WALLET_DRAWER_CODE_TEST_ID}
              />

              <form.AppField name="priority">
                {(field) => (
                  <field.TextInputField
                    data-test={WALLET_DRAWER_PRIORITY_TEST_ID}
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

              <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-1">
                  <Typography variant="captionHl" color="grey700">
                    {translate('text_1758285686646sieyihhzwak')}
                  </Typography>
                  <Typography variant="caption" color="grey600">
                    {translate('text_179792992697320ibn173y5v')}
                  </Typography>
                </div>
                {renderTopUpLimits()}
              </div>
            </CenteredPage.PageSection>
          </CenteredPage.SubsectionWrapper>

          <CenteredPage.SubsectionWrapper>
            <CenteredPage.PageSection>
              <CenteredPage.PageSectionTitle
                title={translate('text_645bb193927b375079d28ab5')}
                description={translate('text_1797929926973vr3vsyq2gdl')}
              />

              <form.AppField name="taxApplication">
                {(field) => (
                  <div data-test={WALLET_DRAWER_TAX_APPLICATION_TEST_ID}>
                    <field.RadioGroupField
                      label={translate('text_1797929926973hyd07fphgti')}
                      description={translate('text_17979299269737zf30pch1da')}
                      options={taxApplicationOptions}
                    />
                  </div>
                )}
              </form.AppField>

              {taxApplication === WalletTaxApplicationEnum.TaxOnPurchase && (
                <TaxesSelectorSection
                  title={translate('text_1788366458013ubk4410jvj7')}
                  description={translate('text_1797929926973oakpu87s5tp')}
                  taxes={taxes}
                  comboboxSelector={SEARCH_TAX_INPUT_FOR_WALLET_CLASSNAME}
                  onUpdate={(newTaxes) => form.setFieldValue('taxes', newTaxes)}
                />
              )}
            </CenteredPage.PageSection>
          </CenteredPage.SubsectionWrapper>

          <CenteredPage.SubsectionWrapper>
            <CenteredPage.PageSection>
              <CenteredPage.PageSectionTitle
                title={translate('text_1797929926973dvnf862yrl3')}
                description={translate('text_17979299269743ri3k7dp9rh')}
              />
              {renderScope()}
            </CenteredPage.PageSection>
          </CenteredPage.SubsectionWrapper>
        </div>
      </>
    )
  },
})
