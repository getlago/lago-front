import { ApolloError } from '@apollo/client'
import { GraphQLFormattedError } from 'graphql'

import {
  buildGraphQLErrorFingerprint,
  extractThirdPartyErrorMessage,
  getDetailError,
  getGraphQLErrorCode,
  hasDefinedGQLError,
  isSilencedByErrorLink,
  isSilencedGQLError,
  LagoGQLError,
  onNetworkError,
  PspErrorCode,
  redactSensitiveVariables,
} from '~/core/apolloClient/errorUtils'
import { addToast } from '~/core/apolloClient/reactiveVars/toastVar'

jest.mock('~/core/apolloClient/reactiveVars/toastVar', () => ({
  addToast: jest.fn(),
}))

const createApolloError: (details: Record<string, string | string[]>) => ApolloError = (details) =>
  ({
    graphQLErrors: [
      {
        message: 'Unprocessable Entity',
        locations: [
          {
            line: 2,
            column: 3,
          },
        ],
        path: ['loginUser'],
        extensions: {
          status: 422,
          code: 'unprocessable_entity',
          details,
        },
      },
    ],
  }) as unknown as ApolloError

const createGraphQLError: (
  details: Record<string, string | string[]>,
) => GraphQLFormattedError[] = (details) =>
  [
    {
      message: 'Unprocessable Entity',
      locations: [
        {
          line: 2,
          column: 3,
        },
      ],
      path: ['loginUser'],
      extensions: {
        status: 422,
        code: 'unprocessable_entity',
        details,
      },
    },
  ] as unknown as LagoGQLError[]

