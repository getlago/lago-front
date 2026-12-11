import { render as rtlRender, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ComponentProps } from 'react'

import { GENERIC_PLACEHOLDER_TEST_ID } from '~/components/designSystem/GenericPlaceholder'
import { OPEN_ACTION_BUTTON_TEST_ID } from '~/components/designSystem/Table/Table'
import { BREADCRUMB_NAV_TEST_ID } from '~/components/MainHeader/Breadcrumb'
import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { COPY_TO_PRODUCTION_ACTION_TEST_ID } from '~/components/sandbox/useCopyToProduction'
import {
  ContractAppliedRateCardBillingScopeEnum,
  ContractStatusEnum,
  CopyToProductionItemTypeEnum,
  TimezoneEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import {
  APPLIED_RATE_CARD_ID,
  buildContractAppliedRateCard,
  buildPlanAppliedRateCard,
  CATALOG_PLAN_ID,
  CONTRACT_ID,
  FINITE_PHASE,
  FIXED_PRODUCT,
  FOREVER_PHASE,
} from './fixtures'

import {
  APPLIED_RATE_CARD_OVERVIEW_ADD_PHASE_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_BILLING_SCOPE_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_CODE_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_EFFECTIVE_DATE_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_NAME_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_RELATIONS_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_TEST_ID,
  APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID,
} from '../AppliedRateCardDetailsOverview'
import {
  APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID,
  APPLIED_RATE_CARD_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID,
  APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID,
  APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID,
  APPLIED_RATE_CARD_DETAILS_OVERVIEW_TAB_TEST_ID,
  APPLIED_RATE_CARD_DETAILS_REMOVE_TEST_ID,
  AppliedRateCardDetailsView,
} from '../AppliedRateCardDetailsView'
import {
  APPLIED_RATE_CARD_PHASE_NAME_TEST_ID,
  getAppliedRateCardPhaseRowTestId,
} from '../AppliedRateCardPhasesTable'
import { AppliedRateCardDetailsData } from '../types'
import {
  RATE_PHASE_ACTION_COPY_TEST_ID,
  RATE_PHASE_ACTION_DELETE_TEST_ID,
  RATE_PHASE_ACTION_EDIT_TEST_ID,
  RATE_PHASE_ACTION_RESET_TEST_ID,
} from '../useRatePhaseActions'

// Every test mounts the header and the whole overview, so the default 5s budget is tight.
jest.setTimeout(15000)

const mockOpenRatePhaseDrawer = jest.fn()
const mockOpenRemoveDialog = jest.fn()
const mockOpenContractUnitsDrawer = jest.fn()

jest.mock('~/components/appliedRateCards/drawers/contractUnits/useContractUnitsDrawer', () => ({
  useContractUnitsDrawer: () => ({ openDrawer: mockOpenContractUnitsDrawer }),
}))
const mockOpenEditUnitsDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

jest.mock('~/components/appliedRateCards/drawers/ratePhase/useRatePhaseDrawer', () => ({
  useRatePhaseDrawer: () => ({ openDrawer: mockOpenRatePhaseDrawer }),
}))

jest.mock('~/components/appliedRateCards/dialogs/useDeleteRatePhaseDialog', () => ({
  useDeleteRatePhaseDialog: () => ({ openDeleteRatePhaseDialog: jest.fn() }),
}))

jest.mock('~/components/appliedRateCards/dialogs/useResetRatePhaseOverrideDialog', () => ({
  useResetRatePhaseOverrideDialog: () => ({ openResetRatePhaseOverrideDialog: jest.fn() }),
}))

jest.mock('~/components/appliedRateCards/dialogs/useRemoveAppliedRateCardDialog', () => ({
  useRemoveAppliedRateCardDialog: () => ({
    openRemoveAppliedRateCardDialog: mockOpenRemoveDialog,
  }),
}))

jest.mock('~/components/appliedRateCards/dialogs/useEditAppliedRateCardUnitsDialog', () => ({
  useEditAppliedRateCardUnitsDialog: () => ({
    openEditAppliedRateCardUnitsDialog: mockOpenEditUnitsDialog,
  }),
}))

let mockCanCopyToProduction = true
const mockCopyToProduction = jest.fn()

jest.mock('~/components/sandbox/useCopyToProduction', () => ({
  ...jest.requireActual('~/components/sandbox/useCopyToProduction'),
  useCopyToProduction: () => ({
    canCopyToProduction: mockCanCopyToProduction,
    copyToProduction: mockCopyToProduction,
  }),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, values?: { units?: number; date?: string }) =>
      values?.date ? `${values.units} on ${values.date}` : key,
  }),
}))

