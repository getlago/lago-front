import { DefaultOptions } from '@apollo/client'
import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { WALLET_NOT_FOUND_TRANSLATION_KEY } from '~/components/catalogWallets/details/walletDetailsConfig'
import { WalletDetailsView } from '~/components/catalogWallets/details/WalletDetailsView'
import { addToast } from '~/core/apolloClient'
import {
  CatalogPlanForWalletDetailsFragment,
  CurrencyEnum,
  GetPlanWalletForDetailsDocument,
  PlanWalletForDetailsFragment,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import CatalogPlanWalletDetails from '../CatalogPlanWalletDetails'

const mockWalletDetailsView = jest.fn<JSX.Element, [ComponentProps<typeof WalletDetailsView>]>(
  () => <div />,
)

jest.mock('~/components/catalogWallets/details/WalletDetailsView', () => ({
  WalletDetailsView: (props: ComponentProps<typeof WalletDetailsView>) =>
    mockWalletDetailsView(props),
}))

// `drawerStack.ts` reads `import.meta.hot`, which Jest cannot parse: stop before it.
jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const CATALOG_PLAN_ID = 'catalog-plan-1'
const WALLET_ID = 'wallet-1'
const PLAN_WALLETS_PATH = `/plan-pricing/${CATALOG_PLAN_ID}/overview/wallets`

const PLAN_WALLET: PlanWalletForDetailsFragment = {
  __typename: 'PlanWallet',
  id: WALLET_ID,
  name: 'Prepaid credits',
  code: 'prepaid_credits',
  priority: 1,
  currency: CurrencyEnum.Eur,
  taxApplication: WalletTaxApplicationEnum.TaxOnPurchase,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
  metadata: [],
}

const CATALOG_PLAN: CatalogPlanForWalletDetailsFragment = {
  __typename: 'CatalogPlan',
  id: CATALOG_PLAN_ID,
  name: 'Enterprise plan',
  attachedToContracts: true,
}

const QUERY_VARIABLES = { walletId: WALLET_ID, catalogPlanId: CATALOG_PLAN_ID, limit: 99999 }

const detailsQueryMock = ({
  planWallet = PLAN_WALLET,
  catalogPlan = CATALOG_PLAN,
  errorCode,
  delay,
}: {
  planWallet?: PlanWalletForDetailsFragment | null
  catalogPlan?: CatalogPlanForWalletDetailsFragment | null
  errorCode?: string
  delay?: number
} = {}): MockedResponse => ({
  request: { query: GetPlanWalletForDetailsDocument, variables: QUERY_VARIABLES },
  delay,
  result: {
    data: {
      planWallet,
      catalogPlan,
      planAppliedRateCards: { __typename: 'PlanAppliedRateCardCollection', collection: [] },
    },
    ...(errorCode && { errors: [{ message: 'Error', extensions: { code: errorCode } }] }),
  },
})

const errorQueryMock = (code: string): MockedResponse => ({
  request: { query: GetPlanWalletForDetailsDocument, variables: QUERY_VARIABLES },
  result: { errors: [{ message: 'Error', extensions: { code } }] },
})

const renderPage = async (
  mocks: MockedResponse[],
  defaultOptions?: DefaultOptions,
): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<CatalogPlanWalletDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={mocks}
        useParams={{ catalogPlanId: CATALOG_PLAN_ID, walletId: WALLET_ID }}
        defaultOptions={defaultOptions}
      >
        {children}
      </AllTheProviders>
    ),
  })

  await act(async () => undefined)

  return result
}

const getLastViewProps = (): ComponentProps<typeof WalletDetailsView> => {
  const lastCall = mockWalletDetailsView.mock.calls.at(-1)

  if (!lastCall) throw new Error('WalletDetailsView was never rendered')

  return lastCall[0]
}

const expectNotFoundRedirect = async (): Promise<void> => {
  await waitFor(() =>
    expect(testMockNavigateFn).toHaveBeenCalledWith(PLAN_WALLETS_PATH, { replace: true }),
  )
  expect(addToast).toHaveBeenCalledWith({
    severity: 'info',
    translateKey: WALLET_NOT_FOUND_TRANSLATION_KEY,
  })
}

describe('CatalogPlanWalletDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN a wallet of the URL plan', () => {
    describe('WHEN the query resolves', () => {
      it('THEN should pass the normalised plan wallet to the view, with the plan lock', async () => {
        await renderPage([detailsQueryMock()])

        await waitFor(() => expect(getLastViewProps().data).toBeDefined())
        expect(getLastViewProps()).toEqual({
          owner: 'plan',
          loading: false,
          hasError: false,
          data: {
            owner: 'plan',
            parent: { id: CATALOG_PLAN_ID, name: 'Enterprise plan', isLocked: true },
            wallet: expect.objectContaining({ id: WALLET_ID, code: 'prepaid_credits' }),
            appliedRateCards: [],
          },
        })
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the query is still in flight', () => {
      it('THEN should render the loading view without redirecting', async () => {
        await renderPage([detailsQueryMock({ delay: 60_000 })])

        expect(getLastViewProps()).toEqual({
          owner: 'plan',
          data: undefined,
          loading: true,
          hasError: false,
        })
        expect(testMockNavigateFn).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
      })
    })
  })

  describe.each([
    ['the plan is missing', { catalogPlan: null }],
    [
      'the plan is another one than the URL',
      { catalogPlan: { ...CATALOG_PLAN, id: 'other-catalog-plan' } },
    ],
    ['the wallet is missing', { planWallet: null }],
  ])('GIVEN %s', (_, overrides) => {
    it("THEN should redirect to the URL plan's wallets section and render nothing", async () => {
      const { container } = await renderPage([detailsQueryMock(overrides)])

      await expectNotFoundRedirect()
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('GIVEN the wallet does not exist', () => {
    it('THEN should redirect the same way and render nothing', async () => {
      const { container } = await renderPage([errorQueryMock('not_found')])

      await expectNotFoundRedirect()
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('GIVEN the query fails with another error', () => {
    it('THEN should render the error view without redirecting', async () => {
      await renderPage([errorQueryMock('internal_error')])

      await waitFor(() => expect(getLastViewProps().hasError).toBe(true))
      expect(getLastViewProps()).toEqual(
        expect.objectContaining({ data: undefined, loading: false }),
      )
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the query returns partial data with an error other than not found', () => {
    describe('WHEN it resolves under the app error policy', () => {
      it('THEN should render the error view without redirecting', async () => {
        const { container } = await renderPage(
          [detailsQueryMock({ planWallet: null, errorCode: 'internal_error' })],
          { watchQuery: { errorPolicy: 'all' } },
        )

        await waitFor(() => expect(getLastViewProps().hasError).toBe(true))
        expect(getLastViewProps()).toEqual(
          expect.objectContaining({ data: undefined, loading: false }),
        )
        expect(testMockNavigateFn).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
        expect(container).not.toBeEmptyDOMElement()
      })
    })
  })
})
