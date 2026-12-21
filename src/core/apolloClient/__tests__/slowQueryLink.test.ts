import { ApolloLink, execute, FetchResult, Observable } from '@apollo/client'
import { RetryLink } from '@apollo/client/link/retry'
import { captureMessage } from '@sentry/react'
import { parse } from 'graphql'

import { attemptCountLink, SLOW_QUERY_THRESHOLD_MS, slowQueryLink } from '../slowQueryLink'

jest.mock('@sentry/react', () => ({
  captureMessage: jest.fn(),
}))

// Built with parse, not gql: codegen validates every gql document against the API schema.
const QUERY = parse('query getSomething { something }')

const buildTerminatingLink = (failuresBeforeSuccess: number): ApolloLink => {
  let calls = 0

  return new ApolloLink(
    () =>
      new Observable<FetchResult>((observer) => {
        calls += 1

        if (calls <= failuresBeforeSuccess) {
          observer.error(new TypeError('Failed to fetch'))

          return
        }

        observer.next({ data: { something: true } })
        observer.complete()
      }),
  )
}

const run = (failuresBeforeSuccess: number): Promise<void> => {
  const link = ApolloLink.from([
    slowQueryLink,
    new RetryLink({ delay: { initial: 0, max: 0, jitter: false }, attempts: { max: 3 } }),
    attemptCountLink,
    buildTerminatingLink(failuresBeforeSuccess),
  ])

  return new Promise((resolve, reject) => {
    execute(link, { query: QUERY }).subscribe({ complete: resolve, error: reject })
  })
}

type CapturedContext = {
  tags: Record<string, unknown>
  extra: Record<string, unknown>
}

const getCapturedContext = (): CapturedContext =>
  jest.mocked(captureMessage).mock.lastCall?.[1] as CapturedContext

describe('slowQueryLink', () => {
  let now: number

  beforeEach(() => {
    jest.clearAllMocks()
    now = 0
    jest.spyOn(performance, 'now').mockImplementation(() => {
      const current = now

      now += SLOW_QUERY_THRESHOLD_MS + 1

      return current
    })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  describe('GIVEN a slow operation that succeeds on the first attempt', () => {
    it('THEN should report one attempt and not flag it as retried', async () => {
      await run(0)

      expect(captureMessage).toHaveBeenCalledTimes(1)
      expect(getCapturedContext().extra.attempts).toBe(1)
      expect(getCapturedContext().tags.retried).toBe(false)
    })
  })

  describe('GIVEN a slow operation that succeeds after two network failures', () => {
    it('THEN should still report it, with three attempts, flagged as retried', async () => {
      await run(2)

      expect(captureMessage).toHaveBeenCalledTimes(1)
      expect(getCapturedContext().extra.attempts).toBe(3)
      expect(getCapturedContext().tags.retried).toBe(true)
    })
  })

  describe('GIVEN an operation faster than the threshold', () => {
    it('THEN should not report it', async () => {
      jest.spyOn(performance, 'now').mockReturnValue(0)

      await run(1)

      expect(captureMessage).not.toHaveBeenCalled()
    })
  })
})
