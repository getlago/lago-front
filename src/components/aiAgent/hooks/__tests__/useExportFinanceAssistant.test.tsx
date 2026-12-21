import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import { act, renderHook } from '@testing-library/react'
import { GraphQLError } from 'graphql'
import { ReactNode } from 'react'

import { useExportFinanceAssistant } from '~/components/aiAgent/hooks/useExportFinanceAssistant'
import { addToast } from '~/core/apolloClient'
import { ExportFinanceAssistantResultDocument, LagoApiError } from '~/generated/graphql'

jest.mock('~/core/apolloClient', () => {
  const actual = jest.requireActual('~/core/apolloClient')

  return { ...actual, addToast: jest.fn() }
})

const mockMutationOptions = jest.fn()

jest.mock('~/generated/graphql', () => {
  const actual = jest.requireActual('~/generated/graphql')

  return {
    ...actual,
    useExportFinanceAssistantResultMutation: (options: unknown) => {
      mockMutationOptions(options)

      return actual.useExportFinanceAssistantResultMutation(options)
    },
  }
})

const buildWrapper = (mocks: MockedResponse[]) =>
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MockedProvider
        mocks={mocks}
        addTypename={false}
        defaultOptions={{ mutate: { errorPolicy: 'all' } }}
      >
        {children}
      </MockedProvider>
    )
  }

const request = {
  query: ExportFinanceAssistantResultDocument,
  variables: { input: { messageId: 'message-1' } },
}

const exportMock = (result: { fileUrl: string; filename: string } | null): MockedResponse => ({
  request,
  result: {
    data: {
      exportFinanceAssistantResult: result
        ? { __typename: 'FinanceAssistantExport', ...result }
        : null,
    },
  },
})

const exportErrorMock = (code: string): MockedResponse => ({
  request,
  result: {
    data: { exportFinanceAssistantResult: null },
    errors: [new GraphQLError('Internal error', { extensions: { code } })],
  },
})

const runExport = async (mocks: MockedResponse[]): Promise<unknown> => {
  const { result } = renderHook(() => useExportFinanceAssistant(), {
    wrapper: buildWrapper(mocks),
  })

  let exported: unknown

  await act(async () => {
    exported = await result.current.exportResult('message-1')
  })

  return exported
}

describe('useExportFinanceAssistant', () => {
  let clickSpy: jest.SpyInstance

  beforeEach(() => {
    jest.clearAllMocks()
    clickSpy = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })

  afterEach(() => {
    clickSpy.mockRestore()
  })

  describe('GIVEN the hook is mounted', () => {
    it('THEN should silence the export_unavailable and export_expired codes', () => {
      renderHook(() => useExportFinanceAssistant(), { wrapper: buildWrapper([]) })

      expect(mockMutationOptions).toHaveBeenCalledWith(
        expect.objectContaining({
          context: {
            silentErrorCodes: [LagoApiError.ExportUnavailable, LagoApiError.ExportExpired],
          },
        }),
      )
    })
  })

  describe('GIVEN an export is requested', () => {
    describe('WHEN the mutation returns a file url', () => {
      it('THEN should trigger the download and return the result', async () => {
        const exported = await runExport([
          exportMock({ fileUrl: 'https://files.example/export.csv', filename: 'export.csv' }),
        ])

        expect(exported).toEqual(
          expect.objectContaining({
            fileUrl: 'https://files.example/export.csv',
            filename: 'export.csv',
          }),
        )
        expect(clickSpy).toHaveBeenCalledTimes(1)
        expect(addToast).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the mutation returns no file url and no error', () => {
      it('THEN should not trigger a download, show no toast and return undefined', async () => {
        const exported = await runExport([exportMock(null)])

        expect(exported).toBeUndefined()
        expect(clickSpy).not.toHaveBeenCalled()
        expect(addToast).not.toHaveBeenCalled()
      })
    })

    describe.each([
      ['export_unavailable', LagoApiError.ExportUnavailable],
      ['export_expired', LagoApiError.ExportExpired],
    ])('WHEN the mutation returns the %s error', (_, code) => {
      it('THEN should show the export error toast once without downloading', async () => {
        const exported = await runExport([exportErrorMock(code)])

        expect(exported).toBeUndefined()
        expect(addToast).toHaveBeenCalledTimes(1)
        expect(addToast).toHaveBeenCalledWith({
          severity: 'danger',
          translateKey: 'text_1782899568265bph7iv6nops',
        })
        expect(clickSpy).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the mutation returns another error code', () => {
      it('THEN should leave the toast to the global error link', async () => {
        const exported = await runExport([exportErrorMock('finance_assistant_error')])

        expect(exported).toBeUndefined()
        expect(addToast).not.toHaveBeenCalled()
        expect(clickSpy).not.toHaveBeenCalled()
      })
    })
  })
})
