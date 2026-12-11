import { APPLIED_RATE_CARD_CONTEXT_CONFIG } from '~/components/appliedRateCards/appliedRateCardContextConfig'
import { buildRateCardForRatePhaseFields } from '~/components/appliedRateCards/buildRateCardForRatePhaseFields'
import { useEditAppliedRateCardUnitsDialog } from '~/components/appliedRateCards/dialogs/useEditAppliedRateCardUnitsDialog'
import { useContractUnitsDrawer } from '~/components/appliedRateCards/drawers/contractUnits/useContractUnitsDrawer'
import { AppliedRateCardContext } from '~/components/appliedRateCards/types'
import { useAppliedRateCardRowActions } from '~/components/appliedRateCards/useAppliedRateCardRowActions'
import { DetailsPage } from '~/components/layouts/DetailsPage'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import { MainHeaderAction } from '~/components/MainHeader/types'
import { useMainHeaderTabContent } from '~/components/MainHeader/useMainHeaderTabContent'
import {
  COPY_TO_PRODUCTION_ACTION_TEST_ID,
  useCopyToProduction,
} from '~/components/sandbox/useCopyToProduction'
import { AppliedRateCardDetailsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { useNavigate } from '~/core/router'
import {
  ContractStatusEnum,
  CopyToProductionItemTypeEnum,
  ProductTypeEnum,
  RatePhaseForDrawerFragment,
} from '~/generated/graphql'
import { useInternationalization } from '~/hooks/core/useInternationalization'
import { useCurrentUser } from '~/hooks/useCurrentUser'
import { usePermissions } from '~/hooks/usePermissions'

import { AppliedRateCardActivityLogs } from './AppliedRateCardActivityLogs'
import { APPLIED_RATE_CARD_DETAILS_CONFIG } from './appliedRateCardDetailsConfig'
import { AppliedRateCardDetailsOverview } from './AppliedRateCardDetailsOverview'
import { AppliedRateCardDetailsPlaceholder } from './AppliedRateCardDetailsPlaceholder'
import { AppliedRateCardDetailsData } from './types'
import { useRatePhaseActions } from './useRatePhaseActions'

export const APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID = 'applied-rate-card-details-actions'
export const APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID =
  'applied-rate-card-details-create-phase'
export const APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID = 'applied-rate-card-details-edit-units'
export const APPLIED_RATE_CARD_DETAILS_REMOVE_TEST_ID = 'applied-rate-card-details-remove'
export const APPLIED_RATE_CARD_DETAILS_OVERVIEW_TAB_TEST_ID =
  'applied-rate-card-details-overview-tab'
export const APPLIED_RATE_CARD_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID =
  'applied-rate-card-details-activity-logs-tab'

type AppliedRateCardDetailsViewProps = {
  context: AppliedRateCardContext
  data: AppliedRateCardDetailsData | undefined
  loading: boolean
  hasError: boolean
}

const AppliedRateCardDetailsContent = ({
  data,
}: {
  data: AppliedRateCardDetailsData
}): JSX.Element => {
  const navigate = useNavigate()
  const { translate } = useInternationalization()
  const { isPremium } = useCurrentUser()
  const { hasPermissions } = usePermissions()

  const { context, parent, appliedRateCard } = data
  const config = APPLIED_RATE_CARD_DETAILS_CONFIG[context]
  const parentRateCardsPath = config.buildParentRateCardsPath(parent.id)
  const cardPathParams = { parentId: parent.id, appliedRateCardId: appliedRateCard.id }
  const overviewLink = config.buildCardPath({
    ...cardPathParams,
    tab: AppliedRateCardDetailsTabsOptionsEnum.overview,
  })
  const rateCard = buildRateCardForRatePhaseFields(
    appliedRateCard.product,
    appliedRateCard.rateCard,
  )

  const { getPhaseActions, createPhase } = useRatePhaseActions({
    context,
    appliedRateCardId: appliedRateCard.id,
    rateCard,
    phases: appliedRateCard.ratePhases,
    isLocked: parent.isLocked,
  })

  const { removal, removeRateCard } = useAppliedRateCardRowActions({
    context,
    parentId: parent.id,
    isRemovalLocked: parent.isLocked,
    onRemoved: () => navigate(parentRateCardsPath),
  })

  const { openEditAppliedRateCardUnitsDialog } = useEditAppliedRateCardUnitsDialog()
  const { openDrawer: openContractUnitsDrawer } = useContractUnitsDrawer()
  const activeContractCard =
    data.context === 'contract' &&
    data.appliedRateCard.contract.status === ContractStatusEnum.Active
      ? data.appliedRateCard
      : undefined
  const { canCopyToProduction, copyToProduction } = useCopyToProduction()

  const isEditUnitsHidden =
    appliedRateCard.product.productType !== ProductTypeEnum.Fixed ||
    !hasPermissions([APPLIED_RATE_CARD_CONTEXT_CONFIG[context].updatePermission])

  const openUnitsEditor = (): void => {
    if (activeContractCard) {
      openContractUnitsDrawer(activeContractCard)
    } else {
      openEditAppliedRateCardUnitsDialog({
        context,
        appliedRateCardId: appliedRateCard.id,
        units: appliedRateCard.units,
      })
    }
  }

  const getPhaseHref = (phase: RatePhaseForDrawerFragment): string =>
    config.buildPhasePath({ ...cardPathParams, phaseId: phase.id })

  const actions: MainHeaderAction[] = [
    {
      type: 'dropdown',
      label: translate('text_626162c62f790600f850b6fe'),
      dataTest: APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID,
      items: [
        {
          label: translate('text_17950691724841bhd45g69u8'),
          dataTest: APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID,
          hidden: isEditUnitsHidden,
          // `PlanRateCards::UpdateService` rejects a plan attached to contracts (`plan_locked`), and
          // `ContractRateCards::UpdateService` a non-pending contract unless `applyUnits` targets an active one.
          disabled: parent.isLocked && !activeContractCard,
          onClick: (closePopper) => {
            openUnitsEditor()
            closePopper()
          },
        },
        {
          label: translate('text_1792507128247xgs5eskh1bu'),
          dataTest: APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID,
          hidden: createPhase.hidden,
          disabled: createPhase.disabled,
          onClick: (closePopper) => {
            createPhase.open()
            closePopper()
          },
        },
        {
          label: translate('text_1790284386156k2d8mjjy98f'),
          dataTest: APPLIED_RATE_CARD_DETAILS_REMOVE_TEST_ID,
          hidden: removal.status === 'hidden',
          disabled: removal.status === 'disabled',
          onClick: (closePopper) => {
            removeRateCard(appliedRateCard)
            closePopper()
          },
        },
        {
          label: translate('text_1795431906432py065218gdv'),
          dataTest: COPY_TO_PRODUCTION_ACTION_TEST_ID,
          // Contract rate cards stay in the sandbox: only a plan's can be copied.
          hidden: context !== 'plan' || !canCopyToProduction,
          onClick: (closePopper) => {
            copyToProduction({
              itemType: CopyToProductionItemTypeEnum.PlanRateCard,
              id: appliedRateCard.id,
              code: appliedRateCard.rateCard.code,
            })
            closePopper()
          },
        },
      ],
    },
  ]

  const activeTabContent = useMainHeaderTabContent()

  return (
    <>
      <MainHeader.Configure
        // The header re-pushes its tab content and action closures only when this key changes.
        snapshotKey={JSON.stringify([data, isEditUnitsHidden])}
        breadcrumb={[
          { label: translate(config.rootLabelKey), path: config.rootPath },
          { label: parent.name, path: parentRateCardsPath },
          { label: translate('text_17902866782060xpq8p9bh3a') },
        ]}
        entity={{
          viewName: appliedRateCard.rateCard.name,
          metadata: appliedRateCard.rateCard.code,
        }}
        actions={{ items: actions }}
        tabs={[
          {
            title: translate('text_628cf761cbe6820138b8f2e4'),
            link: overviewLink,
            match: [config.buildCardPath(cardPathParams), overviewLink],
            dataTest: APPLIED_RATE_CARD_DETAILS_OVERVIEW_TAB_TEST_ID,
            content: (
              <DetailsPage.Container className="pt-12">
                <AppliedRateCardDetailsOverview
                  data={data}
                  editActiveUnits={
                    activeContractCard && !isEditUnitsHidden ? openUnitsEditor : undefined
                  }
                  rateCard={rateCard}
                  createPhase={createPhase}
                  getPhaseActions={getPhaseActions}
                  getPhaseHref={getPhaseHref}
                />
              </DetailsPage.Container>
            ),
          },
          {
            title: translate('text_1747314141347qq6rasuxisl'),
            link: config.buildCardPath({
              ...cardPathParams,
              tab: AppliedRateCardDetailsTabsOptionsEnum.activityLogs,
            }),
            dataTest: APPLIED_RATE_CARD_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
            content: (
              <DetailsPage.Container className="flex-1 pb-0 pt-12">
                <AppliedRateCardActivityLogs
                  context={context}
                  appliedRateCardId={appliedRateCard.id}
                />
              </DetailsPage.Container>
            ),
            hidden: !isPremium || !hasPermissions(['auditLogsView']),
          },
        ]}
      />

      {activeTabContent}
    </>
  )
}

export const AppliedRateCardDetailsView = ({
  context,
  data,
  loading,
  hasError,
}: AppliedRateCardDetailsViewProps): JSX.Element => {
  if (!data) {
    return (
      <AppliedRateCardDetailsPlaceholder
        context={context}
        loading={loading}
        hasError={hasError}
        lastCrumbLabelKey="text_17902866782060xpq8p9bh3a"
      />
    )
  }

  return <AppliedRateCardDetailsContent data={data} />
}
