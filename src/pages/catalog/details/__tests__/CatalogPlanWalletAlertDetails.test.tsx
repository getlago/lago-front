import { MockedResponse } from '@apollo/client/testing'
import { act, render as rtlRender, waitFor } from '@testing-library/react'
import { ComponentProps } from 'react'

import { buildWalletAlert } from '~/components/catalogWallets/walletAlerts/__tests__/fixtures'
import { WalletAlertDetailsView } from '~/components/catalogWallets/walletAlerts/details/WalletAlertDetailsView'
import { addToast } from '~/core/apolloClient'
import { CurrencyEnum, GetPlanWalletAlertForDetailsDocument } from '~/generated/graphql'
import { AllTheProviders, testMockNavigateFn } from '~/test-utils'

import CatalogPlanWalletAlertDetails from '../CatalogPlanWalletAlertDetails'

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

const PARENT_PATH = '/plan-pricing/plan-1'
const NOT_FOUND_ERROR = { message: 'Resource not found', extensions: { code: 'not_found' } }

const buildWallet = (name: string | null = 'Prepaid credits'): object => ({
  __typename: 'PlanWallet',
  id: 'wallet-1',
  name,
  code: 'prepaid_credits',
  currency: CurrencyEnum.Eur,
})

const PLAN = {
  __typename: 'CatalogPlan',
  id: 'plan-1',
  name: 'Startup plan',
}

const buildMock = (
  overrides: Record<string, unknown> = {},
  errors?: Array<{ message: string; extensions: { code: string } }>,
): MockedResponse => ({
  request: {
    query: GetPlanWalletAlertForDetailsDocument,
    variables: {
      alertId: 'alert-1',
      walletId: 'wallet-1',
      catalogPlanId: 'plan-1',
    },
  },
  result: {
    data: {
      planWalletAlert: buildWalletAlert(),
      planWallet: buildWallet(),
      catalogPlan: PLAN,
      ...overrides,
    },
    ...(errors && { errors }),
  },
})

const renderPage = async (mock: MockedResponse): Promise<ReturnType<typeof rtlRender>> => {
  const result = rtlRender(<CatalogPlanWalletAlertDetails />, {
    wrapper: ({ children }) => (
      <AllTheProviders
        forceTypenames
        mocks={[mock]}
        useParams={{
          catalogPlanId: 'plan-1',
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

describe('CatalogPlanWalletAlertDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an alert of the URL wallet', () => {
    it('THEN should hand it to the view, never read only', async () => {
      await renderPage(buildMock())

      await waitFor(() => expect(getLastProps()?.data).toBeDefined())
      expect(getLastProps()?.data).toEqual({
        wallet: {
          owner: 'plan',
          parentId: 'plan-1',
          walletId: 'wallet-1',
          currency: CurrencyEnum.Eur,
        },
        parentName: 'Startup plan',
        walletName: 'Prepaid credits',
        isReadOnly: false,
        alert: expect.objectContaining({ id: 'alert-1' }),
      })
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })

    it('WHEN the wallet has no name THEN should fall back to its code', async () => {
      await renderPage(buildMock({ planWallet: buildWallet(null) }))

      await waitFor(() => expect(getLastProps()?.data?.walletName).toBe('prepaid_credits'))
    })
  })

  describe('GIVEN something in the URL does not resolve', () => {
    it.each<[string, Record<string, unknown>, boolean, string]>([
      [
        'the alert is missing',
        { planWalletAlert: null },
        true,
        `${PARENT_PATH}/wallets/wallet-1/overview/wallet-alerts`,
      ],
      [
        'the alert belongs to another wallet',
        { planWalletAlert: buildWalletAlert({ walletId: 'other' }) },
        false,
        `${PARENT_PATH}/wallets/wallet-1/overview/wallet-alerts`,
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
        buildMock({ planWalletAlert: null }, [
          { message: 'Error', extensions: { code: 'internal_error' } },
        ]),
      )

      await waitFor(() => expect(getLastProps()?.hasError).toBe(true))
      expect(testMockNavigateFn).not.toHaveBeenCalled()
    })
  })
})
