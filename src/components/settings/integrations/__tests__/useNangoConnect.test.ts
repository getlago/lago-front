import { renderHook } from '@testing-library/react'

import { IntegrationTypeEnum } from '~/generated/graphql'

import {
  NANGO_CONNECT_SILENT_ERROR_CODES,
  NangoConnectSessionError,
  useNangoConnect,
} from '../useNangoConnect'

const mockCreateSession = jest.fn()
const mockCreateReconnectSession = jest.fn()
const mockNangoAuth = jest.fn()
const mockNangoReconnect = jest.fn()
const mockNangoConstructor = jest.fn()

jest.mock('@nangohq/frontend', () => ({
  __esModule: true,
  default: jest.fn().mockImplementation((config) => {
    mockNangoConstructor(config)

    return { auth: mockNangoAuth, reconnect: mockNangoReconnect }
  }),
}))

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useCreateNangoConnectSessionMutation: () => [mockCreateSession],
  useCreateNangoReconnectSessionMutation: () => [mockCreateReconnectSession],
}))

const connect = (params: Parameters<ReturnType<typeof useNangoConnect>['connect']>[0]) => {
  const { result } = renderHook(() => useNangoConnect())

  return result.current.connect(params)
}

const reconnect = (params: Parameters<ReturnType<typeof useNangoConnect>['reconnect']>[0]) => {
  const { result } = renderHook(() => useNangoConnect())

  return result.current.reconnect(params)
}

describe('useNangoConnect', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockCreateSession.mockResolvedValue({
      data: {
        createNangoConnectSession: { token: 'session-token', providerConfigKey: 'netsuite-tba' },
      },
    })
    mockCreateReconnectSession.mockResolvedValue({
      data: {
        createNangoReconnectSession: { token: 'reconnect-token', providerConfigKey: 'xero' },
      },
    })
    mockNangoAuth.mockResolvedValue({ connectionId: 'nango-generated-id' })
    mockNangoReconnect.mockResolvedValue({ connectionId: 'nango-generated-id' })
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

  describe('reconnect', () => {
    describe('GIVEN the API gives a reconnect session', () => {
      it('THEN re-authorizes the existing connection with the session token, passing no connection id', async () => {
        await reconnect({ integrationId: 'integration-id' })

        expect(mockCreateReconnectSession).toHaveBeenCalledWith({
          variables: { input: { id: 'integration-id' } },
          context: { silentErrorCodes: NANGO_CONNECT_SILENT_ERROR_CODES },
        })
        expect(mockNangoConstructor).toHaveBeenCalledWith({
          connectSessionToken: 'reconnect-token',
        })
        expect(mockNangoReconnect).toHaveBeenCalledWith('xero')
        expect(mockNangoAuth).not.toHaveBeenCalled()
      })
    })

    describe('GIVEN the API gives no session', () => {
      it('THEN throws without opening Nango', async () => {
        mockCreateReconnectSession.mockResolvedValue({ data: null, errors: [{ message: 'error' }] })

        await expect(reconnect({ integrationId: 'integration-id' })).rejects.toBeInstanceOf(
          NangoConnectSessionError,
        )
        expect(mockNangoReconnect).not.toHaveBeenCalled()
      })
    })

    describe('GIVEN the Nango re-authorization fails', () => {
      it('THEN throws the Nango error', async () => {
        const error = Object.assign(new Error('closed'), { type: 'window_closed' })

        mockNangoReconnect.mockRejectedValue(error)

        await expect(reconnect({ integrationId: 'integration-id' })).rejects.toBe(error)
      })
    })
  })
})
