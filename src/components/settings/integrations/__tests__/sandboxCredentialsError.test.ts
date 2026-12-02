import { AnyFormApi } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'

import { addToast } from '~/core/apolloClient'
import { isSilencedGQLError } from '~/core/apolloClient/errorUtils'

import {
  applySandboxCredentialsError,
  notifySandboxCredentialsError,
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
} from '../sandboxCredentialsError'

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const buildErrors = (details: Record<string, string[]>): GraphQLFormattedError[] => [
  { message: 'Unprocessable Entity', extensions: { code: 'unprocessable_entity', details } },
]

const SANDBOX_REFUSAL_ON_SECRET_KEY = buildErrors({
  secretKey: ['sandbox_requires_test_credentials'],
})

const PROVIDER_UNAVAILABLE_IN_SANDBOX: GraphQLFormattedError[] = [
  {
    message: 'Forbidden',
    extensions: { code: 'payment_provider_unavailable_in_sandbox', status: 403 },
  },
]

describe('sandboxCredentialsError', () => {
  describe('GIVEN applySandboxCredentialsError', () => {
    const buildFormApi = (): AnyFormApi & { setErrorMap: jest.Mock } =>
      ({ setErrorMap: jest.fn() }) as unknown as AnyFormApi & { setErrorMap: jest.Mock }

    describe('WHEN the refusal targets the field', () => {
      it('THEN should set the message under that field', async () => {
        const formApi = buildFormApi()

        await applySandboxCredentialsError({
          formApi,
          field: 'secretKey',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () => Promise.resolve({ errors: SANDBOX_REFUSAL_ON_SECRET_KEY }),
        })

        expect(formApi.setErrorMap).toHaveBeenCalledWith({
          onDynamic: {
            fields: {
              secretKey: { message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE, path: ['secretKey'] },
            },
          },
        })
      })
    })

    describe('WHEN the stored credentials make the provider unavailable in the sandbox', () => {
      it('THEN should set the message under the field', async () => {
        const formApi = buildFormApi()

        await applySandboxCredentialsError({
          formApi,
          field: 'secretKey',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () => Promise.resolve({ errors: PROVIDER_UNAVAILABLE_IN_SANDBOX }),
        })

        expect(formApi.setErrorMap).toHaveBeenCalledWith({
          onDynamic: {
            fields: {
              secretKey: { message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE, path: ['secretKey'] },
            },
          },
        })
      })
    })

    describe('WHEN the refusal targets another field', () => {
      it('THEN should leave the form untouched', async () => {
        const formApi = buildFormApi()

        await applySandboxCredentialsError({
          formApi,
          field: 'apiKey',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () => Promise.resolve({ errors: SANDBOX_REFUSAL_ON_SECRET_KEY }),
        })

        expect(formApi.setErrorMap).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the error is not a sandbox refusal', () => {
      it('THEN should leave the form untouched', async () => {
        const formApi = buildFormApi()

        await applySandboxCredentialsError({
          formApi,
          field: 'secretKey',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () =>
            Promise.resolve({ errors: buildErrors({ secretKey: ['value_is_invalid'] }) }),
        })

        expect(formApi.setErrorMap).not.toHaveBeenCalled()
      })
    })

    describe('WHEN mutate resolves without error', () => {
      it('THEN should return the mutation result untouched', async () => {
        const formApi = buildFormApi()

        const result = await applySandboxCredentialsError({
          formApi,
          field: 'secretKey',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () => Promise.resolve({ data: { id: '1' }, errors: undefined }),
        })

        expect(result).toEqual({ data: { id: '1' }, errors: undefined })
        expect(formApi.setErrorMap).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN notifySandboxCredentialsError', () => {
    beforeEach(() => {
      jest.clearAllMocks()
    })

    describe('WHEN the refusal matches and a message is provided', () => {
      it('THEN should toast the message', async () => {
        await notifySandboxCredentialsError({
          field: 'accessCode',
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () =>
            Promise.resolve({
              errors: buildErrors({ accessCode: ['sandbox_requires_test_credentials'] }),
            }),
        })

        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        })
      })
    })

    describe('WHEN the provider is unavailable in a sandbox', () => {
      it('THEN should toast the message', async () => {
        await notifySandboxCredentialsError({
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () => Promise.resolve({ errors: PROVIDER_UNAVAILABLE_IN_SANDBOX }),
        })

        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        })
      })
    })

    describe('WHEN no message is provided for the refusal', () => {
      it('THEN should not toast', async () => {
        await notifySandboxCredentialsError({
          message: undefined,
          mutate: () => Promise.resolve({ errors: SANDBOX_REFUSAL_ON_SECRET_KEY }),
        })

        expect(addToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the error is not a sandbox refusal', () => {
      it('THEN should not toast', async () => {
        await notifySandboxCredentialsError({
          message: SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
          mutate: () =>
            Promise.resolve({ errors: buildErrors({ secretKey: ['value_is_invalid'] }) }),
        })

        expect(addToast).not.toHaveBeenCalled()
      })
    })
  })

  describe('GIVEN SANDBOX_CREDENTIALS_ERROR_CONTEXT', () => {
    describe('WHEN the provider is unavailable in a sandbox, a 403 without details', () => {
      it('THEN should silence the global error toast', () => {
        expect(
          isSilencedGQLError({
            extensions: PROVIDER_UNAVAILABLE_IN_SANDBOX[0].extensions,
            silentErrorCodes: [...SANDBOX_CREDENTIALS_ERROR_CONTEXT.silentErrorCodes],
            silentErrorDetails: [],
            silentErrorDetailsAllMatch: [
              ...SANDBOX_CREDENTIALS_ERROR_CONTEXT.silentErrorDetailsAllMatch,
            ],
          }),
        ).toBe(true)
      })
    })
  })
})
