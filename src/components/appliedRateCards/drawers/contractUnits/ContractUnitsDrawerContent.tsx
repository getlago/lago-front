import { AppliedRateCardUnitsField } from '~/components/appliedRateCards/AppliedRateCardUnitsField'
import { getScheduledUnitsChange } from '~/components/appliedRateCards/details/useContractAppliedRateCardForDetails'
import { ComboBox } from '~/components/form/ComboBox'
import { Radio } from '~/components/form/Radio/Radio'
import { CenteredPage } from '~/components/layouts/CenteredPage'
import {
  ContractAppliedRateCardApplyUnitsEnum,
  ContractAppliedRateCardBillingScopeEnum,
  ContractAppliedRateCardForDetailsFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { withForm } from '~/hooks/forms/useAppform'

import { CONTRACT_UNITS_DEFAULTS, showsApplyUnits } from './validationSchema'

export const ContractUnitsDrawerContent = withForm({
  defaultValues: CONTRACT_UNITS_DEFAULTS,
  props: {} as { card: ContractAppliedRateCardForDetailsFragment },
  render: function ContractUnitsDrawerContentRender({ form, card }) {
    const { translate } = useInternationalization()
    const scheduledChange = getScheduledUnitsChange(card)
    const currentUnits = card.units ?? '-'
    const unitsHelperText = scheduledChange
      ? translate('text_1797004875842qlfz87sc0u4', {
          units: currentUnits,
          scheduledUnits: scheduledChange.units,
          date: scheduledChange.date,
        })
      : translate('text_17969912339867j5vx5vtfyd', { units: currentUnits })

    return (
      <CenteredPage.SectionWrapper>
        <CenteredPage.PageTitle
          title={translate('text_17950691724841bhd45g69u8')}
          description={translate('text_1789030049529jp760bke0x8')}
        />
        <CenteredPage.PageSection>
          <CenteredPage.PageSectionTitle
            title={translate('text_17902866782060xpq8p9bh3a')}
            description={translate('text_1791833366840umf00996gvx')}
          />
          <ComboBox
            disableClearable
            disabled
            label={translate('text_1791838459984syvvlp15glr', { currency: card.rateCard.currency })}
            data={[{ value: card.rateCard.id, label: card.rateCard.name }]}
            value={card.rateCard.id}
            onChange={() => {}}
          />
          <AppliedRateCardUnitsField
            form={form}
            fields={{ units: 'units' }}
            dataTest="contract-units-input"
            helperText={unitsHelperText}
          />
          <form.Subscribe selector={(state) => showsApplyUnits(state.values)}>
            {(showsTiming) =>
              showsTiming && (
                <form.AppField name="applyUnits">
                  {(field) => (
                    <field.RadioGroupField
                      label={translate('text_1796991233986kkd2h406c1l')}
                      description={translate('text_1796991233986fnqf4jcuriy')}
                      optionLabelVariant="body"
                      options={[
                        {
                          value: ContractAppliedRateCardApplyUnitsEnum.Now,
                          label: translate('text_179699123398640u73x3jn7l'),
                        },
                        {
                          value: ContractAppliedRateCardApplyUnitsEnum.NextBillingCycle,
                          label: translate('text_1796991233986gnpnys06csh'),
                        },
                      ]}
                    />
                  )}
                </form.AppField>
              )
            }
          </form.Subscribe>
          <div className="flex flex-col gap-2">
            <CenteredPage.SubsectionTitle
              title={translate('text_1796991233986xhg5bydrkpp')}
              description={translate('text_1796991559355j0m72mzd1o5')}
            />
            <Radio
              disabled
              value="cycle"
              checked={card.billingScope === ContractAppliedRateCardBillingScopeEnum.Cycle}
              labelVariant="body"
              label={translate('text_1796991233986mtkson3410j')}
            />
            <Radio
              disabled
              value="segment"
              checked={card.billingScope === ContractAppliedRateCardBillingScopeEnum.Segment}
              labelVariant="body"
              label={translate('text_1796991233987bp7pyap6ij5')}
            />
          </div>
        </CenteredPage.PageSection>
      </CenteredPage.SectionWrapper>
    )
  },
})
