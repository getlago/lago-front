import { type DocumentNode, print } from 'graphql'

import {
  CreateCustomerDocument,
  type CreateCustomerInput,
  type CreateCustomerMutation,
  type CreateCustomerMutationVariables,
  CreatePlanDocument,
  type CreatePlanInput,
  type CreatePlanMutation,
  type CreatePlanMutationVariables,
  CurrencyEnum,
  GetCurrentUserInfosDocument,
  type GetCurrentUserInfosQuery,
  type GetCurrentUserInfosQueryVariables,
  PlanInterval,
  SignupDocument,
  type SignupMutation,
  type SignupMutationVariables,
} from '~/generated/graphql'

export type E2eOrg = {
  email: string
  password: string
  token: string
  organizationId: string
  slug: string
  isPremium: boolean
}

type GraphqlResponseBody<TData> = { data?: TData; errors?: Array<{ message: string }> }

const E2E_PASSWORD = 'E2e-P@ssw0rd'

const uniqueSuffix = (): string => `${Date.now()}-${Math.round(Math.random() * 100000)}`

export const getApiUrl = (): string => Cypress.expose('apiUrl') || 'http://localhost:3000'

const graphqlRequest = <TData extends object, TVariables>(
  document: DocumentNode,
  variables: TVariables,
  headers: Record<string, string> = {},
): Cypress.Chainable<TData> =>
  cy
    .request<GraphqlResponseBody<TData>>({
      method: 'POST',
      url: `${getApiUrl()}/graphql`,
      headers,
      body: { query: print(document), variables },
      log: false,
    })
    .then(({ body }) => {
      if (body.errors?.length || !body.data) {
        throw new Error(`Seed request failed: ${JSON.stringify(body.errors)}`)
      }

      return body.data
    })

const orgHeaders = (org: E2eOrg): Record<string, string> => ({
  authorization: `Bearer ${org.token}`,
  'x-lago-organization': org.organizationId,
})

// One org per spec: a spec owns all of its data, so specs can run in parallel.
export const createOrg = (
  organizationName = `E2E org ${uniqueSuffix()}`,
): Cypress.Chainable<E2eOrg> => {
  const email = `e2e-${uniqueSuffix()}@lago.com`

  return graphqlRequest<SignupMutation, SignupMutationVariables>(SignupDocument, {
    input: { email, password: E2E_PASSWORD, organizationName },
  }).then((signup) => {
    const token = signup.registerUser?.token

    if (!token) throw new Error('registerUser returned no token')

    return graphqlRequest<GetCurrentUserInfosQuery, GetCurrentUserInfosQueryVariables>(
      GetCurrentUserInfosDocument,
      {},
      { authorization: `Bearer ${token}` },
    ).then(({ currentUser }) => {
      const [membership] = currentUser.memberships

      if (!membership) throw new Error(`No membership for ${email}`)

      return {
        email,
        password: E2E_PASSWORD,
        token,
        organizationId: membership.organization.id,
        slug: membership.organization.slug,
        isPremium: currentUser.premium,
      }
    })
  })
}

export const seedCustomer = (
  org: E2eOrg,
  input: Partial<CreateCustomerInput> = {},
): Cypress.Chainable<NonNullable<CreateCustomerMutation['createCustomer']>> => {
  const suffix = uniqueSuffix()

  return graphqlRequest<CreateCustomerMutation, CreateCustomerMutationVariables>(
    CreateCustomerDocument,
    { input: { externalId: `customer-${suffix}`, name: `Customer ${suffix}`, ...input } },
    orgHeaders(org),
  ).then(({ createCustomer }) => {
    if (!createCustomer) throw new Error('createCustomer returned no customer')

    return createCustomer
  })
}

export const seedPlan = (
  org: E2eOrg,
  input: Partial<CreatePlanInput> = {},
): Cypress.Chainable<NonNullable<CreatePlanMutation['createPlan']>> => {
  const suffix = uniqueSuffix()

  return graphqlRequest<CreatePlanMutation, CreatePlanMutationVariables>(
    CreatePlanDocument,
    {
      input: {
        name: `Plan ${suffix}`,
        code: `plan_${suffix}`,
        interval: PlanInterval.Monthly,
        amountCents: '1000',
        amountCurrency: CurrencyEnum.Usd,
        payInAdvance: false,
        charges: [],
        ...input,
      },
    },
    orgHeaders(org),
  ).then(({ createPlan }) => {
    if (!createPlan) throw new Error('createPlan returned no plan')

    return createPlan
  })
}
