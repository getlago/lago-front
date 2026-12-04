import {
  postToSelfServe,
  requestSelfServe,
  SelfServeApiError,
  SelfServeNetworkError,
  SelfServeRequest,
  SelfServeTimeoutError,
} from '../client'

const mockGetItemFromLS = jest.fn()

jest.mock('~/core/apolloClient/reactiveVars', () => ({
  AUTH_TOKEN_LS_KEY: 'authToken',
}))

jest.mock('~/core/utils/localStorage', () => ({
  getItemFromLS: (key: string) => mockGetItemFromLS(key),
}))

const SERVICE = { name: 'billing-accounts', baseUrl: 'https://billing-accounts.example.com' }
const PATH = '/api/v1/billing_accounts'
const TOKEN = 'session-token'

const mockFetch = jest.fn()

const buildResponse = (status: number, body: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.resolve(body),
})

const buildNonJsonResponse = (status: number) => ({
  ok: status >= 200 && status < 300,
  status,
  json: () => Promise.reject(new SyntaxError('Unexpected token < in JSON at position 0')),
})

const buildEmptyResponse = (status: number) => ({
  ok: true,
  status,
  json: () => Promise.reject(new SyntaxError('Unexpected end of JSON input')),
})

const rejectionOf = (promise: Promise<unknown>): Promise<unknown> =>
  promise.then(
    () => undefined,
    (reason: unknown) => reason,
  )

const neverAnsweringFetch = (
  onSignal: (signal: AbortSignal | undefined) => void,
): ((url: string, init: { signal?: AbortSignal }) => Promise<unknown>) => {
  return (_url, init) =>
    new Promise((_resolve, reject) => {
      onSignal(init.signal)
      init.signal?.addEventListener('abort', () => reject(init.signal?.reason))
    })
}

