import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { WalletDetailsView } from '~/components/catalogWallets/details/WalletDetailsView'
import { addToast } from '~/core/apolloClient'
import {
  ContractStatusEnum,
  ContractWalletForDetailsFragment,
  CurrencyEnum,
  GetContractWalletForDetailsDocument,
  WalletTaxApplicationEnum,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ContractWalletDetails from '../ContractWalletDetails'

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

const CONTRACT_ID = 'contract-1'
const WALLET_ID = 'wallet-1'
const CONTRACT_WALLETS_PATH = `/contracts/${CONTRACT_ID}/overview/wallets`

const buildContractWallet = (
  contractOverrides: Partial<ContractWalletForDetailsFragment['contract']> = {},
): ContractWalletForDetailsFragment => ({
  __typename: 'ContractWallet',
  id: WALLET_ID,
  name: 'Contract credits',
  code: 'contract_credits',
  priority: 1,
  currency: CurrencyEnum.Usd,
  taxApplication: WalletTaxApplicationEnum.TaxOnConsumption,
  topUpMinAmountCents: null,
  topUpMaxAmountCents: null,
  scope: [],
  taxes: [],
  metadata: [],
  contract: {
    __typename: 'Contract',
    id: CONTRACT_ID,
    name: null,
    externalId: 'acme_contract',
    status: ContractStatusEnum.Pending,
    endedAt: null,
    terminatedAt: null,
    plan: { __typename: 'CatalogPlan', id: 'catalog-plan-1', name: 'Enterprise plan' },
    ...contractOverrides,
  },
})

const QUERY_VARIABLES = { walletId: WALLET_ID, contractId: CONTRACT_ID, limit: 99999 }

const EXISTING_CONTRACT = { __typename: 'Contract', id: CONTRACT_ID }

const notFoundError = { message: 'Resource not found', extensions: { code: 'not_found' } }

const detailsQueryMock = ({
  contractWallet = buildContractWallet(),
  contract = EXISTING_CONTRACT,
  withNotFoundError = false,
  delay,
}: {
  contractWallet?: ContractWalletForDetailsFragment | null
  contract?: typeof EXISTING_CONTRACT | null
  withNotFoundError?: boolean
  delay?: number
} = {}): MockedResponse => ({
  request: { query: GetContractWalletForDetailsDocument, variables: QUERY_VARIABLES },
  delay,
  result: {
    data: {
      contractWallet,
      contract,
      contractAppliedRateCards: {
        __typename: 'ContractAppliedRateCardCollection',
        collection: [],
      },
    },
    ...(withNotFoundError && { errors: [notFoundError] }),
  },
})

const errorQueryMock = (code: string): MockedResponse => ({
  request: { query: GetContractWalletForDetailsDocument, variables: QUERY_VARIABLES },
  result: { errors: [{ message: 'Error', extensions: { code } }] },
})

const renderPage = async (mocks: MockedResponse[]): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<ContractWalletDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={mocks}
        useParams={{ id: CONTRACT_ID, walletId: WALLET_ID }}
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
    expect(testMockNavigateFn).toHaveBeenCalledWith(CONTRACT_WALLETS_PATH, { replace: true }),
  )
  expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'info' }))
}

describe('ContractWalletDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN a wallet of the URL contract', () => {
    describe('WHEN the query resolves', () => {
      it('THEN should pass the normalised contract wallet to the view, named after the contract plan', async () => {
        await renderPage([detailsQueryMock()])

        await waitFor(() => expect(getLastViewProps().data).toBeDefined())
        expect(getLastViewProps()).toEqual({
          owner: 'contract',
          loading: false,
          hasError: false,
          data: {
            owner: 'contract',
            parent: { id: CONTRACT_ID, name: 'Enterprise plan', isLocked: false },
            wallet: expect.objectContaining({ id: WALLET_ID, code: 'contract_credits' }),
            appliedRateCards: [],
            isTopUpOpen: false,
          },
        })
        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })
    })

    describe.each([
      ['active without end date', { status: ContractStatusEnum.Active }, true],
      [
        'active with a past end date',
        { status: ContractStatusEnum.Active, endedAt: '2000-01-01T00:00:00Z' },
        false,
      ],
    ])('WHEN the contract is %s', (_, contractOverrides, isTopUpOpen) => {
      it(`THEN should pass isTopUpOpen ${isTopUpOpen} to the view`, async () => {
        await renderPage([
          detailsQueryMock({ contractWallet: buildContractWallet(contractOverrides) }),
        ])

        await waitFor(() => expect(getLastViewProps().data).toBeDefined())
        expect(getLastViewProps().data).toEqual(
          expect.objectContaining({ owner: 'contract', isTopUpOpen }),
        )
      })
    })

    describe.each([ContractStatusEnum.Terminated, ContractStatusEnum.Canceled])(
      'WHEN the contract is %s',
      (status) => {
        it('THEN should pass a locked parent to the view', async () => {
          await renderPage([detailsQueryMock({ contractWallet: buildContractWallet({ status }) })])

          await waitFor(() => expect(getLastViewProps().data?.parent.isLocked).toBe(true))
        })
      },
    )

    describe('WHEN the query is still in flight', () => {
      it('THEN should render the loading view without redirecting', async () => {
        await renderPage([detailsQueryMock({ delay: 60_000 })])

        expect(getLastViewProps()).toEqual({
          owner: 'contract',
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
    ['the wallet belongs to another contract than the URL', buildContractWallet({ id: 'other' })],
    ['the wallet is missing', null],
  ])('GIVEN %s', (_, contractWallet) => {
    it("THEN should redirect to the URL contract's wallets section and render nothing", async () => {
      const { container } = await renderPage([detailsQueryMock({ contractWallet })])

      await expectNotFoundRedirect()
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('GIVEN the contract exists but the wallet does not', () => {
    it('THEN should redirect the same way and render nothing', async () => {
      const { container } = await renderPage([
        detailsQueryMock({ contractWallet: null, withNotFoundError: true }),
      ])

      await expectNotFoundRedirect()
      expect(container).toBeEmptyDOMElement()
    })
  })

  describe('GIVEN the contract does not exist', () => {
    it('THEN should redirect to the contracts list with the contract not found toast and render nothing', async () => {
      const { container } = await renderPage([
        detailsQueryMock({ contractWallet: null, contract: null, withNotFoundError: true }),
      ])

      await waitFor(() =>
        expect(testMockNavigateFn).toHaveBeenCalledWith('/contracts', { replace: true }),
      )
      expect(testMockNavigateFn).not.toHaveBeenCalledWith(CONTRACT_WALLETS_PATH, expect.anything())
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'info' }))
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
})
