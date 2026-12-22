import { type DocumentNode, print } from 'graphql'

import {
  AggregationTypeEnum,
  ApplyBillingEntityTaxesDocument,
  type ApplyBillingEntityTaxesMutation,
  type ApplyBillingEntityTaxesMutationVariables,
  CreateAddOnDocument,
  type CreateAddOnInput,
  type CreateAddOnMutation,
  type CreateAddOnMutationVariables,
  CreateBillableMetricDocument,
  type CreateBillableMetricInput,
  type CreateBillableMetricMutation,
  type CreateBillableMetricMutationVariables,
  CreateCustomerDocument,
  type CreateCustomerInput,
  type CreateCustomerMutation,
  type CreateCustomerMutationVariables,
  CreatePlanDocument,
  type CreatePlanInput,
  type CreatePlanMutation,
  type CreatePlanMutationVariables,
  CreateTaxDocument,
  type CreateTaxMutation,
  type CreateTaxMutationVariables,
  CurrencyEnum,
  GetBillingEntitiesDocument,
  type GetBillingEntitiesQuery,
  type GetBillingEntitiesQueryVariables,
  GetCurrentUserInfosDocument,
  type GetCurrentUserInfosQuery,
  type GetCurrentUserInfosQueryVariables,
  PlanInterval,
  SignupDocument,
  type SignupMutation,
  type SignupMutationVariables,
  type TaxCreateInput,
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

export const seedTax = (
  org: E2eOrg,
  input: Partial<TaxCreateInput> = {},
): Cypress.Chainable<NonNullable<CreateTaxMutation['createTax']>> => {
  const suffix = uniqueSuffix()

  return graphqlRequest<CreateTaxMutation, CreateTaxMutationVariables>(
    CreateTaxDocument,
    { input: { name: `Tax ${suffix}`, code: `tax_${suffix}`, rate: 10, ...input } },
    orgHeaders(org),
  ).then(({ createTax }) => {
    if (!createTax) throw new Error('createTax returned no tax')

    return createTax
  })
}

export const applyDefaultBillingEntityTaxes = (
  org: E2eOrg,
  taxCodes: string[],
): Cypress.Chainable<ApplyBillingEntityTaxesMutation> =>
  graphqlRequest<GetBillingEntitiesQuery, GetBillingEntitiesQueryVariables>(
    GetBillingEntitiesDocument,
    {},
    orgHeaders(org),
  ).then(({ billingEntities }) => {
    const billingEntity = billingEntities.collection.find(({ isDefault }) => isDefault)

    if (!billingEntity) throw new Error(`No default billing entity in ${org.slug}`)

    return graphqlRequest<
      ApplyBillingEntityTaxesMutation,
      ApplyBillingEntityTaxesMutationVariables
    >(
      ApplyBillingEntityTaxesDocument,
      { input: { billingEntityId: billingEntity.id, taxCodes } },
      orgHeaders(org),
    )
  })

export const seedBillableMetric = (
  org: E2eOrg,
  input: Partial<CreateBillableMetricInput> = {},
): Cypress.Chainable<NonNullable<CreateBillableMetricMutation['createBillableMetric']>> => {
  const suffix = uniqueSuffix()

  return graphqlRequest<CreateBillableMetricMutation, CreateBillableMetricMutationVariables>(
    CreateBillableMetricDocument,
    {
      input: {
        name: `Billable metric ${suffix}`,
        code: `bm_${suffix}`,
        description: '',
        aggregationType: AggregationTypeEnum.CountAgg,
        ...input,
      },
    },
    orgHeaders(org),
  ).then(({ createBillableMetric }) => {
    if (!createBillableMetric) throw new Error('createBillableMetric returned no billable metric')

    return createBillableMetric
  })
}

export const seedAddOn = (
  org: E2eOrg,
  input: Partial<CreateAddOnInput> = {},
): Cypress.Chainable<NonNullable<CreateAddOnMutation['createAddOn']>> => {
  const suffix = uniqueSuffix()

  return graphqlRequest<CreateAddOnMutation, CreateAddOnMutationVariables>(
    CreateAddOnDocument,
    {
      input: {
        name: `Add-on ${suffix}`,
        code: `addon_${suffix}`,
        amountCents: '1000',
        amountCurrency: CurrencyEnum.Usd,
        ...input,
      },
    },
    orgHeaders(org),
  ).then(({ createAddOn }) => {
    if (!createAddOn) throw new Error('createAddOn returned no add-on')

    return createAddOn
  })
}
