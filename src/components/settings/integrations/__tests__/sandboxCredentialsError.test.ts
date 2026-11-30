import { AnyFormApi } from '@tanstack/react-form'
import { GraphQLFormattedError } from 'graphql'

import {
  applySandboxCredentialsError,
  SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
} from '../sandboxCredentialsError'

const buildErrors = (details: Record<string, string[]>): GraphQLFormattedError[] => [
  { message: 'Unprocessable Entity', extensions: { code: 'unprocessable_entity', details } },
]

const SANDBOX_REFUSAL_ON_SECRET_KEY = buildErrors({
  secretKey: ['sandbox_requires_test_credentials'],
})

describe('sandboxCredentialsError', () => {
  describe('GIVEN applySandboxCredentialsError', () => {
    const buildFormApi = (): AnyFormApi & { setErrorMap: jest.Mock } =>
      ({ setErrorMap: jest.fn() }) as unknown as AnyFormApi & { setErrorMap: jest.Mock }

    describe('WHEN the refusal targets the field', () => {
      it('THEN should set the message under that field', () => {
        const formApi = buildFormApi()

        applySandboxCredentialsError(
          formApi,
          SANDBOX_REFUSAL_ON_SECRET_KEY,
          'secretKey',
          SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        )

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
      it('THEN should leave the form untouched', () => {
        const formApi = buildFormApi()

        applySandboxCredentialsError(
          formApi,
          SANDBOX_REFUSAL_ON_SECRET_KEY,
          'apiKey',
          SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        )

        expect(formApi.setErrorMap).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the error is not a sandbox refusal', () => {
      it('THEN should leave the form untouched', () => {
        const formApi = buildFormApi()

        applySandboxCredentialsError(
          formApi,
          buildErrors({ secretKey: ['value_is_invalid'] }),
          'secretKey',
          SANDBOX_PROVIDER_UNAVAILABLE_MESSAGE,
        )

        expect(formApi.setErrorMap).not.toHaveBeenCalled()
      })
    })
  })
})
