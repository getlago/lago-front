import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { buildBillingCycleAllocation } from '~/components/catalogWallets/creditAllocations/__tests__/fixtures'
import { CreditAllocationDetailsView } from '~/components/catalogWallets/creditAllocations/details/CreditAllocationDetailsView'
import { addToast } from '~/core/apolloClient'
import {
  ContractStatusEnum,
  CurrencyEnum,
  GetContractWalletCreditAllocationForDetailsDocument,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ContractWalletCreditAllocationDetails from '../ContractWalletCreditAllocationDetails'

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

const PARENT_PATH = '/contracts/contract-1'
const NOT_FOUND_ERROR = { message: 'Resource not found', extensions: { code: 'not_found' } }

const buildWallet = ({
  status = ContractStatusEnum.Active,
  contractId = 'contract-1',
}: { status?: ContractStatusEnum; contractId?: string } = {}): object => ({
  __typename: 'ContractWallet',
  id: 'wallet-1',
  name: 'Prepaid credits',
  code: 'prepaid_credits',
  currency: CurrencyEnum.Eur,
  contract: {
    __typename: 'Contract',
    id: contractId,
    name: 'Acme contract',
    externalId: 'acme',
    status,
    plan: { __typename: 'CatalogPlan', id: 'plan-1', name: 'Startup plan' },
  },
})

const RATE_CARD = {
  __typename: 'ContractAppliedRateCard',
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
    query: GetContractWalletCreditAllocationForDetailsDocument,
    variables: {
      creditAllocationId: 'allocation-1',
      walletId: 'wallet-1',
      contractId: 'contract-1',
      limit: 99999,
    },
  },
  result: {
    data: {
      contractWalletCreditAllocation: buildBillingCycleAllocation(),
      contractWallet: buildWallet(),
      contract: { __typename: 'Contract', id: 'contract-1' },
      contractAppliedRateCards: {
        __typename: 'ContractAppliedRateCardCollection',
        collection: [RATE_CARD],
      },
      ...overrides,
    },
    ...(errors && { errors }),
  },
})

const renderPage = async (mock: MockedResponse): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<ContractWalletCreditAllocationDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[mock]}
        useParams={{
          id: 'contract-1',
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

describe('ContractWalletCreditAllocationDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an allocation of the URL wallet', () => {
    it.each([
      [ContractStatusEnum.Active, false],
      [ContractStatusEnum.Terminated, true],
    ])('WHEN the contract is %s THEN read only should be %s', async (status, isReadOnly) => {
      await renderPage(buildMock({ contractWallet: buildWallet({ status }) }))

      await waitFor(() => expect(getLastProps()?.data).toBeDefined())
      expect(getLastProps()?.data).toEqual(
        expect.objectContaining({
          wallet: {
            owner: 'contract',
            parentId: 'contract-1',
            walletId: 'wallet-1',
            currency: CurrencyEnum.Eur,
          },
          parentName: 'Acme contract',
          walletName: 'Prepaid credits',
          isReadOnly,
          allocation: expect.objectContaining({ id: 'allocation-1' }),
          appliedRateCards: [expect.objectContaining({ id: 'card-1' })],
        }),
      )
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN something in the URL does not resolve', () => {
    it.each<[string, Record<string, unknown>, boolean, string]>([
      [
        'the allocation is missing',
        { contractWalletCreditAllocation: null },
        true,
        `${PARENT_PATH}/wallets/wallet-1/overview/credit-allocation`,
      ],
      [
        'the allocation belongs to another wallet',
        { contractWalletCreditAllocation: buildBillingCycleAllocation({ walletId: 'other' }) },
        false,
        `${PARENT_PATH}/wallets/wallet-1/overview/credit-allocation`,
      ],
      ['the wallet is missing', { contractWallet: null }, true, `${PARENT_PATH}/overview/wallets`],
      [
        'the wallet belongs to another contract',
        { contractWallet: buildWallet({ contractId: 'other' }) },
        false,
        `${PARENT_PATH}/overview/wallets`,
      ],
      ['the contract is missing', { contractWallet: null, contract: null }, true, '/contracts'],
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
        buildMock({ contractWalletCreditAllocation: null }, [
          { message: 'Error', extensions: { code: 'internal_error' } },
        ]),
      )

      await waitFor(() => expect(getLastProps()?.hasError).toBe(true))
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })
})
