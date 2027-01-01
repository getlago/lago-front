import { generatePath } from 'react-router'

import { IntegrationsTabsOptionsEnum } from '~/core/constants/tabsOptions'
import { INTEGRATIONS_ROUTE, STRIPE_INTEGRATION_ROUTE, useNavigate } from '~/core/router'

// Enough connections to know whether another one is left once the current one is deleted.
export const STRIPE_CONNECTION_COUNT_LIMIT = 2

// After a delete: back to the Stripe connections while another one is left, else to the
// integrations list.
export const useStripeAfterDeleteRedirect = (connectionCount: number): (() => void) => {
  const navigate = useNavigate()

  return () => {
    const route =
      connectionCount >= STRIPE_CONNECTION_COUNT_LIMIT
        ? STRIPE_INTEGRATION_ROUTE
        : INTEGRATIONS_ROUTE

    navigate(generatePath(route, { integrationGroup: IntegrationsTabsOptionsEnum.Lago }))
  }
}
