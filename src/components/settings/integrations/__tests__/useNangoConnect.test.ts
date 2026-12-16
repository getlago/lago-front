import { renderHook } from '@testing-library/react'

import { IntegrationTypeEnum } from '~/generated/graphql'

import {
  NANGO_CONNECT_SILENT_ERROR_CODES,
  NangoConnectSessionError,
  useNangoConnect,
} from '../useNangoConnect'

const mockCreateSession = jest.fn()
const mockNangoAuth = jest.fn()
const mockNangoConstructor = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation((config) => {
    mockNangoConstructor(config)

    return { auth: mockNangoAuth }
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
}))

const connect = (params: Parameters<ReturnType<typeof useNangoConnect>['connect']>[0]) => {
  const { result } = renderHook(() => useNangoConnect())

  return result.current.connect(params)
}

describe('useNangoConnect', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateSession.mockResolvedValue({
      data: {
        createNangoConnectSession: { token: 'session-token', providerConfigKey: 'netsuite-tba' },
      },
    })
    mockNangoAuth.mockResolvedValue({ connectionId: 'nango-generated-id' })
  })

  describe('GIVEN the API gives a session', () => {
    it('THEN authorizes the integration the API picked with the session token and returns the Nango connection id', async () => {
      const options = { params: { accountId: 'account' } }

      await expect(
        connect({ integrationType: IntegrationTypeEnum.Netsuite, options }),
      ).resolves.toBe('nango-generated-id')

      expect(mockCreateSession).toHaveBeenCalledWith({
        variables: { input: { integrationType: 'netsuite', sandbox: undefined } },
        context: { silentErrorCodes: NANGO_CONNECT_SILENT_ERROR_CODES },
      })
      expect(mockNangoConstructor).toHaveBeenCalledWith({ connectSessionToken: 'session-token' })
      expect(mockNangoAuth).toHaveBeenCalledWith('netsuite-tba', options)
    })

    it('THEN leaves the connection id to Nango', async () => {
      await connect({ integrationType: IntegrationTypeEnum.Xero })

      expect(mockNangoAuth.mock.calls[0]).toHaveLength(2)
      expect(typeof mockNangoAuth.mock.calls[0][1]).not.toBe('string')
    })
  })

  describe('GIVEN the API gives no session', () => {
    it('THEN throws without opening Nango', async () => {
      mockCreateSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] })

      await expect(
        connect({ integrationType: IntegrationTypeEnum.Hubspot }),
      ).rejects.toBeInstanceOf(NangoConnectSessionError)
      expect(mockNangoAuth).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the Nango authorization fails', () => {
    it('THEN throws the Nango error', async () => {
      const error = Object.assign(new Error('closed'), { type: 'window_closed' })

      mockNangoAuth.mockRejectedValue(error)

      await expect(connect({ integrationType: IntegrationTypeEnum.Anrok })).rejects.toBe(error)
    })
  })
})
