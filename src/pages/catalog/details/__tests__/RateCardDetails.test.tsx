import { act, render as rtlRender, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MainHeader } from '~/components/MainHeader/MainHeader'
import {
  ENTITY_SECTION_METADATA_TEST_ID,
  ENTITY_SECTION_VIEW_NAME_TEST_ID,
} from '~/components/MainHeader/mainHeaderTestIds'
import { GetRateCardForDetailsDocument, RateCardBillingTimingEnum } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import RateCardDetails, {
  buildRateCardSnapshotKey,
  RATE_CARD_DETAILS_ACTIONS_TEST_ID,
  RATE_CARD_DETAILS_CREATE_RATE_TEST_ID,
  RATE_CARD_DETAILS_DELETE_TEST_ID,
  RATE_CARD_DETAILS_EDIT_TEST_ID,
} from '../RateCardDetails'

const mockOpenEditRateCardDrawer = jest.fn()
const mockOpenRateDrawer = jest.fn()
const mockOpenDeleteRateCardDialog = jest.fn()
const mockHasPermissions = jest.fn()
let mockIsPremium = true

jest.mock('~/pages/catalog/drawers/rateCard/useRateCardDrawer', () => ({
  useRateCardDrawer: () => ({ openDrawer: mockOpenEditRateCardDrawer }),
}))

jest.mock('~/pages/catalog/drawers/rateCardRate/useRateCardRateDrawer', () => ({
  useRateCardRateDrawer: () => ({ openDrawer: mockOpenRateDrawer }),
}))

jest.mock('~/pages/catalog/dialogs/useDeleteRateCardDialog', () => ({
  useDeleteRateCardDialog: () => ({
    openDeleteRateCardDialog: mockOpenDeleteRateCardDialog,
  }),
}))

jest.mock('../RateCardDetailsOverview', () => ({
  __esModule: true,
  default: () => null,
}))

jest.mock('../RateCardActivityLogs', () => ({
  __esModule: true,
  default: () => null,
}))

const mockCatalogPlansTabListProps = jest.fn()

// CatalogPlansTabList pulls in useCatalogPlanTableActions -> useCatalogPlanDrawer ->
// BaseDrawer, which crashes Jest on drawerStack's relative import; stub it out
// (capture the props so the scope wiring can still be asserted).
jest.mock('../CatalogPlansTabList', () => ({
  __esModule: true,
  default: (props: Record<string, unknown>) => {
    mockCatalogPlansTabListProps(props)
    return null
  },
}))

// The tab mounts on the card id alone and receives the card once its query resolves.
jest.mock('../RateCardRatesTab', () => ({
  __esModule: true,
  default: ({ rateCardId, rateCard }: { rateCardId: string; rateCard?: { id: string } | null }) => (
    <div data-test="rates-tab">{rateCard ? rateCard.id : `loading:${rateCardId}`}</div>
  ),
}))

jest.mock('~/hooks/usePermissions', () => ({
  usePermissions: () => ({ hasPermissions: mockHasPermissions }),
}))

jest.mock('~/hooks/useCurrentUser', () => ({
  useCurrentUser: () => ({ isPremium: mockIsPremium }),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

const rateCardFixture = {
  __typename: 'RateCard',
  id: 'rc-1',
  name: 'Standard rate card',
  code: 'standard_rate_card',
  description: 'The standard rate card',
  currency: 'USD',
  appliedPricingUnitCode: null,
  billingTiming: RateCardBillingTimingEnum.Arrears,
  displayOnInvoice: true,
  regroupPaidFees: null,
  proration: false,
  attachedToPlanOrSubscription: false,
  attachedToSubscriptions: false,
  ratesCount: 0,
  taxes: [],
  product: {
    __typename: 'Product',
    id: 'pitem-1',
    name: 'Seats',
    code: 'seats',
    productType: 'metered',
    billableMetric: {
      __typename: 'BillableMetric',
      id: 'bm-1',
      name: 'Seats used',
      code: 'seats_used',
      aggregationType: 'count_agg',
      recurring: false,
    },
  },
  productFilter: null,
  activeRate: null,
}

const detailsQueryMock = {
  request: { query: GetRateCardForDetailsDocument, variables: { id: 'rc-1' } },
  result: { data: { rateCard: rateCardFixture } },
}

const RateCardDetailsWithHeader = () => (
  <>
    <MainHeader />
    <RateCardDetails />
  </>
)

// forceTypenames + __typename in the fixture: the query spreads fragments, and
// the cache only writes fragment fields when it can match the typename.
const renderPage = () =>
  rtlRender(<RateCardDetailsWithHeader />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[detailsQueryMock]}
        useParams={{ rateCardId: 'rc-1', tab: 'overview' }}
      >
        {children}
      </AllTheProviders>
    ),
  })