const PLAN_DATA: AppliedRateCardDetailsData = {
  context: 'plan',
  parent: { id: CATALOG_PLAN_ID, name: 'Enterprise plan', isLocked: false },
  appliedRateCard: buildPlanAppliedRateCard(),
}

const CONTRACT_DATA: AppliedRateCardDetailsData = {
  context: 'contract',
  parent: { id: CONTRACT_ID, name: 'Acme contract', isLocked: false },
  appliedRateCard: buildContractAppliedRateCard(),
}

const withLockedParent = (data: AppliedRateCardDetailsData): AppliedRateCardDetailsData => ({
  ...data,
  parent: { ...data.parent, isLocked: true },
})

type ViewProps = ComponentProps<typeof AppliedRateCardDetailsView>

const ViewWithHeader = (props: ViewProps): JSX.Element => (
  <>
    <MainHeader />
    <AppliedRateCardDetailsView {...props} />
  </>
)

const getLoadedViewProps = (data: AppliedRateCardDetailsData): ViewProps => ({
  context: data.context,
  data,
  loading: false,
  hasError: false,
})

const renderWithHeader = (props: ViewProps): ReturnType<typeof rtlRender> =>
  rtlRender(<ViewWithHeader {...props} />, {
    wrapper: ({ children }) => <AllTheProviders>{children}</AllTheProviders>,
  })

const renderView = (data: AppliedRateCardDetailsData): ReturnType<typeof rtlRender> =>
  renderWithHeader(getLoadedViewProps(data))

const getBreadcrumbLinks = (): HTMLElement[] =>
  within(screen.getAllByTestId(BREADCRUMB_NAV_TEST_ID)[0]).getAllByRole('link')

const openActions = async (): Promise<void> => {
  await userEvent.click(
    (await screen.findAllByTestId(APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID))[0],
  )
}

