import { GraphQLFormattedError } from 'graphql'

import { getDetailError } from '~/core/apolloClient'

const TAX_CODE_ERROR_MESSAGES: Record<string, string> = {
  tax_code_not_found: 'text_1796058854764rhopz4dn1fo',
  tax_rate_must_be_zero: 'text_1796058854764quneh5btjjg',
}

export type QuickbooksTaxCodeFieldErrors = Record<string, { message: string; path: string[] }>

export const getQuickbooksTaxCodeFieldErrors = (
  errorsPerBillingEntity: Record<string, readonly GraphQLFormattedError[]>,
): QuickbooksTaxCodeFieldErrors =>
  Object.entries(errorsPerBillingEntity).reduce<QuickbooksTaxCodeFieldErrors>(
    (acc, [billingEntityKey, errors]) => {
      const message = errors
        .map(({ extensions }) =>
          getDetailError(extensions?.details, 'externalId', TAX_CODE_ERROR_MESSAGES),
        )
        .find(Boolean)

      if (!message) return acc

      const fieldName = `${billingEntityKey}.selectedElementValue`

      acc[fieldName] = { message, path: [billingEntityKey, 'selectedElementValue'] }

      return acc
    },
    {},
  )
