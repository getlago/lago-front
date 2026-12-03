import NiceModal from '@ebay/nice-modal-react'
import { act, cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReactNode } from 'react'

import { DIALOG_TITLE_TEST_ID, FORM_DIALOG_NAME } from '~/components/dialogs/const'
import FormDialog from '~/components/dialogs/FormDialog'
import { addToast } from '~/core/apolloClient'
import { render } from '~/test-utils'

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

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

const mockUseGetBillableMetricToDeleteQuery = jest.fn()
const mockDeleteBillableMetric = jest.fn()

jest.mock('~/generated/graphql', () => ({
  ...jest.requireActual('~/generated/graphql'),
  useGetBillableMetricToDeleteQuery: () => mockUseGetBillableMetricToDeleteQuery(),
  useDeleteBillableMetricMutation: () => [mockDeleteBillableMetric],
}))

const BILLABLE_METRIC = { id: 'bm-123', name: 'API calls' }

const LOADED_QUERY = {
  data: {
    billableMetric: {
      id: BILLABLE_METRIC.id,
      name: BILLABLE_METRIC.name,
      hasDraftInvoices: false,
      hasActiveSubscriptions: false,
    },
  },
  loading: false,
  error: undefined,
}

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

const openDialog = async (callback?: () => void): Promise<void> => {
  await act(() =>
    render(
      <NiceModal.Provider>
        <TestWrapper callback={callback} />
      </NiceModal.Provider>,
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

describe('useDeleteBillableMetricDialog', () => {
  afterEach(() => {
    cleanup()
    jest.clearAllMocks()
  })

  describe('GIVEN the billable metric is still loading', () => {
    beforeEach(() => {
      mockUseGetBillableMetricToDeleteQuery.mockReturnValue({
        data: undefined,
        loading: true,
        error: undefined,
      })
    })

    it('THEN should open the dialog with the submit button disabled', async () => {
      await openDialog()

      expect(getSubmitButton()).toBeDisabled()
    })
  })

  describe('GIVEN the billable metric fails to load', () => {
    beforeEach(() => {
      mockUseGetBillableMetricToDeleteQuery.mockReturnValue({
        data: undefined,
        loading: false,
        error: new Error('network error'),
      })
    })

    it('THEN should show an error and keep the submit button disabled', async () => {
      await openDialog()

      expect(screen.getByText('text_62b31e1f6a5b8b1b745ece48')).toBeInTheDocument()
      expect(getSubmitButton()).toBeDisabled()
    })
  })

  describe('GIVEN the billable metric is loaded', () => {
    beforeEach(() => {
      mockUseGetBillableMetricToDeleteQuery.mockReturnValue(LOADED_QUERY)
    })

    it('THEN submitting should delete the billable metric and run the callback', async () => {
      const callback = jest.fn()

      mockDeleteBillableMetric.mockResolvedValue({
        data: { destroyBillableMetric: { id: BILLABLE_METRIC.id } },
      })

      await openDialog(callback)
      expect(getSubmitButton()).toBeEnabled()

      await act(async () => {
        await userEvent.click(getSubmitButton())
      })

      await waitFor(() => {
        expect(mockDeleteBillableMetric).toHaveBeenCalledWith({
          variables: { input: { id: BILLABLE_METRIC.id } },
        })
      })
      expect(callback).toHaveBeenCalled()
    })

    it('THEN a failed delete should keep the dialog open and show a danger toast', async () => {
      const callback = jest.fn()

      mockDeleteBillableMetric.mockRejectedValue(new Error('network error'))

      await openDialog(callback)

      await act(async () => {
        await userEvent.click(getSubmitButton())
      })

      await waitFor(() => {
        expect(addToast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'danger' }))
      })
      expect(screen.getByTestId(DIALOG_TITLE_TEST_ID)).toBeInTheDocument()
      expect(callback).not.toHaveBeenCalled()
    })
  })
})
