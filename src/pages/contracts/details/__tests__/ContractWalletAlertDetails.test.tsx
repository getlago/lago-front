import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { buildWalletAlert } from '~/components/catalogWallets/walletAlerts/__tests__/fixtures'
import { WalletAlertDetailsView } from '~/components/catalogWallets/walletAlerts/details/WalletAlertDetailsView'
import { addToast } from '~/core/apolloClient'
import {
  ContractStatusEnum,
  CurrencyEnum,
  GetContractWalletAlertForDetailsDocument,
} from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import ContractWalletAlertDetails from '../ContractWalletAlertDetails'

const mockView = jest.fn<JSX.Element, [ComponentProps<typeof WalletAlertDetailsView>]>(() => (
  <div />
))

jest.mock('~/components/catalogWallets/walletAlerts/details/WalletAlertDetailsView', () => ({
  WalletAlertDetailsView: (props: ComponentProps<typeof WalletAlertDetailsView>) => mockView(props),
}))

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

const buildMock = (
  overrides: Record<string, unknown> = {},
  errors?: Array<{ message: string; extensions: { code: string } }>,
): MockedResponse => ({
  request: {
    query: GetContractWalletAlertForDetailsDocument,
    variables: {
      alertId: 'alert-1',
      walletId: 'wallet-1',
      contractId: 'contract-1',
    },
  },
  result: {
    data: {
      contractWalletAlert: buildWalletAlert(),
      contractWallet: buildWallet(),
      contract: { __typename: 'Contract', id: 'contract-1' },
      ...overrides,
    },
    ...(errors && { errors }),
  },
})

const renderPage = async (mock: MockedResponse): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<ContractWalletAlertDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[mock]}
        useParams={{
          id: 'contract-1',
          walletId: 'wallet-1',
          alertId: 'alert-1',
        }}
      >
        {children}
      </AllTheProviders>
    ),
  })

  await act(async () => undefined)

  return result
}

const getLastProps = (): ComponentProps<typeof WalletAlertDetailsView> | undefined =>
  mockView.mock.calls.at(-1)?.[0]

describe('ContractWalletAlertDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an alert of the URL wallet', () => {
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
          alert: expect.objectContaining({ id: 'alert-1' }),
        }),
      )
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN something in the URL does not resolve', () => {
    it.each<[string, Record<string, unknown>, boolean, string]>([
      [
        'the alert is missing',
        { contractWalletAlert: null },
        true,
        `${PARENT_PATH}/wallets/wallet-1/overview/wallet-alerts`,
      ],
      [
        'the alert belongs to another wallet',
        { contractWalletAlert: buildWalletAlert({ walletId: 'other' }) },
        false,
        `${PARENT_PATH}/wallets/wallet-1/overview/wallet-alerts`,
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
        buildMock({ contractWalletAlert: null }, [
          { message: 'Error', extensions: { code: 'internal_error' } },
        ]),
      )

      await waitFor(() => expect(getLastProps()?.hasError).toBe(true))
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })
})
