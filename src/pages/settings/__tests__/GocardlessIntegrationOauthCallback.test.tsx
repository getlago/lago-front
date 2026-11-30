import { ApolloError } from '@apollo/client'
import { act, screen } from '@testing-library/react'

import {
  SANDBOX_CREDENTIALS_ERROR_CONTEXT,
  SANDBOX_GOCARDLESS_SANDBOX_TOKENS_MESSAGE,
} from '~/components/settings/integrations/sandboxCredentialsError'
import { render, testMockNavigateFn } from '~/test-utils'

import GocardlessIntegrationOauthCallback from '../GocardlessIntegrationOauthCallback'

const mockAddGocardlessApiKey = jest.fn()
let mockMutationOptions: unknown
let mockMutationState: { loading: boolean; error?: ApolloError } = { loading: false }

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({ translate: (key: string) => key }),
}))

jest.mock('~/components/MainHeader/MainHeader', () => ({
  MainHeader: { Configure: () => null },
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useAddGocardlessApiKeyMutation: (options: unknown) => {
    mockMutationOptions = options
    return [mockAddGocardlessApiKey, mockMutationState]
  },
}))

const SANDBOX_REFUSAL = new ApolloError({
  graphQLErrors: [
    {
      message: 'Unprocessable Entity',
      extensions: {
        code: 'unprocessable_entity',
        details: { accessCode: ['sandbox_requires_test_credentials'] },
      },
    },
  ],
})

const OTHER_ERROR = new ApolloError({
  graphQLErrors: [{ message: 'Internal error', extensions: { code: 'internal_error' } }],
})

const prepare = async (): Promise<void> => {
  window.history.pushState({}, '', '/gocardless/callback?code=oauth-code&lago_code=gc&lago_name=GC')

  await act(() => render(<GocardlessIntegrationOauthCallback />))
}

describe('GocardlessIntegrationOauthCallback', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockMutationState = { loading: false }
  })

  describe('GIVEN the OAuth callback carries a code', () => {
    describe('WHEN the sandbox refuses the live GoCardless token', () => {
      beforeEach(() => {
        mockAddGocardlessApiKey.mockResolvedValue({
          data: null,
          errors: SANDBOX_REFUSAL.graphQLErrors,
        })
        mockMutationState = { loading: false, error: SANDBOX_REFUSAL }
      })

      it('THEN should explain that sandboxes only accept GoCardless sandbox tokens', async () => {
        await prepare()

        expect(screen.getByText(SANDBOX_GOCARDLESS_SANDBOX_TOKENS_MESSAGE)).toBeInTheDocument()
      })

      it('THEN should not navigate to the integration details', async () => {
        await prepare()

        expect(testMockNavigateFn).not.toHaveBeenCalled()
      })

      it('THEN should silence the global error toast for the refusal', async () => {
        await prepare()

        expect(mockMutationOptions).toEqual({ context: SANDBOX_CREDENTIALS_ERROR_CONTEXT })
      })
    })

    describe('WHEN the connection fails for another reason', () => {
      it('THEN should not show the sandbox message', async () => {
        mockAddGocardlessApiKey.mockResolvedValue({ data: null, errors: OTHER_ERROR.graphQLErrors })
        mockMutationState = { loading: false, error: OTHER_ERROR }

        await prepare()

        expect(
          screen.queryByText(SANDBOX_GOCARDLESS_SANDBOX_TOKENS_MESSAGE),
        ).not.toBeInTheDocument()
      })
    })

    describe('WHEN the connection succeeds', () => {
      it('THEN should navigate to the integration details', async () => {
        mockAddGocardlessApiKey.mockResolvedValue({
          data: { addGocardlessPaymentProvider: { id: 'gocardless-1' } },
        })

        await prepare()

        expect(testMockNavigateFn).toHaveBeenCalledWith(expect.stringContaining('gocardless-1'))
      })
    })
  })
})