describe('Test apollo utils', () => {
  describe('hasDefinedGQLError for ApolloError', () => {
    it('should return false if no error specified', () => {
      expect(hasDefinedGQLError('Forbidden')).toBeFalsy()
    })

    it('should return true if the error with the specified key is present', () => {
      const emailError = createApolloError({ email: ['user_already_exists'] })

      expect(hasDefinedGQLError('UserAlreadyExists', emailError, 'email')).toBeTruthy()
      expect(hasDefinedGQLError('UserAlreadyExists', emailError, 'password')).toBeFalsy()
      expect(hasDefinedGQLError('Forbidden', emailError, 'email')).toBeFalsy()
    })

    it('should return true if the error is present no matter the key', () => {
      const emailError = createApolloError({
        email: ['user_already_exists'],
        password: ['forbidden'],
      })

      expect(hasDefinedGQLError('UserAlreadyExists', emailError)).toBeTruthy()
      expect(hasDefinedGQLError('Forbidden', emailError)).toBeTruthy()
      expect(hasDefinedGQLError('CurrenciesDoesNotMatch', emailError)).toBeFalsy()
    })
  })

  describe('extractThirdPartyErrorMessage', () => {
    const createThirdPartyApolloError = (errorDetail: string | string[]) =>
      ({
        graphQLErrors: [
          {
            message: 'Third Party Error',
            locations: [{ line: 2, column: 3 }],
            path: ['generateCheckoutUrl'],
            extensions: {
              status: 422,
              code: PspErrorCode.ThirdPartyError,
              details: { error: errorDetail },
            },
          },
        ],
      }) as unknown as ApolloError

    it('should return undefined if no error specified', () => {
      expect(extractThirdPartyErrorMessage()).toBeUndefined()
    })

    it('should return the error message from a third_party_error ApolloError', () => {
      const error = createThirdPartyApolloError('Amount must be at least $0.50 usd')

      expect(extractThirdPartyErrorMessage(error)).toBe('Amount must be at least $0.50 usd')
    })

    it('should return the first element when error detail is an array', () => {
      const error = createThirdPartyApolloError(['Amount must be at least $0.50 usd'])

      expect(extractThirdPartyErrorMessage(error)).toBe('Amount must be at least $0.50 usd')
    })

    it('should return undefined for non-third_party_error codes', () => {
      const error = createApolloError({ email: ['user_already_exists'] })

      expect(extractThirdPartyErrorMessage(error)).toBeUndefined()
    })

    it('should return undefined when details has no error key', () => {
      const error = {
        graphQLErrors: [
          {
            message: 'Third Party Error',
            extensions: {
              code: PspErrorCode.ThirdPartyError,
              details: { someOtherKey: ['value'] },
            },
          },
        ],
      } as unknown as ApolloError

      expect(extractThirdPartyErrorMessage(error)).toBeUndefined()
    })
  })

  describe('hasDefinedGQLError for GraphqlErrors', () => {
    it('should return false if no error specified', () => {
      expect(hasDefinedGQLError('Forbidden')).toBeFalsy()
    })

    it('should return true if the error with the specified key is present', () => {
      const emailError = createGraphQLError({ email: ['user_already_exists'] })

      expect(hasDefinedGQLError('UserAlreadyExists', emailError, 'email')).toBeTruthy()
      expect(hasDefinedGQLError('UserAlreadyExists', emailError, 'password')).toBeFalsy()
      expect(hasDefinedGQLError('Forbidden', emailError, 'email')).toBeFalsy()
    })

    it('should return true if the error is present no matter the key', () => {
      const emailError = createGraphQLError({
        email: ['user_already_exists'],
        password: ['forbidden'],
      })

      expect(hasDefinedGQLError('UserAlreadyExists', emailError)).toBeTruthy()
      expect(hasDefinedGQLError('Forbidden', emailError)).toBeTruthy()
      expect(hasDefinedGQLError('CurrenciesDoesNotMatch', emailError)).toBeFalsy()
    })
  })

  describe('isSilencedGQLError', () => {
    const extensionsOf = (
      details?: Record<string, string[]>,
      code = 'unprocessable_entity',
    ): LagoGQLError['extensions'] =>
      ({ status: 422, code, details }) as unknown as LagoGQLError['extensions']

    it('should be silent when the top-level code is listed in silentErrorCodes', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf(undefined, 'not_found'),
        silentErrorCodes: ['not_found'],
        silentErrorDetails: [],
      })

      expect(result).toBe(true)
    })

    it('should not be silent when the top-level code is not listed', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf(undefined, 'internal_error'),
        silentErrorCodes: ['not_found'],
        silentErrorDetails: [],
      })

      expect(result).toBe(false)
    })

    it('should be silent when a detail code is listed in silentErrorDetails', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf({ code: ['value_already_exist'] }),
        silentErrorCodes: [],
        silentErrorDetails: ['value_already_exist'],
      })

      expect(result).toBe(true)
    })

    it('should be silent whichever field holds the listed detail', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf({ name: ['value_already_exist'] }),
        silentErrorCodes: [],
        silentErrorDetails: ['value_already_exist'],
      })

      expect(result).toBe(true)
    })

    it('should not be silent for a 422 carrying a different detail', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf({ value: ['invalid_value'] }),
        silentErrorCodes: [],
        silentErrorDetails: ['value_already_exist'],
      })

      expect(result).toBe(false)
    })

    it('should be silent when any field carries a listed detail, even mixed with others', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf({
          code: ['value_already_exist'],
          name: ['value_is_invalid'],
        }),
        silentErrorCodes: [],
        silentErrorDetails: ['value_already_exist'],
      })

      expect(result).toBe(true)
    })

    describe('GIVEN silentErrorDetailsAllMatch', () => {
      it('should be silent when every detail code is listed', () => {
        const result = isSilencedGQLError({
          extensions: extensionsOf({ secretKey: ['sandbox_requires_test_credentials'] }),
          silentErrorCodes: [],
          silentErrorDetails: [],
          silentErrorDetailsAllMatch: ['sandbox_requires_test_credentials'],
        })

        expect(result).toBe(true)
      })

      it('should not be silent when only some fields carry a listed detail', () => {
        const result = isSilencedGQLError({
          extensions: extensionsOf({
            secretKey: ['sandbox_requires_test_credentials'],
            name: ['value_is_invalid'],
          }),
          silentErrorCodes: [],
          silentErrorDetails: [],
          silentErrorDetailsAllMatch: ['sandbox_requires_test_credentials'],
        })

        expect(result).toBe(false)
      })

      it('should not be silent when the error has no details', () => {
        const result = isSilencedGQLError({
          extensions: extensionsOf(undefined, 'internal_error'),
          silentErrorCodes: [],
          silentErrorDetails: [],
          silentErrorDetailsAllMatch: ['sandbox_requires_test_credentials'],
        })

        expect(result).toBe(false)
      })
    })

    it('should not be silent when the error has no details', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf(undefined, 'internal_error'),
        silentErrorCodes: [],
        silentErrorDetails: ['value_already_exist'],
      })

      expect(result).toBe(false)
    })

    it('should not be silent when nothing is silenced', () => {
      const result = isSilencedGQLError({
        extensions: extensionsOf({ code: ['value_already_exist'] }),
        silentErrorCodes: [],
        silentErrorDetails: [],
      })

      expect(result).toBe(false)
    })

    it('should not be silent when the error has no extensions', () => {
      const result = isSilencedGQLError({
        extensions: undefined,
        silentErrorCodes: [],
        silentErrorDetails: [],
      })

      expect(result).toBe(false)
    })
  })
})

