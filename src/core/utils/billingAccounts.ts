import { envGlobalVar } from '~/core/apolloClient/reactiveVars'
import {
  postToSelfServe,
  requestSelfServe,
  SelfServeApiError,
  SelfServeRequest,
  SelfServeResponse,
  SelfServeService,
} from '~/core/selfServe/client'
import {
  answerFromBillingAccountsFixtures,
  getBillingAccountsFixturesMode,
} from '~/core/utils/billingAccountsFixtures'

const BILLING_ACCOUNTS_PATH = '/api/v1/billing_accounts'

const billingAccountsService = (): SelfServeService => ({
  name: 'billing-accounts',
  baseUrl: envGlobalVar().billingAccountsUrl,
})

const postToBillingAccounts = (path: string, body?: unknown): Promise<unknown> =>
  postToSelfServe(billingAccountsService(), path, body)

export const billingAccountPath = (organizationId: string, subPath = ''): string =>
  `${BILLING_ACCOUNTS_PATH}/${encodeURIComponent(organizationId)}${subPath}`

// The literal NODE_ENV tests below are false in a production build, which drops the fixtures module.
export const requestBillingAccounts = async (
  request: SelfServeRequest,
): Promise<SelfServeResponse> => {
  if (process.env.NODE_ENV === 'development') {
    const fixturesMode = getBillingAccountsFixturesMode()

    if (fixturesMode) return answerFromBillingAccountsFixtures(fixturesMode, request)
  }

  return requestSelfServe(billingAccountsService(), request)
}

export const isBillingAccountsFixturesModeOn = (): boolean =>
  process.env.NODE_ENV === 'development' && getBillingAccountsFixturesMode() !== null

export const getFromBillingAccounts = async (
  path: string,
  query?: Record<string, string | undefined>,
): Promise<unknown> => {
  const response = await requestBillingAccounts({ method: 'GET', path, query })

  return response.body
}

export const putToBillingAccounts = async (path: string, body: unknown): Promise<unknown> => {
  const response = await requestBillingAccounts({ method: 'PUT', path, body })

  return response.body
}

export type BillingAccountCheck = 'found' | 'missing' | 'not_admin'

export const checkBillingAccount = async (organizationId: string): Promise<BillingAccountCheck> => {
  try {
    await getFromBillingAccounts(billingAccountPath(organizationId))

    return 'found'
  } catch (error) {
    if (error instanceof SelfServeApiError && error.code === 'billing_account_not_found') {
      return 'missing'
    }
    if (error instanceof SelfServeApiError && error.code === 'not_organization_admin') {
      return 'not_admin'
    }

    throw error
  }
}

export const startBillingAccount = async ({
  organizationId,
  sandboxOrganizationId,
}: {
  organizationId: string
  sandboxOrganizationId: string
}): Promise<{ checkoutUrl: string | null }> => {
  const body = await postToBillingAccounts(BILLING_ACCOUNTS_PATH, {
    billing_account: {
      organization_id: organizationId,
      sandbox_organization_id: sandboxOrganizationId,
    },
  })
  const checkoutUrl =
    typeof body === 'object' &&
    body !== null &&
    'checkout_url' in body &&
    typeof body.checkout_url === 'string'
      ? body.checkout_url
      : null

  return { checkoutUrl }
}

export const activateBillingAccount = async (
  organizationId: string,
): Promise<{ isActive: boolean }> => {
  const body = await postToBillingAccounts(billingAccountPath(organizationId, '/activate'))
  const isActive =
    typeof body === 'object' &&
    body !== null &&
    'billing_account' in body &&
    typeof body.billing_account === 'object' &&
    body.billing_account !== null &&
    'state' in body.billing_account &&
    body.billing_account.state === 'active'

  return { isActive }
}
