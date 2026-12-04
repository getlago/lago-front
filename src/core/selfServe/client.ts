import { AUTH_TOKEN_LS_KEY } from '~/core/apolloClient/reactiveVars'
import { getItemFromLS } from '~/core/utils/localStorage'

const SELF_SERVE_TIMEOUT_MS = 15_000
const EMPTY_BODY_STATUSES = new Set([204, 205])

export type SelfServeService = { name: string; baseUrl: string }

type SelfServeQuery = Record<string, string | undefined>

export type SelfServeRequest =
  | { method: 'GET'; path: string; query?: SelfServeQuery }
  | { method: 'POST' | 'PUT'; path: string; query?: SelfServeQuery; body?: unknown }

export type SelfServeResponse = {
  status: number
  // `undefined` for an empty or non-JSON 2xx body, such as a 202 or a 204
  body: unknown
}

export class SelfServeApiError extends Error {
  readonly status: number
  readonly code: string | null
  readonly errorDetails: unknown

  constructor({
    serviceName,
    status,
    code,
    errorDetails,
  }: {
    serviceName: string
    status: number
    code: string | null
    errorDetails: unknown
  }) {
    super(`${serviceName} answered ${status}`)
    this.name = 'SelfServeApiError'
    this.status = status
    this.code = code
    this.errorDetails = errorDetails
  }
}

export class SelfServeTimeoutError extends Error {
  constructor(serviceName: string, cause: unknown) {
    super(`${serviceName} did not answer within ${SELF_SERVE_TIMEOUT_MS} ms`, { cause })
    this.name = 'SelfServeTimeoutError'
  }
}

export class SelfServeNetworkError extends Error {
  constructor(serviceName: string, cause: unknown) {
    super(`${serviceName} could not be reached`, { cause })
    this.name = 'SelfServeNetworkError'
  }
}

const readJson = async (response: Response): Promise<unknown> => {
  try {
    return await response.json()
  } catch {
    return null
  }
}

const buildApiError = async (
  serviceName: string,
  response: Response,
): Promise<SelfServeApiError> => {
  const body = await readJson(response)
  const code =
    typeof body === 'object' && body !== null && 'code' in body && typeof body.code === 'string'
      ? body.code
      : null
  const errorDetails =
    typeof body === 'object' && body !== null && 'error_details' in body ? body.error_details : null

  return new SelfServeApiError({ serviceName, status: response.status, code, errorDetails })
}

const readSuccessBody = async (response: Response): Promise<unknown> => {
  if (EMPTY_BODY_STATUSES.has(response.status)) return undefined

  try {
    return await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) return undefined

    throw error
  }
}

// `AbortSignal.timeout` aborts with a DOMException named `TimeoutError`, not `AbortError`.
const isTimeoutAbort = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'name' in error && error.name === 'TimeoutError'

const withTransportErrors = async <T>(serviceName: string, run: () => Promise<T>): Promise<T> => {
  try {
    return await run()
  } catch (error) {
    if (isTimeoutAbort(error)) throw new SelfServeTimeoutError(serviceName, error)
    if (error instanceof TypeError) throw new SelfServeNetworkError(serviceName, error)

    throw error
  }
}

const buildUrl = (baseUrl: string, path: string, query: SelfServeQuery = {}): string => {
  const params = new URLSearchParams()

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined) params.append(key, value)
  })

  const search = params.toString()

  return search ? `${baseUrl}${path}?${search}` : `${baseUrl}${path}`
}

const buildInit = (request: SelfServeRequest, token: unknown): RequestInit => {
  const authorization: Record<string, string> =
    typeof token === 'string' && token ? { Authorization: `Bearer ${token}` } : {}
  const signal = AbortSignal.timeout(SELF_SERVE_TIMEOUT_MS)

  if (request.method === 'GET') return { method: 'GET', headers: authorization, signal }

  return {
    method: request.method,
    headers: { 'Content-Type': 'application/json', ...authorization },
    body: request.body === undefined ? undefined : JSON.stringify(request.body),
    signal,
  }
}

export const requestSelfServe = async (
  service: SelfServeService,
  request: SelfServeRequest,
): Promise<SelfServeResponse> => {
  if (!service.baseUrl) throw new Error(`${service.name} URL is not configured`)

  const token = getItemFromLS(AUTH_TOKEN_LS_KEY)
  const response = await withTransportErrors(service.name, () =>
    fetch(buildUrl(service.baseUrl, request.path, request.query), buildInit(request, token)),
  )

  if (!response.ok) throw await buildApiError(service.name, response)

  const body = await withTransportErrors(service.name, () => readSuccessBody(response))

  return { status: response.status, body }
}

export const postToSelfServe = async (
  service: SelfServeService,
  path: string,
  body?: unknown,
): Promise<unknown> => {
  const response = await requestSelfServe(service, { method: 'POST', path, body })

  return response.body
}
