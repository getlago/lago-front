import { RateCardForRatePhaseFields } from '~/components/appliedRateCards/drawers/ratePhase/types'
import { TypographyWithCopy } from '~/components/designSystem/TypographyWithCopy'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { SectionHeader } from '~/components/plans/details-v2/shared/SectionHeader'
import { intlFormatDateTime } from '~/core/timezone'
import {
  ContractAppliedRateCardBillingScopeEnum,
  ProductTypeEnum,
  RatePhaseForDrawerFragment,
  TimezoneEnum,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { CatalogRelationsInfoGrid } from '~/pages/catalog/details/CatalogRelationsInfoGrid'

import { AppliedRateCardPhasesTable } from './AppliedRateCardPhasesTable'
import { AppliedRateCardDetailsData } from './types'
import { RatePhaseActions } from './useRatePhaseActions'

export const APPLIED_RATE_CARD_OVERVIEW_TEST_ID = 'applied-rate-card-overview'
export const APPLIED_RATE_CARD_OVERVIEW_RELATIONS_TEST_ID = 'applied-rate-card-overview-relations'
export const APPLIED_RATE_CARD_OVERVIEW_NAME_TEST_ID = 'applied-rate-card-overview-name'
export const APPLIED_RATE_CARD_OVERVIEW_CODE_TEST_ID = 'applied-rate-card-overview-code'
export const APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID = 'applied-rate-card-overview-units'
export const APPLIED_RATE_CARD_OVERVIEW_BILLING_SCOPE_TEST_ID =
  'applied-rate-card-overview-billing-scope'
export const APPLIED_RATE_CARD_OVERVIEW_EFFECTIVE_DATE_TEST_ID =
  'applied-rate-card-overview-effective-date'
export const APPLIED_RATE_CARD_OVERVIEW_ADD_PHASE_TEST_ID = 'applied-rate-card-overview-add-phase'

const BILLING_SCOPE_TRANSLATION_KEY: Record<ContractAppliedRateCardBillingScopeEnum, string> = {
  [ContractAppliedRateCardBillingScopeEnum.Cycle]: 'text_1796834306513n9xhf4emuvk',
  [ContractAppliedRateCardBillingScopeEnum.Segment]: 'text_17968343065132jeccl75xtb',
}

type AppliedRateCardDetailsOverviewProps = {
  data: AppliedRateCardDetailsData
  editActiveUnits?: () => void
  rateCard: RateCardForRatePhaseFields | undefined
  createPhase: RatePhaseActions['createPhase']
  getPhaseActions: RatePhaseActions['getPhaseActions']
  getPhaseHref: (phase: RatePhaseForDrawerFragment) => string
}

export const AppliedRateCardDetailsOverview = ({
  data,
  editActiveUnits,
  rateCard,
  createPhase,
  getPhaseActions,
  getPhaseHref,
}: AppliedRateCardDetailsOverviewProps): JSX.Element => {
  const { translate } = useInternationalization()
  const { appliedRateCard } = data

  const isFixedProduct = appliedRateCard.product.productType === ProductTypeEnum.Fixed
  const billingScopeKey: string | undefined =
    BILLING_SCOPE_TRANSLATION_KEY[appliedRateCard.billingScope]
  const contractCard = data.context === 'contract' ? data.appliedRateCard : undefined
  const effectiveDate = contractCard
    ? intlFormatDateTime(contractCard.effectiveDate, { timezone: TimezoneEnum.TzUtc }).date
    : undefined

  const scheduledUnitsText =
    isFixedProduct &&
    typeof contractCard?.scheduledUnits === 'number' &&
    contractCard.scheduledUnitsEffectiveAt
      ? translate('text_1796991233987v6qcl7wn58v', {
          units: contractCard.scheduledUnits,
          date: intlFormatDateTime(contractCard.scheduledUnitsEffectiveAt, {
            timezone: contractCard.contract.customer.applicableTimezone,
          }).date,
        })
      : undefined

  return (
    <div className="flex flex-col gap-12" data-test={APPLIED_RATE_CARD_OVERVIEW_TEST_ID}>
      <section className="flex flex-col gap-6 pb-12 shadow-b">
        <SectionHeader
          title={translate('text_628cf761cbe6820138b8f2e4')}
          description={translate('text_1789030049529jp760bke0x8')}
          action={
            editActiveUnits && {
              label: translate('text_17849252278173fdc5gny30g'),
              onClick: editActiveUnits,
            }
          }
          contentClassName="gap-2"
        />

        <div className="flex flex-col gap-4">
          <div
            className="flex flex-col gap-4"
            data-test={APPLIED_RATE_CARD_OVERVIEW_RELATIONS_TEST_ID}
          >
            <CatalogRelationsInfoGrid
              productCategory={appliedRateCard.product.productCategory}
              product={appliedRateCard.product}
              productFilter={appliedRateCard.rateCard.productFilter}
            />
          </div>

          <DetailsPage.InfoGrid
            grid={[
              {
                label: translate('text_1784930440656rjmo1lmed8k'),
                value: (
                  <span data-test={APPLIED_RATE_CARD_OVERVIEW_NAME_TEST_ID}>
                    {appliedRateCard.rateCard.name}
                  </span>
                ),
              },
              {
                label: translate('text_178493044065618ejwmmneyl'),
                value: (
                  <TypographyWithCopy
                    variant="body"
                    color="grey700"
                    data-test={APPLIED_RATE_CARD_OVERVIEW_CODE_TEST_ID}
                  >
                    {appliedRateCard.rateCard.code}
                  </TypographyWithCopy>
                ),
              },
            ]}
          />

          <DetailsPage.InfoGrid
            grid={[
              isFixedProduct && {
                label: translate(
                  data.context === 'contract'
                    ? 'text_1753095789277t9kbe8y5pmh'
                    : 'text_65771fa3f4ab9a00720726ce',
                ),
                value: (
                  <span data-test={APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID}>
                    {appliedRateCard.units ?? '-'}
                  </span>
                ),
              },
              !!scheduledUnitsText && {
                label: translate('text_1796991233987q6squ019x8f'),
                value: scheduledUnitsText,
              },
              {
                label: translate('text_17968328066333wz8yk5f3zz'),
                value: (
                  <span data-test={APPLIED_RATE_CARD_OVERVIEW_BILLING_SCOPE_TEST_ID}>
                    {billingScopeKey ? translate(billingScopeKey) : '-'}
                  </span>
                ),
              },
              !!effectiveDate && {
                label: translate('text_1787737220227bfxpshdo133'),
                value: (
                  <span data-test={APPLIED_RATE_CARD_OVERVIEW_EFFECTIVE_DATE_TEST_ID}>
                    {effectiveDate}
                  </span>
                ),
              },
            ]}
          />
        </div>
      </section>

      <section className="flex flex-col gap-6">
        <SectionHeader
          title={translate('text_1791485670326kzyf0uhsn23')}
          description={translate('text_1791833366840abmtqvj371f')}
          contentClassName="gap-2"
          action={{
            label: translate('text_1791485670326hf9c29bdje6'),
            dataTest: APPLIED_RATE_CARD_OVERVIEW_ADD_PHASE_TEST_ID,
            hidden: createPhase.hidden,
            disabled: createPhase.disabled,
            onClick: createPhase.open,
          }}
        />

        <AppliedRateCardPhasesTable
          phases={appliedRateCard.ratePhases}
          rateCard={rateCard}
          getPhaseHref={getPhaseHref}
          getPhaseActions={getPhaseActions}
        />
      </section>
    </div>
  )
}
