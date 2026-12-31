import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { buildBillingCycleAllocation } from '~/components/catalogWallets/creditAllocations/__tests__/fixtures'
import { CreditAllocationDetailsView } from '~/components/catalogWallets/creditAllocations/details/CreditAllocationDetailsView'
import { addToast } from '~/core/apolloClient'
import { CurrencyEnum, GetPlanWalletCreditAllocationForDetailsDocument } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import CatalogPlanWalletCreditAllocationDetails from '../CatalogPlanWalletCreditAllocationDetails'

const mockView = jest.fn<JSX.Element, [ComponentProps<typeof CreditAllocationDetailsView>]>(() => (
  <div />
))

jest.mock(
  '~/components/catalogWallets/creditAllocations/details/CreditAllocationDetailsView',
  () => ({
    CreditAllocationDetailsView: (props: ComponentProps<typeof CreditAllocationDetailsView>) =>
      mockView(props),
  }),
)

jest.mock('~/components/drawers/useDrawer', () => ({
  useDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
  useFormDrawer: () => ({ open: jest.fn(), close: jest.fn() }),
}))

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const PARENT_PATH = '/plan-pricing/plan-1'
const NOT_FOUND_ERROR = { message: 'Resource not found', extensions: { code: 'not_found' } }

const buildWallet = (name: string | null = 'Prepaid credits'): object => ({
  __typename: 'PlanWallet',
  id: 'wallet-1',
  name,
  code: 'prepaid_credits',
  currency: CurrencyEnum.Eur,
})

const buildPlan = (attachedToContracts = false): object => ({
  __typename: 'CatalogPlan',
  id: 'plan-1',
  name: 'Startup plan',
  attachedToContracts,
})

const RATE_CARD = {
  __typename: 'PlanAppliedRateCard',
  id: 'card-1',
  createdAt: '2026-01-01T00:00:00Z',
  product: {
    __typename: 'Product',
    id: 'product-1',
    name: 'Storage',
    code: 'storage',
    invoiceDisplayName: null,
  },
  rateCard: { __typename: 'RateCard', id: 'rate-card-1', productFilter: null },
}

const buildMock = (
  overrides: Record<string, unknown> = {},
  errors?: Array<{ message: string; extensions: { code: string } }>,
): MockedResponse => ({
  request: {
    query: GetPlanWalletCreditAllocationForDetailsDocument,
    variables: {
      creditAllocationId: 'allocation-1',
      walletId: 'wallet-1',
      catalogPlanId: 'plan-1',
      limit: 99999,
    },
  },
  result: {
    data: {
      planWalletCreditAllocation: buildBillingCycleAllocation(),
      planWallet: buildWallet(),
      catalogPlan: buildPlan(),
      planAppliedRateCards: {
        __typename: 'PlanAppliedRateCardCollection',
        collection: [RATE_CARD],
      },
      ...overrides,
    },
    ...(errors && { errors }),
  },
})

const renderPage = async (mock: MockedResponse): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<CatalogPlanWalletCreditAllocationDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[mock]}
        useParams={{
          catalogPlanId: 'plan-1',
          walletId: 'wallet-1',
          creditAllocationId: 'allocation-1',
        }}
      >
        {children}
      </AllTheProviders>
    ),
  })

  await act(async () => undefined)

  return result
}

const getLastProps = (): ComponentProps<typeof CreditAllocationDetailsView> | undefined =>
  mockView.mock.calls.at(-1)?.[0]

describe('CatalogPlanWalletCreditAllocationDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an allocation of the URL wallet', () => {
    it.each([true, false])(
      'WHEN the plan attachment to contracts is %s THEN should pass it as the code lock',
      async (attachedToContracts) => {
        await renderPage(buildMock({ catalogPlan: buildPlan(attachedToContracts) }))

        await waitFor(() => expect(getLastProps()?.data).toBeDefined())
        expect(getLastProps()?.data).toEqual(
          expect.objectContaining({
            wallet: {
              owner: 'plan',
              parentId: 'plan-1',
              walletId: 'wallet-1',
              currency: CurrencyEnum.Eur,
              isCodeLocked: attachedToContracts,
            },
            parentName: 'Startup plan',
            walletName: 'Prepaid credits',
            isReadOnly: false,
            allocation: expect.objectContaining({ id: 'allocation-1' }),
            appliedRateCards: [expect.objectContaining({ id: 'card-1' })],
          }),
        )
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      },
    )

    it('WHEN the wallet has no name THEN should fall back to its code', async () => {
      await renderPage(buildMock({ planWallet: buildWallet(null) }))

      await waitFor(() => expect(getLastProps()?.data?.walletName).toBe('prepaid_credits'))
    })
  })

  describe('GIVEN something in the URL does not resolve', () => {
    it.each<[string, Record<string, unknown>, boolean, string]>([
      [
        'the allocation is missing',
        { planWalletCreditAllocation: null },
        true,
        `${PARENT_PATH}/wallets/wallet-1/overview/credit-allocation`,
      ],
      [
        'the allocation belongs to another wallet',
        { planWalletCreditAllocation: buildBillingCycleAllocation({ walletId: 'other' }) },
        false,
        `${PARENT_PATH}/wallets/wallet-1/overview/credit-allocation`,
      ],
      ['the wallet is missing', { planWallet: null }, true, `${PARENT_PATH}/overview/wallets`],
    ])(
      'WHEN %s THEN should redirect with one toast and render nothing',
      async (_, overrides, hasError, redirectTo) => {
        const { container } = await renderPage(
          buildMock(overrides, hasError ? [NOT_FOUND_ERROR] : undefined),
        )

        await waitFor(() =>
          expect(testMockNavigateFn).toHaveBeenCalledWith(redirectTo, { replace: true }),
        )
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(container).toBeEmptyDOMElement()
      },
    )
  })

  describe('GIVEN the query fails with another error', () => {
    it('THEN should render the error view without redirecting', async () => {
      await renderPage(
        buildMock({ planWalletCreditAllocation: null }, [
          { message: 'Error', extensions: { code: 'internal_error' } },
        ]),
      )

      await waitFor(() => expect(getLastProps()?.hasError).toBe(true))
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })
})