describe('postToSelfServe', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = mockFetch
    mockGetItemFromLS.mockReturnValue(TOKEN)
    mockFetch.mockResolvedValue(buildResponse(200, { ok: true }))
  })

  describe('GIVEN the service answers 2xx', () => {
    describe('WHEN posting a body', () => {
      it('THEN should post JSON with the session token and return the parsed body', async () => {
        const result = await postToSelfServe(SERVICE, PATH, { billing_account: { id: 'org' } })

        expect(mockGetItemFromLS).toHaveBeenCalledWith('authToken')
        expect(mockFetch).toHaveBeenCalledWith(`${SERVICE.baseUrl}${PATH}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
          body: JSON.stringify({ billing_account: { id: 'org' } }),
          signal: expect.any(AbortSignal),
        })
        expect(result).toEqual({ ok: true })
      })
    })

    describe('WHEN posting without a body', () => {
      it('THEN should send no request body', async () => {
        await postToSelfServe(SERVICE, PATH)

        expect(mockFetch).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({ body: undefined }),
        )
      })
    })

    describe('WHEN there is no session token', () => {
      it('THEN should send no authorization header', async () => {
        mockGetItemFromLS.mockReturnValue(null)

        await postToSelfServe(SERVICE, PATH)

        expect(mockFetch).toHaveBeenCalledWith(
          expect.any(String),
          expect.objectContaining({ headers: { 'Content-Type': 'application/json' } }),
        )
      })
    })

    describe('WHEN the answer has an empty body', () => {
      it('THEN should return no body', async () => {
        mockFetch.mockResolvedValue(buildEmptyResponse(200))

        const result = await postToSelfServe(SERVICE, PATH)

        expect(result).toBeUndefined()
      })
    })
  })

  describe('GIVEN the service has no URL configured', () => {
    it('THEN should reject without calling the service', async () => {
      await expect(postToSelfServe({ ...SERVICE, baseUrl: '' }, PATH)).rejects.toThrow(
        'billing-accounts URL is not configured',
      )
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the service answers an error with a code', () => {
    describe.each([
      [
        403,
        { status: 403, error: 'Forbidden', code: 'not_organization_admin' },
        'not_organization_admin',
        null,
      ],
      [
        422,
        {
          status: 422,
          error: 'Unprocessable Entity',
          code: 'validation_errors',
          error_details: { organization_id: ['value_is_invalid'] },
        },
        'validation_errors',
        { organization_id: ['value_is_invalid'] },
      ],
    ])('WHEN the status is %s', (status, body, code, errorDetails) => {
      it('THEN should reject with a self-serve API error carrying the status, code and details', async () => {
        mockFetch.mockResolvedValue(buildResponse(status, body))

        const error = await rejectionOf(postToSelfServe(SERVICE, PATH))

        expect(error).toBeInstanceOf(SelfServeApiError)
        expect(error).toMatchObject({
          name: 'SelfServeApiError',
          message: `billing-accounts answered ${status}`,
          status,
          code,
          errorDetails,
        })
      })
    })
  })

  describe('GIVEN the service answers 401 without a code', () => {
    it('THEN should reject with a self-serve API error and no code', async () => {
      mockFetch.mockResolvedValue(buildResponse(401, { status: 401, error: 'Unauthorized' }))

      const error = await rejectionOf(postToSelfServe(SERVICE, PATH))

      expect(error).toBeInstanceOf(SelfServeApiError)
      expect(error).toMatchObject({ status: 401, code: null, errorDetails: null })
    })
  })

  describe('GIVEN the service answers an error whose body is not JSON', () => {
    it('THEN should reject with a self-serve API error carrying only the status', async () => {
      mockFetch.mockResolvedValue(buildNonJsonResponse(502))

      const error = await rejectionOf(postToSelfServe(SERVICE, PATH))

      expect(error).toBeInstanceOf(SelfServeApiError)
      expect(error).toMatchObject({ status: 502, code: null, errorDetails: null })
    })
  })

  describe('GIVEN the service does not answer within 15 seconds', () => {
    afterEach(() => {
      jest.useRealTimers()
    })

    it('THEN should abort the request and reject with the typed timeout error', async () => {
      let requestSignal: AbortSignal | undefined

      jest.useFakeTimers()
      mockFetch.mockImplementation(
        neverAnsweringFetch((signal) => {
          requestSignal = signal
        }),
      )

      const result = rejectionOf(postToSelfServe(SERVICE, PATH))

      jest.advanceTimersByTime(14_999)
      expect(requestSignal?.aborted).toBe(false)

      jest.advanceTimersByTime(1)

      const error = await result

      expect(requestSignal?.aborted).toBe(true)
      expect(error).toBeInstanceOf(SelfServeTimeoutError)
      expect(error).toMatchObject({
        name: 'SelfServeTimeoutError',
        cause: requestSignal?.reason,
      })
    })
  })

  describe('GIVEN the network fails', () => {
    it('THEN should reject with the typed network error carrying the native one', async () => {
      const networkError = new TypeError('Failed to fetch')

      mockFetch.mockRejectedValue(networkError)

      const error = await rejectionOf(postToSelfServe(SERVICE, PATH))

      expect(error).toBeInstanceOf(SelfServeNetworkError)
      expect(error).toMatchObject({ name: 'SelfServeNetworkError', cause: networkError })
    })
  })
})

describe('requestSelfServe', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    global.fetch = mockFetch
    mockGetItemFromLS.mockReturnValue(TOKEN)
    mockFetch.mockResolvedValue(buildResponse(200, { ok: true }))
  })

  describe('GIVEN a GET request', () => {
    describe('WHEN it has query params', () => {
      it('THEN should send the encoded query string with the session token and no body', async () => {
        const result = await requestSelfServe(SERVICE, {
          method: 'GET',
          path: `${PATH}/org/invoices`,
          query: { search_term: 'LAG 2026/11', cursor: 'abc=' },
        })

        expect(mockFetch).toHaveBeenCalledWith(
          `${SERVICE.baseUrl}${PATH}/org/invoices?search_term=LAG+2026%2F11&cursor=abc%3D`,
          {
            method: 'GET',
            headers: { Authorization: `Bearer ${TOKEN}` },
            signal: expect.any(AbortSignal),
          },
        )
        expect(result).toEqual({ status: 200, body: { ok: true } })
      })
    })

    describe('WHEN a query param is undefined', () => {
      it('THEN should leave it out of the query string', async () => {
        await requestSelfServe(SERVICE, {
          method: 'GET',
          path: PATH,
          query: { search_term: undefined, cursor: 'abc' },
        })

        expect(mockFetch).toHaveBeenCalledWith(
          `${SERVICE.baseUrl}${PATH}?cursor=abc`,
          expect.anything(),
        )
      })
    })

    describe('WHEN every query param is undefined', () => {
      it('THEN should send no query string', async () => {
        await requestSelfServe(SERVICE, { method: 'GET', path: PATH, query: { cursor: undefined } })

        expect(mockFetch).toHaveBeenCalledWith(`${SERVICE.baseUrl}${PATH}`, expect.anything())
      })
    })
  })

  describe('GIVEN a PUT request', () => {
    it('THEN should send its JSON body with the session token', async () => {
      await requestSelfServe(SERVICE, {
        method: 'PUT',
        path: `${PATH}/org/billing_information`,
        body: { billing_information: { name: 'Acme' } },
      })

      expect(mockFetch).toHaveBeenCalledWith(`${SERVICE.baseUrl}${PATH}/org/billing_information`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
        body: JSON.stringify({ billing_information: { name: 'Acme' } }),
        signal: expect.any(AbortSignal),
      })
    })
  })

  describe('GIVEN the service answers 202', () => {
    describe('WHEN the body is JSON', () => {
      it('THEN should resolve with the status and the body', async () => {
        mockFetch.mockResolvedValue(buildResponse(202, { pending: true }))

        const result = await requestSelfServe(SERVICE, { method: 'POST', path: PATH })

        expect(result).toEqual({ status: 202, body: { pending: true } })
      })
    })

    describe('WHEN the body is empty', () => {
      it('THEN should resolve with the status and no body', async () => {
        mockFetch.mockResolvedValue(buildEmptyResponse(202))

        const result = await requestSelfServe(SERVICE, { method: 'POST', path: PATH })

        expect(result).toEqual({ status: 202, body: undefined })
      })
    })
  })

  describe('GIVEN the service answers 204', () => {
    it('THEN should resolve with no body without reading it', async () => {
      const json = jest.fn()

      mockFetch.mockResolvedValue({ ok: true, status: 204, json })

      const result = await requestSelfServe(SERVICE, { method: 'PUT', path: PATH, body: {} })

      expect(result).toEqual({ status: 204, body: undefined })
      expect(json).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the service has no URL configured', () => {
    it('THEN should reject without calling the service', async () => {
      await expect(
        requestSelfServe({ ...SERVICE, baseUrl: '' }, { method: 'GET', path: PATH }),
      ).rejects.toThrow('billing-accounts URL is not configured')
      expect(mockFetch).not.toHaveBeenCalled()
    })
  })

  describe('GIVEN the service answers an error', () => {
    it('THEN should reject with a self-serve API error, whatever the method', async () => {
      mockFetch.mockResolvedValue(
        buildResponse(404, { status: 404, error: 'Not Found', code: 'contract_not_found' }),
      )

      const error = await rejectionOf(requestSelfServe(SERVICE, { method: 'GET', path: PATH }))

      expect(error).toBeInstanceOf(SelfServeApiError)
      expect(error).toMatchObject({ status: 404, code: 'contract_not_found' })
    })
  })

  describe('GIVEN the service does not answer within 15 seconds', () => {
    afterEach(() => {
      jest.useRealTimers()
    })

    describe.each<SelfServeRequest>([
      { method: 'GET', path: PATH },
      { method: 'PUT', path: PATH, body: {} },
    ])('WHEN the method is $method', (request) => {
      it('THEN should reject with the typed timeout error', async () => {
        jest.useFakeTimers()
        mockFetch.mockImplementation(neverAnsweringFetch(() => undefined))

        const result = rejectionOf(requestSelfServe(SERVICE, request))

        jest.advanceTimersByTime(15_000)

        expect(await result).toBeInstanceOf(SelfServeTimeoutError)
      })
    })
  })

  describe('GIVEN the body times out while it is read', () => {
    it('THEN should reject with the typed timeout error', async () => {
      const timeout = new DOMException('signal timed out', 'TimeoutError')

      mockFetch.mockResolvedValue({ ok: true, status: 200, json: () => Promise.reject(timeout) })

      const error = await rejectionOf(requestSelfServe(SERVICE, { method: 'GET', path: PATH }))

      expect(error).toBeInstanceOf(SelfServeTimeoutError)
    })
  })

  describe('GIVEN the network fails', () => {
    it('THEN should reject with the typed network error', async () => {
      mockFetch.mockRejectedValue(new TypeError('Failed to fetch'))

      const error = await rejectionOf(requestSelfServe(SERVICE, { method: 'GET', path: PATH }))

      expect(error).toBeInstanceOf(SelfServeNetworkError)
    })
  })

  describe('GIVEN fetch rejects with another error', () => {
    it('THEN should reject with that error unchanged', async () => {
      const abort = new DOMException('aborted', 'AbortError')

      mockFetch.mockRejectedValue(abort)

      const error = await rejectionOf(requestSelfServe(SERVICE, { method: 'GET', path: PATH }))

      expect(error).toBe(abort)
    })
  })
})