describe('isSilencedByErrorLink', () => {
  const errorWithCode = (code: string): GraphQLFormattedError[] => [
    { message: 'error', extensions: { code } },
  ]

  it('returns true for a code the operation silences', () => {
    expect(isSilencedByErrorLink(errorWithCode('not_found'), ['not_found'])).toBe(true)
  })

  it.each(['unauthorized', 'forbidden', 'organization_pending_deletion'])(
    'returns true for %s, which the error link always silences',
    (code) => {
      expect(isSilencedByErrorLink(errorWithCode(code), [])).toBe(true)
    },
  )

  it('returns false for a code the error link toasts', () => {
    expect(isSilencedByErrorLink(errorWithCode('internal_error'), ['not_found'])).toBe(false)
  })

  it('returns false without errors', () => {
    expect(isSilencedByErrorLink([], ['not_found'])).toBe(false)
  })
})

describe('getGraphQLErrorCode', () => {
  describe('GIVEN a GraphQL error extensions object', () => {
    describe('WHEN it carries a string code', () => {
      it('THEN should return that code', () => {
        expect(getGraphQLErrorCode({ code: 'purchase_order_number_not_editable' })).toBe(
          'purchase_order_number_not_editable',
        )
      })
    })

    describe('WHEN the code is missing or not a string', () => {
      it.each([
        ['undefined extensions', undefined],
        ['empty extensions', {}],
        ['numeric code', { code: 405 }],
        ['null code', { code: null }],
      ])('THEN should return "unknown" for %s', (_, extensions) => {
        expect(getGraphQLErrorCode(extensions)).toBe('unknown')
      })
    })
  })
})

describe('buildGraphQLErrorFingerprint', () => {
  describe('GIVEN an operation name and an error code', () => {
    describe('WHEN both are known', () => {
      // Two failures sharing the generic "Method Not Allowed" message must not
      // collapse into a single Sentry issue.
      it('THEN should build a fingerprint scoped to the operation and the code', () => {
        expect(
          buildGraphQLErrorFingerprint('updateSubscription', 'purchase_order_number_not_editable'),
        ).toEqual(['graphql-error', 'updateSubscription', 'purchase_order_number_not_editable'])
      })

      it('THEN should build a different fingerprint for another operation with the same code', () => {
        expect(buildGraphQLErrorFingerprint('voidInvoice', 'not_voidable')).not.toEqual(
          buildGraphQLErrorFingerprint('updateSubscription', 'not_voidable'),
        )
      })
    })

    describe('WHEN the operation name is missing', () => {
      it.each([
        ['undefined', undefined],
        ['empty string', ''],
      ])('THEN should fall back to "unknown" for %s', (_, operationName) => {
        expect(buildGraphQLErrorFingerprint(operationName, 'not_voidable')).toEqual([
          'graphql-error',
          'unknown',
          'not_voidable',
        ])
      })
    })
  })
})

