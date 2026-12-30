import { useStore } from '@tanstack/react-form'
import { useMemo } from 'react'

import { AlertNameAndCodeSection } from '~/components/alerts/AlertNameAndCodeSection'
import { ResolvedWebhookNotice } from '~/components/alerts/ResolvedWebhookNotice'
import AlertThresholds from '~/components/alerts/Thresholds'
import {
  createThresholdSetters,
  getThresholdFieldErrorsFromForm,
  MAX_ALERT_THRESHOLDS,
} from '~/components/alerts/utils'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import {
  CurrencyEnum,
  NotifyOnEnum,
  ThresholdInput,
  WalletAlertTypeEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { EMPTY_WALLET_ALERT_THRESHOLD, WALLET_ALERT_FORM_DEFAULTS } from './validationSchema'

export const WALLET_ALERT_DRAWER_ALERT_TYPE_TEST_ID = 'wallet-alert-drawer-alert-type'

type WalletAlertDrawerContentProps = {
  isEdition: boolean
  currency: CurrencyEnum
  usedAlertTypes: WalletAlertTypeEnum[]
}

const walletAlertDrawerContentDefaultProps: WalletAlertDrawerContentProps = {
  isEdition: false,
  currency: CurrencyEnum.Usd,
  usedAlertTypes: [],
}

export const WalletAlertDrawerContent = withForm({
  defaultValues: WALLET_ALERT_FORM_DEFAULTS,
  props: walletAlertDrawerContentDefaultProps,
  render: function WalletAlertDrawerContentRender({ form, isEdition, currency, usedAlertTypes }) {
    const { translate } = useInternationalization()

    const alertType = useStore(form.store, (state) => state.values.alertType)
    const thresholds = useStore(form.store, (state) => state.values.thresholds)
    const dynamicErrors = useStore(form.store, (state) => state.errorMap.onDynamic)

    const { setThresholds, setThresholdValue } = useMemo(() => createThresholdSetters(form), [form])

    const setThresholdsOrEmptyRow = (newThresholds: ThresholdInput[]): void =>
      setThresholds(newThresholds.length ? newThresholds : [EMPTY_WALLET_ALERT_THRESHOLD])

    const alertTypeOptions = [
      {
        value: WalletAlertTypeEnum.Balance,
        label: translate('text_17986397799086yslhwifpn4'),
        disabled: usedAlertTypes.includes(WalletAlertTypeEnum.Balance),
      },
      {
        value: WalletAlertTypeEnum.OngoingBalance,
        label: translate('text_1798639779908de9xc6dqfad'),
        disabled: usedAlertTypes.includes(WalletAlertTypeEnum.OngoingBalance),
      },
    ]

    const notifiesWhenResolved = thresholds.some(({ notifyOn }) =>
      notifyOn?.includes(NotifyOnEnum.Resolved),
    )

    return (
      <div className="flex flex-col gap-12">
        <CenteredPage.PageTitle
          title={translate(
            isEdition ? 'text_1798639779908mlca3gh9zz1' : 'text_1798639779908hw7f5b85mmm',
          )}
          description={translate('text_1798639779908oxngoetma1i')}
        />

        <CenteredPage.SubsectionWrapper>
          <AlertNameAndCodeSection
            form={form}
            fields={{ name: 'name', code: 'code' }}
            nameLabel={translate('text_6419c64eace749372fc72b0f')}
            hasExistingCode={isEdition}
            isCodeDisabled={isEdition}
          />

          <CenteredPage.PageSection>
            <CenteredPage.PageSectionTitle
              title={translate('text_17466299298762alw9zr25tb')}
              description={translate('text_1746631350477wjvnr6ty57q')}
            />

            <form.AppField name="alertType">
              {(field) => (
                <field.ComboBoxField
                  dataTest={WALLET_ALERT_DRAWER_ALERT_TYPE_TEST_ID}
                  label={translate('text_1746631350478jqk347d5dy4')}
                  placeholder={translate('text_1746631350478bwa1swfpwky')}
                  disabled={isEdition}
                  data={alertTypeOptions}
                />
              )}
            </form.AppField>

            {!!alertType && (
              <AlertThresholds
                reversedThreshold
                allowNegativeValues={alertType === WalletAlertTypeEnum.OngoingBalance}
                shouldHandleUnits={false}
                maxRows={MAX_ALERT_THRESHOLDS}
                codePlaceholder="text_623b42ff8ee4e000ba87d0c4"
                currency={currency}
                thresholds={thresholds}
                setThresholds={setThresholdsOrEmptyRow}
                setThresholdValue={setThresholdValue}
                codeErrors={getThresholdFieldErrorsFromForm(dynamicErrors)}
                valueErrors={getThresholdFieldErrorsFromForm(dynamicErrors, 'value')}
              />
            )}

            {!!alertType && notifiesWhenResolved && <ResolvedWebhookNotice />}
          </CenteredPage.PageSection>
        </CenteredPage.SubsectionWrapper>
      </div>
    )
  },
})
