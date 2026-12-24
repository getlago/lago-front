import { MockedProvider, MockedResponse } from '@apollo/client/testing'
import NiceModal from '@ebay/nice-modal-react'
import { cleanup, configure, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GraphQLError } from 'graphql'

import CentralizedDialog from '~/components/dialogs/CentralizedDialog'
import {
  CENTRALIZED_DIALOG_CONFIRM_BUTTON_TEST_ID,
  CENTRALIZED_DIALOG_NAME,
} from '~/components/dialogs/const'
import { addToast } from '~/core/apolloClient'
import { evictFromCache } from '~/core/apolloClient/evictFromCache'
import {
  DeleteProductFilterDocument,
  GetProductFiltersForProductDetailsDocument,
  ProductFilterForDeleteProductFilterDialogFragment,
  ProductFiltersDocument,
} from '~/generated/graphql'

import { useDeleteProductFilterDialog } from '../useDeleteProductFilterDialog'

configure({ testIdAttribute: 'data-test' })

// Register the dialog against the real NiceModal name: a CentralizedDialog's
// confirm button never renders unless the modal is registered, so mocking
// useCentralizedDialog would only exercise the hook callback, not the actual
// dialog rendering + confirm wiring.
NiceModal.register(CENTRALIZED_DIALOG_NAME, CentralizedDialog)

jest.mock('~/core/apolloClient', () => ({
  ...jest.requireActual('~/core/apolloClient'),
  addToast: jest.fn(),
}))

jest.mock('~/core/apolloClient/evictFromCache', () => ({
  evictFromCache: jest.fn(),
}))

jest.mock('~/hooks/core/useInternationalization', () => ({
  useInternationalization: () => ({
    translate: (key: string, vars?: Record<string, unknown>) =>
      vars ? [key, ...Object.values(vars)].join('|') : key,
  }),
}))

const OPEN_DIALOG_BUTTON_TEST_ID = 'open-delete-product-item-filter-dialog'

const productFilterFixture: ProductFilterForDeleteProductFilterDialogFragment = {
  id: 'pifilter-1',
  name: 'Region',
}

const TestComponent = ({ callback }: { callback?: () => void }) => {
  const { openDeleteProductFilterDialog } = useDeleteProductFilterDialog()

  return (
    <button
      data-test={OPEN_DIALOG_BUTTON_TEST_ID}
      onClick={() =>
        openDeleteProductFilterDialog({
          productFilter: productFilterFixture,
          callback,
        })
      }
    >
      open
    </button>
  )
}

const renderDialog = (mocks: MockedResponse[] = [], callback?: () => void) =>
  render(
    <MockedProvider
      mocks={mocks}
      addTypename={false}
      defaultOptions={{ mutate: { errorPolicy: 'all' } }}
    >
      <NiceModal.Provider>
        <TestComponent callback={callback} />
      </NiceModal.Provider>
    </MockedProvider>,
  )

const deleteProductFilterMock = (
  result: MockedResponse['result'],
  onVariables?: (vars: Record<string, unknown>) => void,
): MockedResponse => ({
  request: { query: DeleteProductFilterDocument },
  variableMatcher: (vars) => {
    onVariables?.(vars)
    return vars?.input?.id === 'pifilter-1'
  },
  result,
})

const openDialogAndConfirm = async () => {
  await userEvent.click(screen.getByTestId(OPEN_DIALOG_BUTTON_TEST_ID))
  await userEvent.click(await screen.findByTestId(CENTRALIZED_DIALOG_CONFIRM_BUTTON_TEST_ID))
}

describe('useDeleteProductFilterDialog', () => {
  afterEach(() => {
    cleanup()
    jest.clearAllMocks()
  })

  it('opens a danger dialog naming the product filter with a real confirm button', async () => {
    renderDialog()

    await userEvent.click(screen.getByTestId(OPEN_DIALOG_BUTTON_TEST_ID))

    const confirmButton = await screen.findByTestId(CENTRALIZED_DIALOG_CONFIRM_BUTTON_TEST_ID)

    expect(screen.getByText('text_17845809313441m5o9s4s87a|Region')).toBeInTheDocument()
    expect(screen.getByText('text_1784580931344h5s8k9g2ovw')).toBeInTheDocument()
    expect(confirmButton).toHaveClass('button-danger')
    expect(confirmButton).toHaveTextContent('text_1784580931344s54qxlevbcb')
  })

  it('destroys the filter, evicts it, runs the callback and toasts', async () => {
    const callback = jest.fn()
    const capturedVariables = jest.fn()

    renderDialog(
      [
        deleteProductFilterMock(
          { data: { destroyProductFilter: { id: 'pifilter-1' } } },
          capturedVariables,
        ),
      ],
      callback,
    )

    await openDialogAndConfirm()

    await waitFor(() => expect(callback).toHaveBeenCalledTimes(1))

    expect(capturedVariables).toHaveBeenCalledWith({ input: { id: 'pifilter-1' } })
    expect(evictFromCache).toHaveBeenCalledWith(expect.anything(), {
      id: 'pifilter-1',
      __typename: 'ProductFilter',
      listFieldName: 'productFilters',
      listQueryDocument: [ProductFiltersDocument, GetProductFiltersForProductDetailsDocument],
    })
    expect(addToast).toHaveBeenCalledWith({
      message: 'text_1784581042201wnl8rlwi1nh',
      severity: 'success',
    })
  })

  it('does nothing beyond the mutation when the backend rejects the delete', async () => {
    const callback = jest.fn()

    renderDialog(
      [
        deleteProductFilterMock({
          data: null,
          errors: [new GraphQLError('Cannot delete', { extensions: { code: 'forbidden' } })],
        }),
      ],
      callback,
    )

    await openDialogAndConfirm()

    await waitFor(() => {
      expect(
        screen.queryByTestId(CENTRALIZED_DIALOG_CONFIRM_BUTTON_TEST_ID),
      ).not.toBeInTheDocument()
    })

    expect(evictFromCache).not.toHaveBeenCalled()
    expect(callback).not.toHaveBeenCalled()
    expect(addToast).not.toHaveBeenCalled()
  })

  it('shows the linked-object error when the filter is attached to a plan or contract', async () => {
    const callback = jest.fn()

    renderDialog(
      [
        deleteProductFilterMock({
          data: null,
          errors: [
            new GraphQLError('Unprocessable Entity', {
              extensions: {
                code: 'unprocessable_entity',
                details: { productFilter: ['attached_to_plan_or_subscription'] },
              },
            }),
          ],
        }),
      ],
      callback,
    )

    await openDialogAndConfirm()

    await waitFor(() =>
      expect(addToast).toHaveBeenCalledWith({
        severity: 'danger',
        translateKey: 'text_1798038530872th51n011bp6',
      }),
    )
    expect(evictFromCache).not.toHaveBeenCalled()
    expect(callback).not.toHaveBeenCalled()
  })
})
