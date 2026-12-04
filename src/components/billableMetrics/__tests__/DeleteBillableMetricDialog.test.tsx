import NiceModal from '@ebay/nice-modal-react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'
import { ReactNode } from 'react'

import { DIALOG_TITLE_TEST_ID, FORM_DIALOG_NAME } from '~/components/dialogs/const'
import FormDialog from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient/reactiveVars/toastVar'
import {
  DeleteBillableMetricDocument,
  GetBillableMetricToDeleteDocument,
} from '~/generated/graphql'
import { AllTheProviders, TestMocksType } from '~/test-utils'

import {
  DELETE_BILLABLE_METRIC_SUBMIT_BUTTON_TEST_ID,
  useDeleteBillableMetricDialog,
} from '../DeleteBillableMetricDialog'

NiceModal.register(FORM_DIALOG_NAME, FormDialog)

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string) => key,
  }),
}))

jest.mock('~/core/apolloClient/reactiveVars/toastVar', () => ({
  ...jest.requireActual('~/core/apolloClient/reactiveVars/toastVar'),
  addToast: jest.fn(),
}))

// init.ts: mutations resolve GraphQL errors as data instead of rejecting.
const PRODUCTION_DEFAULT_OPTIONS = { mutate: { errorPolicy: 'all' as const } }

const BILLABLE_METRIC = { id: 'bm-123', name: 'API calls' }
const UNUSED_DESCRIPTION = 'text_6256f824b6368e01153caa49'
const LOAD_ERROR = 'text_62b31e1f6a5b8b1b745ece48'

const billableMetricMock = (
  overrides: Partial<TestMocksType[number]> = {},
): TestMocksType[number] => ({
  request: { query: GetBillableMetricToDeleteDocument, variables: { id: BILLABLE_METRIC.id } },
  result: {
    data: {
      billableMetric: {
        __typename: 'BillableMetric',
        id: BILLABLE_METRIC.id,
        name: BILLABLE_METRIC.name,
        hasDraftInvoices: false,
        hasActiveSubscriptions: false,
      },
    },
  },
  ...overrides,
})

const deleteMock = (overrides: Partial<TestMocksType[number]> = {}): TestMocksType[number] => ({
  request: {
    query: DeleteBillableMetricDocument,
    variables: { input: { id: BILLABLE_METRIC.id } },
  },
  result: {
    data: {
      destroyBillableMetric: { __typename: 'DestroyBillableMetricPayload', id: BILLABLE_METRIC.id },
    },
  },
  ...overrides,
})

const TestWrapper = ({ callback }: { callback?: () => void }): ReactNode => {
  const { openDeleteBillableMetricDialog } = useDeleteBillableMetricDialog()

  return (
    <button
      data-test="open-dialog-btn"
      onClick={() => openDeleteBillableMetricDialog({ billableMetric: BILLABLE_METRIC, callback })}
    >
      Open Dialog
    </button>
  )
}

const openDialog = async ({
  mocks,
  callback,
}: {
  mocks: TestMocksType
  callback?: () => void
}): Promise<void> => {
  await act(() =>
    render(
      <NiceModal.Provider>
        <TestWrapper callback={callback} />
      </NiceModal.Provider>,
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <AllTheProviders mocks={mocks} defaultOptions={PRODUCTION_DEFAULT_OPTIONS}>
            {children}
          </AllTheProviders>
        ),
      },
    ),
  )

  await act(async () => {
    await userEvent.click(screen.getByTestId('open-dialog-btn'))
  })

  await waitFor(() => {
    expect(screen.getByTestId(DIALOG_TITLE_TEST_ID)).toBeInTheDocument()
  })
}

const getSubmitButton = (): HTMLElement =>
  screen.getByTestId(DELETE_BILLABLE_METRIC_SUBMIT_BUTTON_TEST_ID)

const clickSubmit = async (): Promise<void> => {
  await act(async () => {
    await userEvent.click(getSubmitButton())
  })
}

describe('useDeleteBillableMetricDialog', () => {
  afterEach(() => {
    cleanup()
    jest.clearAllMocks()
  })

  describe('GIVEN the billable metric is still loading', () => {
    it('THEN should open the dialog with the submit button disabled', async () => {
      await openDialog({ mocks: [billableMetricMock({ delay: Infinity })] })

      expect(getSubmitButton()).toBeDisabled()
    })
  })

  describe('GIVEN the billable metric fails to load', () => {
    it('THEN should show an error and keep the submit button disabled', async () => {
      await openDialog({
        mocks: [billableMetricMock({ result: undefined, error: new Error('network error') })],
      })

      await waitFor(() => {
        expect(screen.getByText(LOAD_ERROR)).toBeInTheDocument()
      })
      expect(getSubmitButton()).toBeDisabled()
    })
  })

  describe('GIVEN the billable metric is loaded', () => {
    // A single mocked response: a second request would fail and keep the button disabled.
    it('THEN should load it with one request and enable the submit button', async () => {
      await openDialog({ mocks: [billableMetricMock()] })

      await waitFor(() => {
        expect(screen.getByText(UNUSED_DESCRIPTION)).toBeInTheDocument()
      })
      expect(getSubmitButton()).toBeEnabled()
    })

    describe('WHEN the delete succeeds', () => {
      it('THEN should show a success toast, close the dialog and run the callback', async () => {
        const callback = jest.fn()

        await openDialog({ mocks: [billableMetricMock(), deleteMock()], callback })
        await waitFor(() => expect(getSubmitButton()).toBeEnabled())
        await clickSubmit()

        await waitFor(() => {
          expect(callback).toHaveBeenCalled()
        })
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'success' }))
        await waitFor(() => {
          expect(screen.queryByTestId(DIALOG_TITLE_TEST_ID)).not.toBeInTheDocument()
        })
      })
    })

    describe('WHEN the delete is running', () => {
      it('THEN should keep the submit button disabled until it answers', async () => {
        await openDialog({ mocks: [billableMetricMock(), deleteMock({ delay: Infinity })] })
        await waitFor(() => expect(getSubmitButton()).toBeEnabled())
        await clickSubmit()

        expect(getSubmitButton()).toBeDisabled()
        expect(screen.getByTestId(DIALOG_TITLE_TEST_ID)).toBeInTheDocument()
      })
    })

    describe('WHEN the delete fails on the network', () => {
      it('THEN should keep the dialog open, show a danger toast and not run the callback', async () => {
        const callback = jest.fn()

        await openDialog({
          mocks: [
            billableMetricMock(),
            deleteMock({ result: undefined, error: new Error('network error') }),
          ],
          callback,
        })
        await waitFor(() => expect(getSubmitButton()).toBeEnabled())
        await clickSubmit()

        await waitFor(() => {
          expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
        })
        expect(screen.getByTestId(DIALOG_TITLE_TEST_ID)).toBeInTheDocument()
        expect(callback).not.toHaveBeenCalled()
      })
    })

    describe('WHEN the delete returns a GraphQL error', () => {
      it('THEN should keep the dialog open and not run the callback', async () => {
        const callback = jest.fn()

        await openDialog({
          mocks: [
            billableMetricMock(),
            deleteMock({ result: { errors: [new GraphQLError('not allowed')] } }),
          ],
          callback,
        })
        await waitFor(() => expect(getSubmitButton()).toBeEnabled())
        await clickSubmit()

        await waitFor(() => {
          expect(getSubmitButton()).toBeEnabled()
        })
        expect(screen.getByTestId(DIALOG_TITLE_TEST_ID)).toBeInTheDocument()
        expect(callback).not.toHaveBeenCalled()
      })
    })
  })
})