describe('RateCardDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockHasPermissions.mockReturnValue(true)
    mockIsPremium = true
    window.history.pushState({}, '', '/')
  })

  it('displays the rate card name and code in the header once loaded', async () => {
    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
        'Standard rate card',
      )
    })
    expect(screen.getAllByTestId(ENTITY_SECTION_METADATA_TEST_ID)[0]).toHaveTextContent(
      'standard_rate_card',
    )
  })

  it('renders the catalog breadcrumb link and the static grey rate card crumb', async () => {
    await act(() => renderPage())

    const catalogCrumb = await screen.findByRole('link', {
      name: 'text_1783019143196z1oi70j03vt',
    })

    expect(catalogCrumb).toHaveAttribute('href', '/product-catalog/rate-cards')
  })

  it('shows the overview, rates, plans and activity logs tabs', async () => {
    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1784930705742tg0kbcsak2v')).toBeInTheDocument()
    expect(screen.getByText('text_62442e40cea25600b0b6d85a')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('shows the activity logs tab when premium and permitted', async () => {
    mockIsPremium = true
    mockHasPermissions.mockReturnValue(true)

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.getByText('text_1747314141347qq6rasuxisl')).toBeInTheDocument()
  })

  it('hides the activity logs tab without premium', async () => {
    mockIsPremium = false

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_1747314141347qq6rasuxisl')).not.toBeInTheDocument()
  })

  it('hides the activity logs tab without the auditLogsView permission', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: string[]) => !permissions.includes('auditLogsView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_1747314141347qq6rasuxisl')).not.toBeInTheDocument()
  })

  it('hides the plans tab without the plansView permission', async () => {
    mockHasPermissions.mockImplementation(
      (permissions: string[]) => !permissions.includes('plansView'),
    )

    await act(() => renderPage())

    expect(await screen.findByText('text_628cf761cbe6820138b8f2e4')).toBeInTheDocument()
    expect(screen.queryByText('text_62442e40cea25600b0b6d85a')).not.toBeInTheDocument()
  })

  it('renders the rates list with the loaded rate card when that tab is active', async () => {
    window.history.pushState({}, '', '/product-catalog/rate-cards/rc-1/rates')

    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getByTestId('rates-tab')).toHaveTextContent('rc-1')
    })
  })

  it('renders CatalogPlansTabList scoped to this rate card when that tab is active', async () => {
    window.history.pushState({}, '', '/product-catalog/rate-cards/rc-1/plans')

    await act(() => renderPage())

    await waitFor(() => {
      expect(mockCatalogPlansTabListProps).toHaveBeenCalledWith({
        scope: { rateCardId: 'rc-1' },
      })
    })
  })

  it('opens the edit drawer with the loaded rate card from the actions dropdown', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId(RATE_CARD_DETAILS_ACTIONS_TEST_ID))[0])
    await userEvent.click(screen.getByTestId(RATE_CARD_DETAILS_EDIT_TEST_ID))

    expect(mockOpenEditRateCardDrawer).toHaveBeenCalledWith(
      expect.objectContaining({
        rateCard: expect.objectContaining({ id: 'rc-1', code: 'standard_rate_card' }),
      }),
    )
  })

  it('opens the create rate drawer with the loaded card between edit and delete', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId(RATE_CARD_DETAILS_ACTIONS_TEST_ID))[0])

    const editAction = screen.getByTestId(RATE_CARD_DETAILS_EDIT_TEST_ID)
    const createAction = screen.getByTestId(RATE_CARD_DETAILS_CREATE_RATE_TEST_ID)
    const deleteAction = screen.getByTestId(RATE_CARD_DETAILS_DELETE_TEST_ID)

    expect(createAction).toHaveTextContent('text_1787737220227lhrw4x3r4h8')
    expect(editAction.compareDocumentPosition(createAction)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(createAction.compareDocumentPosition(deleteAction)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    )

    await userEvent.click(createAction)

    expect(mockOpenRateDrawer).toHaveBeenCalledWith({
      rateCard: expect.objectContaining({ id: 'rc-1', code: 'standard_rate_card' }),
    })
  })

  it('opens the delete dialog whose callback navigates back to the rate cards list', async () => {
    await act(() => renderPage())

    await userEvent.click((await screen.findAllByTestId(RATE_CARD_DETAILS_ACTIONS_TEST_ID))[0])
    await userEvent.click(screen.getByTestId(RATE_CARD_DETAILS_DELETE_TEST_ID))

    expect(mockOpenDeleteRateCardDialog).toHaveBeenCalledWith(
      expect.objectContaining({
        rateCard: expect.objectContaining({ id: 'rc-1' }),
      }),
    )

    const { callback } = mockOpenDeleteRateCardDialog.mock.calls[0][0]

    callback()

    expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/rate-cards')
  })

  it('hides the whole actions dropdown without the update and delete permissions', async () => {
    mockHasPermissions.mockReturnValue(false)

    await act(() => renderPage())

    await waitFor(() => {
      expect(screen.getAllByTestId(ENTITY_SECTION_VIEW_NAME_TEST_ID)[0]).toHaveTextContent(
        'Standard rate card',
      )
    })
    expect(screen.queryByTestId(RATE_CARD_DETAILS_ACTIONS_TEST_ID)).not.toBeInTheDocument()
  })

  it('redirects to the rate cards list when the rate card is not found', async () => {
    const notFoundMock = {
      request: { query: GetRateCardForDetailsDocument, variables: { id: 'rc-1' } },
      result: {
        errors: [
          {
            message: 'Resource not found',
            extensions: { code: 'not_found' },
          },
        ],
      },
    }

    await act(() =>
      rtlRender(<RateCardDetailsWithHeader />, {
        wrapper: ({ children }) => (
          <AllTheProviders
            forceTypenames
            mocks={[notFoundMock]}
            useParams={{ rateCardId: 'rc-1', tab: 'overview' }}
          >
            {children}
          </AllTheProviders>
        ),
      }),
    )

    await waitFor(() => {
      expect(testMockNavigateFn).toHaveBeenCalledWith('/product-catalog/rate-cards', {
        replace: true,
      })
    })
  })
})

describe('buildRateCardSnapshotKey', () => {
  type SnapshotArg = Parameters<typeof buildRateCardSnapshotKey>[0]

  const rateCard = rateCardFixture as unknown as NonNullable<SnapshotArg>

  describe('GIVEN two rate cards differing only in one mutable field', () => {
    describe('WHEN their snapshot keys are compared', () => {
      it.each([
        ['the code', { code: 'renamed_rate_card' }],
        ['the rate count', { ratesCount: 1 }],
        ['the description', { description: 'Another description' }],
        ['the attachment', { attachedToPlanOrSubscription: true }],
      ])('THEN %s changes the key', (_, override) => {
        expect(buildRateCardSnapshotKey(rateCard)).not.toBe(
          buildRateCardSnapshotKey({ ...rateCard, ...override }),
        )
      })
    })
  })

  describe('GIVEN the very same rate card', () => {
    describe('WHEN the snapshot keys are compared', () => {
      it('THEN the key is stable, so the header is not re-pushed on every render', () => {
        expect(buildRateCardSnapshotKey(rateCard)).toBe(buildRateCardSnapshotKey(rateCard))
      })
    })
  })
})
