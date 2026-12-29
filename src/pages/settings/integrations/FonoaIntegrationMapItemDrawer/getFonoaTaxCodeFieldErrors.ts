import { GraphQLFormattedError } from 'graphql'

import { getDetailError } from '~/core/apolloClient'

// lago-api refuses a tax code that is not in the list imported from Fonoa.
export const FONOA_TAX_CODE_ERROR_DETAILS = ['value_is_invalid']

const TAX_CODE_ERROR_MESSAGES: Record<string, string> = {
  value_is_invalid: 'text_1797889460615bna8do81yqa',
}

type FonoaTaxCodeFieldErrors = Record<string, { message: string; path: string[] }>

export const getFonoaTaxCodeFieldErrors = (
  errorsPerBillingEntity: Record<string, readonly GraphQLFormattedError[]>,
): FonoaTaxCodeFieldErrors =>
  Object.entries(errorsPerBillingEntity).reduce<FonoaTaxCodeFieldErrors>(
    (acc, [billingEntityKey, errors]) => {
      const message = errors
        .map(({ extensions }) =>
          getDetailError(extensions?.details, 'externalId', TAX_CODE_ERROR_MESSAGES),
        )
        .find(Boolean)

      if (!message) return acc

      acc[`${billingEntityKey}.selectedElementValue`] = {
        message,
        path: [billingEntityKey, 'selectedElementValue'],
      }

      return acc
    },
    {},
  )