describe('getDetailError', () => {
  const MESSAGES = { invalid_claim_code: 'invalid-claim-code-message' }

  it.each([
    [
      'the field carries a known code',
      { claimCode: ['invalid_claim_code'] },
      MESSAGES.invalid_claim_code,
    ],
    ['the field carries an unknown code', { claimCode: ['something_else'] }, undefined],
    ['the code sits on another field', { email: ['invalid_claim_code'] }, undefined],
    ['the field value is not a list', { claimCode: 'invalid_claim_code' }, undefined],
    ['the details are missing', undefined, undefined],
    ['the details are not an object', 'invalid_claim_code', undefined],
  ])('GIVEN %s THEN should return the expected message', (_, details, expected) => {
    expect(getDetailError(details, 'claimCode', MESSAGES)).toBe(expected)
  })
})

describe('onNetworkError', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('GIVEN an ApolloError carrying a network error', () => {
    it('THEN should show one danger toast', () => {
      onNetworkError(new ApolloError({ networkError: new Error('offline') }))

      expect(addToast).toHaveBeenCalledTimes(1)
      expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
    })
  })

  describe('GIVEN an error that is not a network failure', () => {
    it.each([
      ['a plain Error', new Error('Submit failed')],
      [
        'an ApolloError with only GraphQL errors',
        new ApolloError({ graphQLErrors: [{ message: 'Unprocessable Entity' }] }),
      ],
    ])('THEN should not toast for %s', (_, error) => {
      onNetworkError(error)

      expect(addToast).not.toHaveBeenCalled()
    })
  })
})

describe('redactSensitiveVariables', () => {
  describe('GIVEN mutation variables carrying credentials', () => {
    it('THEN masks every credential-shaped key, at any depth', () => {
      const variables = {
        input: {
          name: 'Coinbase',
          cdpApiKeyId: 'key-id',
          cdpApiKeySecret: 'secret',
          secretKey: 'sk_test',
          webhookToken: 'tok',
          password: 'pwd',
          private_key: 'pk',
          networks: ['eip155:8453'],
          payoutAddresses: { evm: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed' },
          items: [{ apiKey: 'nested' }],
        },
      }

      expect(redactSensitiveVariables(variables)).toEqual({
        input: {
          name: 'Coinbase',
          cdpApiKeyId: '[Filtered]',
          cdpApiKeySecret: '[Filtered]',
          secretKey: '[Filtered]',
          webhookToken: '[Filtered]',
          password: '[Filtered]',
          private_key: '[Filtered]',
          networks: ['eip155:8453'],
          payoutAddresses: { evm: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed' },
          items: [{ apiKey: '[Filtered]' }],
        },
      })
    })

    it('THEN keeps empty credential keys visible and leaves the input untouched', () => {
      const variables = { input: { secretKey: null, apiKey: 'value' } }

      expect(redactSensitiveVariables(variables)).toEqual({
        input: { secretKey: null, apiKey: '[Filtered]' },
      })
      expect(variables.input.apiKey).toBe('value')
    })
  })

  describe('GIVEN a variable validation error that echoes the refused input', () => {
    it('THEN masks the credentials inside its extensions', () => {
      const error = {
        message: 'Variable $input of type UpdateX402ConnectionInput! was provided invalid value',
        extensions: {
          value: { id: 'conn-id', cdpApiKeySecret: 'secret' },
          problems: [{ path: ['networks'], explanation: 'Expected value to not be null' }],
        },
      }

      expect(redactSensitiveVariables(error)).toEqual({
        message: error.message,
        extensions: {
          value: { id: 'conn-id', cdpApiKeySecret: '[Filtered]' },
          problems: error.extensions.problems,
        },
      })
    })
  })
})