describe('AppliedRateCardDetailsView', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
    mockCanCopyToProduction = true
    window.history.pushState({}, '', '/')
  })

  describe('GIVEN copy to production', () => {
    it('WHEN the member can copy items THEN the action copies the plan rate card to production', async () => {
      renderView(PLAN_DATA)

      await openActions()
      await userEvent.click(screen.getByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID))

      expect(mockCopyToProduction).toHaveBeenCalledWith({
        itemType: CopyToProductionItemTypeEnum.PlanRateCard,
        id: APPLIED_RATE_CARD_ID,
        code: PLAN_DATA.appliedRateCard.rateCard.code,
      })
    })

    it('WHEN the member cannot copy items THEN the action is not offered', async () => {
      mockCanCopyToProduction = false
      renderView(PLAN_DATA)

      await openActions()

      expect(screen.queryByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID)).not.toBeInTheDocument()
    })

    it('WHEN the card belongs to a contract THEN the action is not offered', async () => {
      renderView(CONTRACT_DATA)

      await openActions()

      expect(screen.queryByTestId(COPY_TO_PRODUCTION_ACTION_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a plan card', () => {
    it('THEN shows relations, rate card name and code, units, and no effective date', async () => {
      renderView({
        ...PLAN_DATA,
        appliedRateCard: buildPlanAppliedRateCard({ product: FIXED_PRODUCT }),
      })

      const relations = await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_RELATIONS_TEST_ID)

      expect(relations).toHaveTextContent('Platform')
      expect(relations).toHaveTextContent('API calls')
      expect(relations).toHaveTextContent('EU region')
      expect(screen.getByTestId(APPLIED_RATE_CARD_OVERVIEW_NAME_TEST_ID)).toHaveTextContent(
        'Standard rate card',
      )
      expect(screen.getByTestId(APPLIED_RATE_CARD_OVERVIEW_CODE_TEST_ID)).toHaveTextContent(
        'standard_rate_card',
      )
      expect(screen.getByTestId(APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID)).toHaveTextContent(/^12$/)
      expect(
        screen.queryByTestId(APPLIED_RATE_CARD_OVERVIEW_EFFECTIVE_DATE_TEST_ID),
      ).not.toBeInTheDocument()
      expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID)).toBeVisible()
    })

    it('THEN shows the card in the header and links the parent crumb to its rate cards section', async () => {
      renderView(PLAN_DATA)

      await waitFor(() =>
        expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
          'Standard rate card',
        ),
      )
      expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent(
        'standard_rate_card',
      )

      const crumbLinks = getBreadcrumbLinks()

      expect(crumbLinks.map((link) => link.getAttribute('href'))).toEqual([
        '/plan-pricing',
        `/plan-pricing/${CATALOG_PLAN_ID}/overview/rate-cards`,
      ])
      expect(crumbLinks[1]).toHaveTextContent('Enterprise plan')
    })

    it('THEN links each phase row to its phase page', async () => {
      renderView(PLAN_DATA)

      const row = await screen.findByTestId(getAppliedRateCardPhaseRowTestId(1))

      expect(within(row).getByRole('link', { name: 'Ramp up' })).toHaveAttribute(
        'href',
        `/plan-pricing/${CATALOG_PLAN_ID}/rate-cards/${APPLIED_RATE_CARD_ID}/phases/${FINITE_PHASE.id}`,
      )
    })

    it.each([
      [ContractAppliedRateCardBillingScopeEnum.Cycle, 'text_1796834306513n9xhf4emuvk'],
      [ContractAppliedRateCardBillingScopeEnum.Segment, 'text_17968343065132jeccl75xtb'],
    ])('GIVEN the %s billing scope THEN shows it', async (billingScope, labelKey) => {
      renderView({
        ...PLAN_DATA,
        appliedRateCard: buildPlanAppliedRateCard({ billingScope }),
      })

      expect(
        await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_BILLING_SCOPE_TEST_ID),
      ).toHaveTextContent(labelKey)
    })

    it('GIVEN a billing scope the front does not know yet THEN shows a dash', async () => {
      renderView({
        ...PLAN_DATA,
        appliedRateCard: buildPlanAppliedRateCard({
          billingScope: 'unknown_scope' as ContractAppliedRateCardBillingScopeEnum,
        }),
      })

      expect(
        await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_BILLING_SCOPE_TEST_ID),
      ).toHaveTextContent(/^-$/)
    })

    it('GIVEN no units THEN shows a dash', async () => {
      renderView({
        ...PLAN_DATA,
        appliedRateCard: buildPlanAppliedRateCard({ units: null, product: FIXED_PRODUCT }),
      })

      expect(await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID)).toHaveTextContent(
        /^-$/,
      )
    })

    it('GIVEN a metered product THEN the units row does not render at all', async () => {
      renderView(PLAN_DATA)

      await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_TEST_ID)
      expect(screen.queryByTestId(APPLIED_RATE_CARD_OVERVIEW_UNITS_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a contract card', () => {
    it('THEN also shows the effective date, as a calendar day in UTC', async () => {
      renderView(CONTRACT_DATA)

      expect(
        await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_EFFECTIVE_DATE_TEST_ID),
      ).toHaveTextContent('Mar 1, 2026')

      const crumbLinks = getBreadcrumbLinks()

      expect(crumbLinks.map((link) => link.getAttribute('href'))).toEqual([
        '/contracts',
        `/contracts/${CONTRACT_ID}/overview/rate-cards`,
      ])
      expect(crumbLinks[1]).toHaveTextContent('Acme contract')
    })
  })

  describe('GIVEN an unlocked parent', () => {
    describe('WHEN "Create a rate phase" is used', () => {
      it('THEN opens the phase drawer in create mode for this card', async () => {
        renderView(PLAN_DATA)

        await openActions()
        await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID))

        expect(mockOpenRatePhaseDrawer).toHaveBeenCalledWith(
          expect.objectContaining({
            context: 'plan',
            mode: 'create',
            planAppliedRateCardId: APPLIED_RATE_CARD_ID,
          }),
        )
      })
    })

    describe('WHEN "Remove rate card" succeeds', () => {
      it('THEN returns to the parent rate cards section', async () => {
        renderView(CONTRACT_DATA)

        await openActions()
        await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_REMOVE_TEST_ID))

        expect(mockOpenRemoveDialog).toHaveBeenCalledWith(
          expect.objectContaining({
            context: 'contract',
            id: APPLIED_RATE_CARD_ID,
            rateCardName: 'Standard rate card',
          }),
        )

        mockOpenRemoveDialog.mock.calls[0][0].onRemoved()

        expect(testMockNavigateFn).toHaveBeenCalledWith(
          `/contracts/${CONTRACT_ID}/overview/rate-cards`,
        )
      })
    })
  })

  describe('GIVEN a fixed product', () => {
    const FIXED_PLAN_DATA: AppliedRateCardDetailsData = {
      ...PLAN_DATA,
      appliedRateCard: buildPlanAppliedRateCard({ product: FIXED_PRODUCT }),
    }

    describe('WHEN "Edit units" is used', () => {
      it('THEN opens the units dialog seeded with the applied value', async () => {
        renderView(FIXED_PLAN_DATA)

        await openActions()
        await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID))

        expect(mockOpenEditUnitsDialog).toHaveBeenCalledWith({
          context: 'plan',
          appliedRateCardId: APPLIED_RATE_CARD_ID,
          units: 12,
        })
      })
    })

    it('opens the active contract editor and shows the scheduled units in the customer timezone', async () => {
      const fixture = buildContractAppliedRateCard()
      const card = buildContractAppliedRateCard({
        product: FIXED_PRODUCT,
        scheduledUnits: 0,
        scheduledUnitsEffectiveAt: '2027-01-31T23:00:00Z',
        contract: {
          ...fixture.contract,
          status: ContractStatusEnum.Active,
          customer: {
            ...fixture.contract.customer,
            applicableTimezone: TimezoneEnum.TzEuropeParis,
          },
        },
      })

      renderView({
        ...CONTRACT_DATA,
        parent: { ...CONTRACT_DATA.parent, isLocked: true },
        appliedRateCard: card,
      })
      expect(await screen.findByText(/0 on .*Feb.*1|0 on .*1.*Feb/)).toBeVisible()
      await userEvent.click(screen.getByRole('button', { name: 'text_17950691724841bhd45g69u8' }))
      expect(mockOpenContractUnitsDrawer).toHaveBeenCalledWith(card)
      mockOpenContractUnitsDrawer.mockClear()

      await openActions()
      expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID)).toBeDisabled()
      await userEvent.click(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID))
      expect(mockOpenContractUnitsDrawer).toHaveBeenCalledWith(card)
    })

    describe('WHEN the parent is locked', () => {
      it('THEN "Edit units" is disabled', async () => {
        renderView(withLockedParent(FIXED_PLAN_DATA))

        await openActions()

        expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID)).toBeDisabled()
      })
    })

    describe('WHEN the user cannot update the parent', () => {
      it('THEN "Edit units" is not offered', async () => {
        mockHasPermissions.mockImplementation(
          (permissions: string[]) => !permissions.includes('plansUpdate'),
        )
        mockCanCopyToProduction = false

        renderView(FIXED_PLAN_DATA)

        await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_TEST_ID)

        expect(
          screen.queryByTestId(APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID),
        ).not.toBeInTheDocument()
        expect(
          screen.queryByTestId(APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID),
        ).not.toBeInTheDocument()
      })
    })
  })

  describe('GIVEN a metered product', () => {
    it('THEN "Edit units" is not offered', async () => {
      renderView(PLAN_DATA)

      await openActions()

      expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID)).toBeVisible()
      expect(
        screen.queryByTestId(APPLIED_RATE_CARD_DETAILS_EDIT_UNITS_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a locked parent', () => {
    it('THEN create and remove are disabled', async () => {
      renderView(withLockedParent(PLAN_DATA))

      expect(await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_ADD_PHASE_TEST_ID)).toBeDisabled()

      await openActions()

      expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_CREATE_PHASE_TEST_ID)).toBeDisabled()
      expect(screen.getByTestId(APPLIED_RATE_CARD_DETAILS_REMOVE_TEST_ID)).toBeDisabled()
    })

    it('THEN the phase row menu disables edit and delete, and leaves copy enabled', async () => {
      renderView(withLockedParent(PLAN_DATA))

      const row = await screen.findByTestId(getAppliedRateCardPhaseRowTestId(1))

      await userEvent.click(within(row).getByTestId(OPEN_ACTION_BUTTON_TEST_ID))

      expect(screen.getByTestId(RATE_PHASE_ACTION_COPY_TEST_ID)).not.toBeDisabled()
      expect(screen.getByTestId(RATE_PHASE_ACTION_EDIT_TEST_ID)).toBeDisabled()
      expect(screen.queryByTestId(RATE_PHASE_ACTION_RESET_TEST_ID)).not.toBeInTheDocument()
      expect(screen.getByTestId(RATE_PHASE_ACTION_DELETE_TEST_ID)).toBeDisabled()
    })
  })

  describe('GIVEN no update permission', () => {
    it('THEN create and remove are hidden', async () => {
      mockHasPermissions.mockImplementation(
        (permissions: string[]) => !permissions.includes('plansUpdate'),
      )
      // Only admins copy to production, and an admin can update plans.
      mockCanCopyToProduction = false

      renderView(PLAN_DATA)

      await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_TEST_ID)

      expect(
        screen.queryByTestId(APPLIED_RATE_CARD_OVERVIEW_ADD_PHASE_TEST_ID),
      ).not.toBeInTheDocument()
      expect(
        screen.queryByTestId(APPLIED_RATE_CARD_DETAILS_ACTIONS_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN no premium', () => {
    it('THEN the activity logs tab is hidden', async () => {
      mockIsPremium = false

      renderView(PLAN_DATA)

      expect(
        await screen.findByTestId(APPLIED_RATE_CARD_DETAILS_OVERVIEW_TAB_TEST_ID),
      ).toBeVisible()
      expect(
        screen.queryByTestId(APPLIED_RATE_CARD_DETAILS_ACTIVITY_LOGS_TAB_TEST_ID),
      ).not.toBeInTheDocument()
    })
  })

  describe('GIVEN a URL tab that is not a known tab', () => {
    // `/rate-cards/:id/phases` (no phase id) matches the `/:tab` route with tab=phases.
    it('THEN renders the overview tab', async () => {
      window.history.pushState(
        {},
        '',
        `/plan-pricing/${CATALOG_PLAN_ID}/rate-cards/${APPLIED_RATE_CARD_ID}/phases`,
      )

      renderView(PLAN_DATA)

      expect(await screen.findByTestId(APPLIED_RATE_CARD_OVERVIEW_TEST_ID)).toBeInTheDocument()
    })
  })

  describe.each([
    { context: 'plan' as const, rootPath: '/plan-pricing' },
    { context: 'contract' as const, rootPath: '/contracts' },
  ])('GIVEN a $context card that is still loading', ({ context, rootPath }) => {
    it('THEN keeps the root crumb and skeletons the parent crumb, with no error', async () => {
      renderWithHeader({ context, data: undefined, loading: true, hasError: false })

      await waitFor(() =>
        expect(getBreadcrumbLinks().map((link) => link.getAttribute('href'))).toEqual([rootPath]),
      )
      expect(screen.getAllByTestId(BREADCRUMB_NAV_TEST_ID)[0]).toHaveTextContent(
        'text_17902866782060xpq8p9bh3a',
      )
      expect(screen.queryByTestId(GENERIC_PLACEHOLDER_TEST_ID)).not.toBeInTheDocument()
    })
  })

  describe('GIVEN the card failed to load with an error other than not found', () => {
    it('THEN shows the error state under the root crumb', async () => {
      renderWithHeader({ context: 'plan', data: undefined, loading: false, hasError: true })

      expect(await screen.findByTestId(GENERIC_PLACEHOLDER_TEST_ID)).toBeInTheDocument()
      expect(getBreadcrumbLinks().map((link) => link.getAttribute('href'))).toEqual([
        '/plan-pricing',
      ])
    })
  })

  describe('GIVEN the card is refetched with a renamed phase', () => {
    // The header only re-pushes its tabs when the snapshot key moves, so a key missing the
    // phase fields would keep showing the old name.
    it('THEN the phases table shows the new name', async () => {
      const { rerender } = renderView(PLAN_DATA)

      const row = await screen.findByTestId(getAppliedRateCardPhaseRowTestId(1))

      expect(within(row).getByTestId(APPLIED_RATE_CARD_PHASE_NAME_TEST_ID)).toHaveTextContent(
        'Ramp up',
      )

      rerender(
        <ViewWithHeader
          {...getLoadedViewProps({
            ...PLAN_DATA,
            appliedRateCard: buildPlanAppliedRateCard({
              ratePhases: [{ ...FINITE_PHASE, name: 'Warm up' }, FOREVER_PHASE],
            }),
          })}
        />,
      )

      await waitFor(() =>
        expect(
          within(screen.getByTestId(getAppliedRateCardPhaseRowTestId(1))).getByTestId(
            APPLIED_RATE_CARD_PHASE_NAME_TEST_ID,
          ),
        ).toHaveTextContent('Warm up'),
      )
    })
  })
})
